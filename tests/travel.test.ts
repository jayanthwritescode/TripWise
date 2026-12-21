import { afterEach, describe, expect, it, vi } from 'vitest'
import { travelLinks, placeLabel, placeLink, directions } from '../src/travel/links'
import { forecastOn, getForecast, findPlaces } from '../src/travel/weather'

const trip = {
  origin: 'Delhi',
  destination: 'Kochi',
  start: '2027-03-03',
  end: '2027-03-05',
  travelers: 4,
  rooms: 2,
  roundTrip: true,
}
function provider(label: string, search = trip) {
  return new URL(travelLinks(search).providers.find((p) => p.label === label)!.href)
}

describe('external search links', () => {
  it('encodes names as values without changing hosts or introducing parameters', () => {
    const search = {
      ...trip,
      destination: 'कच्चि & Kochi?#//fake.example/%3F&checkin=0',
      origin: 'M&M + Park',
    }
    expect(travelLinks(search).providers.map((p) => new URL(p.href).origin)).toEqual([
      'https://www.google.com',
      'https://www.skyscanner.co.in',
      'https://www.booking.com',
      'https://www.google.com',
      'https://www.makemytrip.com',
    ])
    const booking = provider('Booking.com', search)
    expect(booking.pathname).toBe('/searchresults.html')
    expect(Object.fromEntries(booking.searchParams)).toEqual({
      ss: search.destination,
      checkin: '2027-03-03',
      checkout: '2027-03-05',
      no_rooms: '2',
      group_adults: '4',
      group_children: '0',
    })
    expect(provider('Google Flights', search).searchParams.get('q')).toBe(
      'Flights from M&M + Park to ' + search.destination + ' on 2027-03-03 returning 2027-03-05 for 4 adults',
    )
    expect(provider('Google Hotels', search).searchParams.get('q')).toContain('4 adults, 2 rooms')
    expect(provider('MakeMyTrip', search).pathname).toBe('/')
    expect(provider('MakeMyTrip', { ...trip, destination: 'Kochi, Japan' }).pathname).toBe('/')
    expect(provider('MakeMyTrip').pathname).toBe('/hotels/cochin-hotels.html')
  })

  it('uses one overnight stay for a day trip and handles one-way flights', () => {
    const search = { ...trip, start: '2028-02-28', end: '2028-02-28', roundTrip: false }
    expect(provider('Booking.com', search).searchParams.get('checkout')).toBe('2028-02-29')
    expect(provider('Google Flights', search).searchParams.get('q')).not.toContain('returning')
  })
  it('protects the Maps waypoint separator, encodes the search and preserves the full route on mobile', () => {
    const name = placeLabel('Kyoto', { location: '竹 | Bamboo & Moss', locality: 'Kyoto' })
    expect(name).not.toContain('|')
    const query = new URL(placeLink(name))
    expect(query.origin + query.pathname).toBe('https://www.google.com/maps/search/')
    expect(Object.fromEntries(query.searchParams)).toEqual({ api: '1', query: name })
    const routes = directions(['a', name, 'c', 'd', 'e', 'f'])
    expect(routes.map((r) => [r.from, r.to])).toEqual([
      [1, 5],
      [5, 6],
    ])
    expect(Object.fromEntries(new URL(routes[0].href).searchParams)).toEqual({
      api: '1',
      origin: 'a',
      destination: 'e',
      waypoints: name + '|c|d',
    })
    expect(directions([])).toEqual([])
    expect(directions(['a'])).toEqual([])
  })

  it('respects the 2048 character limit even for non-Latin routes', () => {
    const long = '旅'.repeat(80)
    expect(placeLink(long.repeat(3)).length).toBeLessThanOrEqual(2048)
    const routes = directions([long, long, long])
    expect(routes).toHaveLength(2)
    expect(routes.every((r) => r.href.length <= 2048)).toBe(true)
    expect(directions([long.repeat(2), long])).toEqual([])
  })
})

const daily = {
  time: ['2027-03-03', '2027-03-04'],
  temperature_2m_min: [25, 26.4],
  temperature_2m_max: [null, 31.6],
  precipitation_probability_max: [45, 0],
}

describe('opt-in weather', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })
  it('matches destination dates, preserves zero rain and rejects invalid forecasts', () => {
    expect(forecastOn({ daily }, '2027-03-04')).toEqual({ low: 26, high: 32, rain: 0 })
    expect(forecastOn({ daily }, '2027-03-03')).toBeUndefined()
    expect(forecastOn({ daily }, '2027-03-05')).toBeUndefined()
    expect(() =>
      forecastOn({ daily: { ...daily, precipitation_probability_max: [-1, 999] } }, '2027-03-04'),
    ).toThrow()
  })

  it('requests only the area, caches by location and sends no trip dates', async () => {
    const mock = vi.fn().mockResolvedValue(Response.json({ daily }))
    vi.stubGlobal('fetch', mock)
    const signal = new AbortController().signal
    expect(await getForecast([9.95, 76.24], '2027-03-04', signal)).toEqual({ low: 26, high: 32, rain: 0 })
    expect(await getForecast([9.95, 76.24], '2027-03-03', signal)).toBeUndefined()
    expect(mock).toHaveBeenCalledTimes(1)
    const [url, params] = mock.mock.calls[0]
    expect(params.signal).toBe(signal)
    expect(new URL(url).hostname).toBe('api.open-meteo.com')
    expect(url).not.toContain('2027')
  })
  it('rejects malformed geocoding responses and does not retry on rate limits', async () => {
    const mock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ results: [{ name: 'Test', latitude: 92, longitude: 1 }] }))
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
    vi.stubGlobal('fetch', mock)
    const signal = new AbortController().signal
    await expect(findPlaces('Test', signal)).rejects.toThrow()
    await expect(findPlaces('Test', signal)).rejects.toThrow('unavailable')
    expect(mock).toHaveBeenCalledTimes(2)
  })
})
