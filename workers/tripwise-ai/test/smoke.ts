import { performance } from 'node:perf_hooks'
import { PlanSchema, type TripRequest } from '../../../shared/contract'

const { TRIPWISE_LIVE, TRIPWISE_WORKER_URL, TRIPWISE_ORIGIN, TRIPWISE_TOKEN } = process.env
const fixture = process.argv.includes('--fixture')
if (!fixture && (TRIPWISE_LIVE !== '1' || !TRIPWISE_WORKER_URL || !TRIPWISE_ORIGIN)) {
  throw new Error(
    'No request sent. Set TRIPWISE_LIVE=1, TRIPWISE_WORKER_URL and TRIPWISE_ORIGIN for one live generation. See docs/WORKER.md.',
  )
}
const worker = new URL(fixture ? 'http://127.0.0.1:8787' : TRIPWISE_WORKER_URL!)
const origin = new URL(fixture ? 'http://localhost:3000' : TRIPWISE_ORIGIN!)
if (
  !fixture &&
  (worker.protocol !== 'https:' ||
    origin.protocol !== 'https:' ||
    worker.origin !== TRIPWISE_WORKER_URL ||
    origin.origin !== TRIPWISE_ORIGIN)
) {
  throw new Error('Use the HTTPS origin of each site, without a path or trailing slash.')
}

const date = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
const request: TripRequest = {
  destination: 'Jaipur',
  start: date,
  end: date,
  travelers: 2,
  budget: 1500,
  pace: 'relaxed',
  interests: ['Art', 'Food'],
  preferences: 'Vegetarian lunch, short walks',
}
const started = performance.now()
const response = await fetch(new URL('/api/itinerary', worker), {
  method: 'POST',
  redirect: 'error',
  signal: AbortSignal.timeout(95000),
  headers: {
    Origin: origin.origin,
    'Content-Type': 'application/json',
    'X-Session-Id': crypto.randomUUID(),
    ...(!fixture && TRIPWISE_TOKEN ? { 'X-Turnstile-Token': TRIPWISE_TOKEN } : {}),
  },
  body: JSON.stringify(request),
})
if (!response.ok) throw new Error('Worker HTTP ' + response.status + '. No retry. See docs/WORKER.md.')
if (response.headers.get('Access-Control-Allow-Origin') !== origin.origin)
  throw new Error('Unexpected allowed origin.')
const result = (await response.json()) as { plan: unknown; source: string }
const plan = PlanSchema.safeParse(result.plan)
if (
  !plan.success ||
  result.source !== (fixture ? 'fixture' : 'ai') ||
  plan.data.destination !== request.destination ||
  plan.data.days.length !== 1 ||
  !plan.data.days[0].activities.length
) {
  throw new Error('The endpoint did not return a valid itinerary with the expected source.')
}
console.log(
  JSON.stringify({
    source: result.source,
    activities: plan.data.days[0].activities.length,
    validatedMs: Math.round(performance.now() - started),
    requests: 1,
  }),
)
