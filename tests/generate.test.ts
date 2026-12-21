import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { RequestSchema, type TripRequest } from '../shared/contract'
import { sample } from '../src/local'
import { defaults, readTrips, storageKey } from '../src/trip'

const request: TripRequest = {
  ...defaults('Jaipur', '2030-01-01'),
  interests: ['Art', 'Food'],
  preferences: 'Short walks and vegetarian lunches',
  travelers: 2,
  budget: 1500,
}
const plan = sample(request.destination)
const endpoint = 'https://tripwise-ai.example'
const http = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('VITE_WORKER_URL', endpoint + '/')
  vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '')
  vi.stubGlobal('fetch', http.mockReset())
  vi.stubGlobal('localStorage', { getItem: vi.fn(), setItem: vi.fn() })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it('sends one bounded Worker request and creates an editable, saveable trip', async () => {
  const session = crypto.randomUUID()
  vi.mocked(localStorage.getItem).mockReturnValue(session)
  http.mockResolvedValueOnce(Response.json({ source: 'ai', plan }))
  const { generate } = await import('../src/generate')
  const signal = new AbortController().signal
  const trip = await generate(request, signal, '', false)

  expect(http).toHaveBeenCalledOnce()
  const [url, options] = http.mock.calls[0]
  expect(String(url)).toBe(endpoint + '/api/itinerary')
  expect(options).toMatchObject({
    method: 'POST',
    redirect: 'error',
    credentials: 'omit',
    referrerPolicy: 'origin',
  })
  const headers = new Headers(options?.headers)
  expect(headers.get('Content-Type')).toBe('application/json')
  expect(headers.get('X-Session-Id')).toBe(session)
  expect(headers.has('X-Repair')).toBe(false)
  expect(headers.has('X-Turnstile-Token')).toBe(false)
  expect(RequestSchema.parse(JSON.parse(String(options?.body)))).toEqual(request)
  expect(trip).toMatchObject({ request, source: 'ai', title: plan.title, days: plan.days })
  const ids = trip.days.flatMap((day) => day.activities.map((stop) => stop.id))
  expect(new Set(ids).size).toBe(ids.length)
  trip.days[0].activities[0].name = 'My first stop'
  const restored = readTrips({ getItem: (key) => (key === storageKey ? JSON.stringify([trip]) : null) })
  expect(restored.trips).toEqual([trip])
})

it('preserves fixture attribution over the local Worker connection', async () => {
  vi.stubEnv('VITE_WORKER_URL', 'http://localhost:8787')
  http.mockResolvedValueOnce(Response.json({ source: 'fixture', plan }))
  const { generate } = await import('../src/generate')
  const trip = await generate(request, new AbortController().signal, '', false)
  expect(trip.source).toBe('fixture')
  expect(String(http.mock.calls[0][0])).toBe('http://localhost:8787/api/itinerary')
})

it('requires an explicit repair and uses a fresh proof but the same session without browser storage', async () => {
  vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'public-test-key')
  vi.mocked(localStorage.getItem).mockImplementation(() => {
    throw new Error('Storage unavailable')
  })
  http
    .mockResolvedValueOnce(Response.json({ code: 'malformed' }, { status: 502 }))
    .mockResolvedValueOnce(Response.json({ source: 'ai', plan }))
  const { generate } = await import('../src/generate')
  const signal = new AbortController().signal
  await expect(generate(request, signal, 'proof1', false)).rejects.toMatchObject({ reason: 'malformed' })
  expect(http).toHaveBeenCalledOnce()
  await generate(request, signal, 'proof2', true)
  expect(http).toHaveBeenCalledTimes(2)
  const [first, second] = http.mock.calls.map(([, options]) => new Headers(options?.headers))
  expect(first.get('X-Session-Id')).toMatch(/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i)
  expect(first.get('X-Session-Id')).toBe(second.get('X-Session-Id'))
  expect(first.has('X-Repair')).toBe(false)
  expect(second.get('X-Repair')).toBe('1')
  expect(first.get('X-Turnstile-Token')).toBe('proof1')
  expect(second.get('X-Turnstile-Token')).toBe('proof2')
})

it.each([
  [400, 'invalid', 'invalid'],
  [403, 'challenge', 'denied'],
  [409, 'duplicate', 'duplicate'],
  [409, 'invalid_repair', 'invalid_repair'],
  [429, 'quota', 'limit'],
  [503, 'unavailable', 'unavailable'],
] as const)('handles HTTP %i safely without retries', async (status, code, reason) => {
  http.mockResolvedValueOnce(Response.json({ code, error: 'Private server diagnostics' }, { status }))
  const { generate } = await import('../src/generate')
  await expect(generate(request, new AbortController().signal, '', false)).rejects.toMatchObject({
    reason,
    message: expect.not.stringContaining('Private server diagnostics'),
  })
  expect(http).toHaveBeenCalledOnce()
})

it('propagates cancellation to the pending request without retrying', async () => {
  http.mockImplementationOnce(
    (_, options) =>
      new Promise<Response>((_, reject) => {
        options?.signal?.addEventListener('abort', () => reject(options.signal?.reason), { once: true })
      }),
  )
  const { generate } = await import('../src/generate')
  const controller = new AbortController()
  const result = generate(request, controller.signal, '', false)
  controller.abort()
  await expect(result).rejects.toMatchObject({ name: 'AbortError' })
  expect(http).toHaveBeenCalledOnce()
})

it('does not accept mismatched trips, untrusted metadata or a fabricated source', async () => {
  const { generate } = await import('../src/generate')
  const signal = new AbortController().signal
  const invalidResults = [
    { source: 'ai', plan: { ...plan, destination: 'Udaipur' } },
    { source: 'ai', plan: { ...plan, days: plan.days.slice(1) } },
    { source: 'ai', plan: { ...plan, days: plan.days.map((day) => ({ ...day, activities: [] })) } },
    { source: 'ai', plan: { ...plan, summary: 'Visit https://untrusted.example' } },
    { source: 'ai', plan, reasoning: 'Untrusted extra field' },
    { source: 'local', plan },
  ]
  for (const response of invalidResults) {
    http.mockResolvedValueOnce(Response.json(response))
    await expect(generate(request, signal, '', false)).rejects.toThrow()
  }
  expect(http).toHaveBeenCalledTimes(invalidResults.length)
})

it('avoids all generation traffic in fixture-only mode, even with an endpoint and site key set', async () => {
  vi.stubEnv('MODE', 'fixture')
  vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'public-test-key')
  const { generate, siteKey, worker } = await import('../src/generate')
  expect(siteKey).toBeFalsy()
  expect(worker).toBeFalsy()
  await expect(generate(request, new AbortController().signal, '', false)).rejects.toMatchObject({
    reason: 'local',
  })
  expect(http).not.toHaveBeenCalled()
})

it('never sends travel details to an insecure remote endpoint', async () => {
  vi.stubEnv('VITE_WORKER_URL', 'http://outside.example')
  const { generate } = await import('../src/generate')
  await expect(generate(request, new AbortController().signal, '', false)).rejects.toThrow()
  expect(http).not.toHaveBeenCalled()
})

it('replaces a corrupted stored session before sending the first request', async () => {
  vi.mocked(localStorage.getItem).mockReturnValue('legacy-value')
  http.mockResolvedValueOnce(Response.json({ source: 'ai', plan }))
  const { generate } = await import('../src/generate')
  await generate(request, new AbortController().signal, '', false)
  const id = new Headers(http.mock.calls[0][1]?.headers).get('X-Session-Id')
  expect(id).toMatch(/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i)
  expect(localStorage.setItem).toHaveBeenCalledWith('tripwise.session', id)
})

it('recovers from an HTML provider limit page without passing through its contents', async () => {
  http.mockResolvedValueOnce(new Response('<html>Internal diagnostics</html>', { status: 429 }))
  const { generate } = await import('../src/generate')
  await expect(generate(request, new AbortController().signal, '', false)).rejects.toMatchObject({
    reason: 'limit',
    message: expect.not.stringContaining('Internal diagnostics'),
  })
  expect(http).toHaveBeenCalledOnce()
})
