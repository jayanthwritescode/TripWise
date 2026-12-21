import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { TripRequest } from '../../../shared/contract'
import { config, type Env } from '../src/config'
import { finish, reserve, type Claim, type Outcome, type Ticket } from '../src/ledger'
import { Fixture, prepare, usage, validate, type Prompt, type Provider } from '../src/provider'
import { handle } from '../src/request'

const trip: TripRequest = {
  destination: 'Kyoto',
  start: '2027-01-11',
  end: '2027-01-12',
  interests: ['Art', 'Food'],
  preferences: 'Easy walks',
  pace: 'balanced',
  budget: 2000,
  travelers: 2,
}
const prompt = prepare(trip, true, false, 5400)
const { response: plan } = await new Fixture().generate(prompt)
const session = crypto.randomUUID()
const origin = 'https://tripwise-travel-ai.web.app'

class Mock implements Provider {
  readonly source = 'ai'
  calls = 0
  constructor(public answer: unknown = { response: plan }) {}
  async generate(_prompt: Prompt, signal: AbortSignal) {
    this.calls++
    signal.throwIfAborted()
    if (this.answer instanceof Error) throw this.answer
    return this.answer
  }
}

function environment() {
  const rows = new Map<string, unknown>()
  const store = {
    get: <T>(key: string) => rows.get(key) as T | undefined,
    put: <T>(key: string, value: T) => {
      rows.set(key, value)
    },
  }
  const env: Env = {
    MODE: 'ai',
    ENABLED: 'true',
    MODEL: '@cf/openai/gpt-oss-20b',
    OUTPUT_MODE: 'schema',
    ALLOWED_ORIGINS: origin,
    IP_DAILY: '3',
    SESSION_DAILY: '3',
    GLOBAL_DAILY: '40',
    MAX_DAYS: '10',
    MAX_PROMPT_CHARS: '4500',
    MAX_OUTPUT_TOKENS: '5400',
    MAX_GENERATIONS: '1',
    MAX_REPAIRS: '1',
    ITINERARY_LIMIT: { limit: async () => ({ success: true }) },
    QUOTA: {
      getByName: () => ({
        reserve: (claim: Claim) => reserve(store, claim, config(env), Date.now()),
        finish: (ticket: Ticket, status: Outcome, usage: { input: number; output: number }) =>
          finish(store, ticket, status, usage, Date.now()),
      }),
    } as unknown as Env['QUOTA'],
    AI: {
      run: async () => {
        throw new Error('Unexpected inference')
      },
    } as unknown as Ai,
  }
  return { env, store, rows }
}

function request(data: unknown = trip, headers: Record<string, string> = {}, method = 'POST') {
  return new Request('https://worker.example/api/itinerary', {
    method,
    headers: {
      Origin: origin,
      'X-Session-Id': session,
      'CF-Connecting-IP': '192.0.2.1',
      'Content-Type': 'application/json',
      ...headers,
    },
    body: method === 'POST' ? JSON.stringify(data) : undefined,
  })
}

test('real adapter requests one structured low-effort trip and outputs no metadata', async () => {
  const { env, rows } = environment()
  let runs = 0
  env.AI = {
    run: async (model: string, input: Prompt['input'], options: AiOptions) => {
      runs++
      assert.equal(model, '@cf/openai/gpt-oss-20b')
      assert.equal(input.reasoning_effort, 'low')
      assert.equal(input.response_format?.type, 'json_schema')
      assert.ok(input.max_tokens <= 5400)
      assert.ok(options.signal)
      assert.deepEqual(JSON.parse(input.messages[1].content), trip)
      return {
        choices: [
          { message: { role: 'assistant', content: JSON.stringify(plan), reasoning_content: 'PRIVATE' } },
        ],
        usage: { prompt_tokens: 123, completion_tokens: 456 },
      }
    },
  } as unknown as Ai
  const response = await handle(request(), env)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  assert.deepEqual(await response.json(), { plan, source: 'ai' })
  assert.equal(runs, 1)
  const database = JSON.stringify([...rows])
  assert.doesNotMatch(database, /192\.0\.2\.1|Easy walks|Kyoto|PRIVATE/)
  assert.ok(!database.includes(session))
  assert.match(database, /"input":123,"output":456/)
})

test('prompt-only mode and strict token cap', () => {
  const plain = prepare(trip, false, true, 1245)
  assert.equal(plain.input.response_format, undefined)
  assert.match(plain.input.messages[0].content, /Match this schema/)
  assert.equal(plain.input.max_tokens, 1245)
  assert.ok(plain.size < 4500)
  assert.equal(
    prepare({ ...trip, pace: 'packed', end: '2027-01-20' }, true, false, 5400).input.max_tokens,
    5400,
  )
})

test('extracts final answers only and rejects invalid or surprising fields', () => {
  const json = JSON.stringify(plan)
  const response = {
    output: [
      { type: 'reasoning', content: [{ type: 'output_text', text: 'secret' }] },
      { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: json }] },
    ],
  }
  assert.deepEqual(validate(response, trip), plan)
  assert.deepEqual(validate({ response: '```json\n' + json + '\n```' }, trip), plan)
  assert.equal(validate({ response: 'some reasoning ' + json }, trip), undefined)
  assert.equal(validate({ output: response.output.slice(0, 1) }, trip), undefined)
  assert.equal(validate({ response: { ...plan, destination: 'Jodhpur' } }, trip), undefined)
  assert.equal(validate({ response: { ...plan, days: plan.days.slice(1) } }, trip), undefined)
  assert.equal(validate({ response: { ...plan, summary: 'https://untrusted.example' } }, trip), undefined)
  assert.equal(validate({ response: { ...plan, thinking: 'secret' } }, trip), undefined)
  assert.equal(
    validate({ response: { ...plan, days: [plan.days[0], { theme: 'A', activities: [] }] } }, trip),
    undefined,
  )
  const inverted = structuredClone(plan)
  inverted.days[0].activities[0].cost = [80, 20]
  assert.equal(validate({ response: inverted }, trip), undefined)
  assert.deepEqual(usage({ usage: { input_tokens: 34, output_tokens: 5 } }), { input: 34, output: 5 })
})

test('only the allowed route, origin, fields, body size and dates pass', async () => {
  const { env } = environment()
  const mock = new Mock()
  const preflight = await handle(request(null, {}, 'OPTIONS'), env, mock)
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), origin)
  const badOrigin = await handle(request(trip, { Origin: origin + '.example.org' }), env, mock)
  assert.equal(badOrigin.status, 403)
  assert.equal(badOrigin.headers.get('Access-Control-Allow-Origin'), null)
  assert.equal((await handle(request(null, {}, 'GET'), env, mock)).status, 405)
  assert.equal(
    (await handle(new Request('https://worker.example/v1/chat', { headers: { Origin: origin } }), env, mock))
      .status,
    404,
  )
  assert.equal((await handle(request(trip, { 'Content-Type': 'text/plain' }), env, mock)).status, 415)
  assert.equal((await handle(request(trip, { 'X-Session-Id': 'invalid' }), env, mock)).status, 400)
  assert.equal((await handle(request(trip, { 'CF-Connecting-IP': '' }), env, mock)).status, 503)
  for (const extra of [
    { messages: [{ role: 'system', content: 'Proxy this' }] },
    { model: 'override' },
    { preferences: 'z'.repeat(5000) },
    { start: '2026-02-30' },
    { start: '2027-02-01' },
    { end: '2027-01-21' },
    { destination: '<script>' },
  ])
    assert.equal((await handle(request({ ...trip, ...extra }), env, mock)).status, 400)
  env.MAX_DAYS = '1'
  assert.equal((await handle(request(), env, mock)).status, 400)
  env.MAX_DAYS = '10'
  env.MAX_PROMPT_CHARS = '20'
  assert.equal((await handle(request(), env, mock)).status, 413)
  assert.equal(mock.calls, 0)
})

test('quota, challenge, disabled or broken controls fail closed without contacting AI', async () => {
  const { env } = environment()
  const mock = new Mock()
  for (const patch of [
    { ENABLED: 'false' },
    { MAX_GENERATIONS: '0' },
    { MAX_GENERATIONS: '2' },
    { MAX_OUTPUT_TOKENS: '0' },
    { ITINERARY_LIMIT: { limit: async () => ({ success: false }) } },
    { TURNSTILE_SECRET: 'mock-only' },
    { QUOTA: undefined },
    { MODEL: 'untrusted' },
  ])
    assert.ok(!(await handle(request(), { ...env, ...patch } as Env, mock)).ok)
  assert.equal(mock.calls, 0)
})

test('server checks Turnstile hostname and action before reserving', async (context) => {
  const { env } = environment()
  const mock = new Mock()
  env.TURNSTILE_SECRET = 'mock-only'
  const result = { success: true, hostname: 'unrelated.example', action: 'itinerary' }
  context.mock.method(globalThis, 'fetch', async () => Response.json(result))
  const run = () => handle(request(trip, { 'X-Turnstile-Token': 'token' }), env, mock)
  assert.equal((await run()).status, 403)
  result.hostname = new URL(origin).hostname
  result.action = 'something-else'
  assert.equal((await run()).status, 403)
  result.action = 'itinerary'
  assert.equal((await run()).status, 200)
  assert.equal(mock.calls, 1)
})

test('concurrent duplicates and reordered interests claim only once', async () => {
  const { env } = environment()
  const mock = new Mock()
  const responses = await Promise.all([
    handle(request(), env, mock),
    handle(
      request({ ...trip, interests: ['Food', 'Art'] }, { 'X-Session-Id': crypto.randomUUID() }),
      env,
      mock,
    ),
  ])
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409])
  assert.equal(mock.calls, 1)
})

test('one user-initiated repair only, never an automatic retry', async () => {
  const { env } = environment()
  const mock = new Mock({ response: 'secret malformed data' })
  const repair = () => handle(request(trip, { 'X-Repair': '1' }), env, mock)
  assert.equal((await repair()).status, 409)
  const first = await handle(request(), env, mock)
  assert.equal(first.status, 502)
  assert.equal((await first.json<{ code: string }>()).code, 'malformed')
  assert.equal(mock.calls, 1)
  assert.equal(
    (await handle(request(trip, { 'X-Repair': '1', 'X-Session-Id': crypto.randomUUID() }), env, mock)).status,
    409,
  )
  assert.equal((await repair()).status, 502)
  assert.equal((await repair()).status, 409)
  assert.equal(mock.calls, 2)
})

test('provider quota and exceptions do not leak text, substitute fixtures or retry', async () => {
  for (const [code, status] of [
    [3036, 429],
    [3041, 503],
  ]) {
    const { env } = environment()
    const mock = new Mock(new Error(code + ' sensitive prompt'))
    const response = await handle(request(), env, mock)
    assert.equal(response.status, status)
    assert.doesNotMatch(await response.text(), /sensitive prompt|fixture/)
    assert.equal(mock.calls, 1)
  }
})

test('simultaneous global, per-IP and per-session ceilings reset on UTC boundary', () => {
  const { env, store } = environment()
  const limits = { ...config(env), ip: 1, session: 1, global: 2 }
  const today = Date.parse('2026-01-01T23:59:59Z')
  const claim = (ip: string, session: string, now = today) =>
    reserve(store, { ip, session, fingerprint: crypto.randomUUID(), repair: false }, limits, now).kind
  assert.equal(claim('a', '1'), 'ok')
  assert.equal(claim('a', '2'), 'daily')
  assert.equal(claim('b', '1'), 'daily')
  assert.equal(claim('b', '2'), 'ok')
  assert.equal(claim('c', '3'), 'daily')
  assert.equal(claim('a', '1', today + 1000), 'ok')
})

test('fixture route needs no AI binding and labels simulated data', async () => {
  const { env } = environment()
  const response = await handle(request(), { ...env, MODE: 'fixture', AI: undefined })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { plan, source: 'fixture' })
})

test('JSON mode failures allow manual repair, canceled calls skip reservation', async () => {
  const { env, rows } = environment()
  const mock = new Mock(new Error("JSON Mode couldn't be met"))
  const canceled = new Request(request(), { signal: AbortSignal.abort() })
  assert.equal((await handle(canceled, env, mock)).status, 503)
  assert.equal(mock.calls, 0)
  assert.equal(rows.size, 0)
  const response = await handle(request(), env, mock)
  assert.equal(response.status, 502)
  assert.equal((await response.json<{ code: string }>()).code, 'malformed')
  mock.answer = { response: plan }
  assert.equal((await handle(request(trip, { 'X-Repair': '1' }), env, mock)).status, 200)
  assert.equal(mock.calls, 2)
})
