import { z } from 'zod'
import { PlanSchema, dayCount, type TripRequest } from '../shared/contract'
import { makeTrip, uuid } from './trip'
export const worker =
  import.meta.env.MODE === 'fixture' ? '' : (import.meta.env.VITE_WORKER_URL || '').replace(/\/$/, '')
export const siteKey = worker && import.meta.env.VITE_TURNSTILE_SITE_KEY
const result = z.strictObject({ source: z.enum(['ai', 'fixture']), plan: PlanSchema })
let session = ''
function sessionId() {
  if (!session) {
    try {
      session = z.uuid().safeParse(localStorage.getItem('tripwise.session')).data || uuid()
      localStorage.setItem('tripwise.session', session)
    } catch {
      session = uuid()
    }
  }
  return session
}
export class GenerationError extends Error {
  constructor(
    public reason: string,
    message: string,
  ) {
    super(message)
  }
}
export async function generate(request: TripRequest, signal: AbortSignal, token: string, repair: boolean) {
  if (!worker) throw new GenerationError('local', 'AI is not connected.')
  const url = new URL(worker)
  if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname))
    throw Error('Unsafe endpoint')
  const response = await fetch(worker + '/api/itinerary', {
    method: 'POST',
    signal,
    redirect: 'error',
    credentials: 'omit',
    referrerPolicy: 'origin',
    headers: {
      'Content-Type': 'application/json',
      'X-Session-Id': sessionId(),
      ...(token ? { 'X-Turnstile-Token': token } : {}),
      ...(repair ? { 'X-Repair': '1' } : {}),
    },
    body: JSON.stringify(request),
  })
  if (!response.ok) {
    const code = (await response.json().catch(() => null))?.code
    if (response.status === 429)
      throw new GenerationError(
        'limit',
        'AI requests are limited right now. Try again later or continue locally.',
      )
    if (code === 'malformed')
      throw new GenerationError(
        'malformed',
        'The AI response was incomplete. You can use a local plan or start manually.',
      )
    if (code === 'invalid_repair')
      throw new GenerationError(
        'invalid_repair',
        'Repair expired or already used. Continue locally or start a new request.',
      )
    if (response.status === 409)
      throw new GenerationError(
        'duplicate',
        'A matching request was already submitted. Check saved trips or try again later.',
      )
    if (response.status === 403)
      throw new GenerationError('denied', 'Verification failed or this site is not approved for AI.')
    if (response.status === 400)
      throw new GenerationError('invalid', 'Check your destination, dates and preferences.')
    throw new GenerationError('unavailable', 'AI is unavailable. Continue locally or try later.')
  }
  const { source, plan } = result.parse(await response.json())
  if (
    plan.days.length !== dayCount(request) ||
    plan.days.some((d) => !d.activities.length) ||
    plan.destination.toLowerCase() !== request.destination.toLowerCase()
  )
    throw Error('Invalid itinerary')
  return makeTrip(request, source, plan)
}
