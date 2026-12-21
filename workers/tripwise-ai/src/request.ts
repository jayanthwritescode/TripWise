import { dayCount, RequestSchema, type TripRequest } from '../../../shared/contract'
import { config, type Env } from './config'
import { Fixture, prepare, type Provider, usage, validate, WorkersAI } from './provider'

const MAX_BYTES = 4096

async function body(request: Request) {
  if (!request.body || Number(request.headers.get('content-length')) > MAX_BYTES) return
  const bytes = new Uint8Array(MAX_BYTES)
  let used = 0
  const reader = request.body.getReader()
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    if (used + value.length > MAX_BYTES) {
      await reader.cancel()
      return
    }
    bytes.set(value, used)
    used += value.length
  }
  try {
    const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, used)))
    const result = RequestSchema.safeParse(data)
    if (result.success) return result.data
  } catch {
    /* malformed or truncated JSON */
  }
}

async function verify(secret: string, token: string | null, origin: string) {
  if (!token || token.length > 2048) return false
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret, response: token }),
    signal: AbortSignal.timeout(5000),
  })
  if (!response.ok) return false
  const data = await response.json<{ success: boolean; hostname: string; action: string }>()
  return data.success === true && data.hostname === new URL(origin).hostname && data.action === 'itinerary'
}

async function hash(value: string) {
  const date = new Date().toISOString().slice(0, 10)
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(date + ':' + value))
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
}

function fingerprint(trip: TripRequest) {
  const canonical = { ...trip, interests: [...new Set(trip.interests)].sort() }
  return hash(JSON.stringify(canonical).normalize().toLowerCase().replace(/\s+/gu, ' '))
}

function quotaError(error: unknown) {
  if (!error || typeof error !== 'object') return false
  const { code, status, message } = error as Record<string, unknown>
  return status === 429 || Number(code) === 3036 || /\b(3036|429)\b|free allocation/i.test(String(message))
}

export async function handle(
  request: Request,
  env: Env,
  testProvider?: Provider,
  ctx?: Pick<ExecutionContext, 'waitUntil'>,
) {
  const headers = new Headers({
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    Vary: 'Origin',
  })
  const error = (status: number, code: string, error: string) =>
    Response.json({ error, code }, { status, headers })
  const unavailable = () =>
    error(503, 'unavailable', 'Trip generation is unavailable. Try a local or manual plan.')
  const exhausted = () =>
    error(429, 'quota', 'Generation limit reached. Try a local plan or come back later.')
  try {
    const origin = request.headers.get('Origin')
    if (
      !origin ||
      !env.ALLOWED_ORIGINS.split(',')
        .map((value) => value.trim())
        .includes(origin)
    ) {
      return error(403, 'origin', 'This site is not enabled for itinerary generation.')
    }
    headers.set('Access-Control-Allow-Origin', origin)
    if (new URL(request.url).pathname !== '/api/itinerary') return error(404, 'path', 'Unknown route.')
    if (request.method === 'OPTIONS') {
      headers.set('Access-Control-Allow-Methods', 'POST')
      headers.set('Access-Control-Allow-Headers', 'Content-Type, X-Session-Id, X-Turnstile-Token, X-Repair')
      headers.set('Access-Control-Max-Age', '600')
      return new Response(null, { status: 204, headers })
    }
    if (request.method !== 'POST') return error(405, 'method', 'Use POST.')
    const limits = config(env)
    if (!limits.enabled || !limits.maxTokens) return unavailable()
    const ip = request.headers.get('CF-Connecting-IP') || (env.MODE === 'fixture' ? 'local' : null)
    if (!ip) return unavailable()
    const ipKey = await hash('ip:' + ip)
    if (!(await env.ITINERARY_LIMIT.limit({ key: 'itinerary:' + ipKey })).success) {
      headers.set('Retry-After', '60')
      return error(429, 'rate', 'Too many requests. Try again in a minute.')
    }
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type') ?? '')) {
      return error(415, 'format', 'Send JSON.')
    }
    const session = request.headers.get('X-Session-Id')
    if (!session || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(session)) {
      return error(400, 'session', 'A valid session ID is required.')
    }
    const repair = request.headers.get('X-Repair') === '1'
    const trip = await body(request)
    if (
      !trip ||
      dayCount(trip) > limits.maxDays ||
      !/^[\p{L}\p{M}\p{N} .,'’()&/\-]+$/u.test(trip.destination) ||
      !/\p{L}/u.test(trip.destination)
    ) {
      return error(400, 'invalid', 'Check the destination, dates and preferences.')
    }
    const prompt = prepare(trip, env.OUTPUT_MODE === 'schema', repair, limits.maxTokens)
    if (prompt.size > limits.maxPrompt) return error(413, 'length', 'Shorten your preferences and try again.')
    if (
      env.TURNSTILE_SECRET &&
      !(await verify(env.TURNSTILE_SECRET, request.headers.get('X-Turnstile-Token'), origin))
    ) {
      return error(403, 'challenge', 'Please complete the verification again.')
    }

    if (request.signal.aborted) return unavailable()
    const quota = env.QUOTA.getByName('itinerary')
    const reservation = await quota.reserve({
      ip: ipKey,
      session: await hash('session:' + session.toLowerCase()),
      repair,
      fingerprint: await fingerprint(trip),
    })
    if (reservation.kind === 'daily') return exhausted()
    if (reservation.kind === 'duplicate')
      return error(409, 'duplicate', 'This trip was requested recently. Please wait before repeating it.')
    if (reservation.kind === 'invalid_repair')
      return error(409, 'invalid_repair', 'This repair is unavailable or has expired.')

    const provider =
      testProvider ?? (env.MODE === 'fixture' ? new Fixture() : new WorkersAI(env.AI!, env.MODEL))
    let raw: unknown
    try {
      const signal = AbortSignal.any([request.signal, AbortSignal.timeout(90000)])
      signal.throwIfAborted()
      raw = await provider.generate(prompt, signal)
    } catch (cause) {
      // Cloudflare can reject a valid request when generation breaks JSON mode.
      if (!(cause instanceof Error && /JSON Mode couldn't be met/i.test(cause.message))) {
        await quota.finish(reservation.ticket, 'provider_error', usage(null))
        return quotaError(cause) ? exhausted() : unavailable()
      }
    }

    const plan = validate(raw, trip)
    if (!plan) {
      await quota.finish(reservation.ticket, 'malformed', usage(raw))
      return error(
        502,
        limits.repairs && !repair ? 'malformed' : 'invalid_plan',
        'Generation returned an incomplete trip. Try a local or manual plan.',
      )
    }
    // Admission is durable already. Don't delay a usable plan for final usage metadata.
    const complete = quota.finish(reservation.ticket, 'ok', usage(raw))
    if (ctx) ctx.waitUntil(complete.catch(() => undefined))
    else await complete
    return Response.json({ plan, source: provider.source }, { headers })
  } catch {
    // Never expose provider exceptions, secret values, user input or model reasoning.
    return unavailable()
  }
}
