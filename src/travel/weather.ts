import { z } from 'zod'
import type { Point } from './links'

const city = z.object({
  name: z.string().max(150),
  country: z.string().max(150).optional(),
  admin1: z.string().max(150).optional(),
  latitude: z.number().min(-85).max(85),
  longitude: z.number().min(-180).max(180),
})
const locations = z.object({ results: z.array(city).max(5).optional() })
const temperature = z.number().min(-110).max(75).nullable()
const forecast = z.object({
  daily: z.object({
    time: z.array(z.iso.date()).max(16),
    temperature_2m_min: z.array(temperature).max(16),
    temperature_2m_max: z.array(temperature).max(16),
    precipitation_probability_max: z.array(z.number().min(0).max(100).nullable()).max(16),
  }),
})
export type Place = { point: Point; label: string }
export type Conditions = { low: number; high: number; rain: number | null }

export function forecastOn(data: unknown, date: string): Conditions | undefined {
  const day = forecast.parse(data).daily
  const index = day.time.indexOf(date)
  const low = day.temperature_2m_min[index]
  const high = day.temperature_2m_max[index]
  if (low == null || high == null || low > high) return
  return {
    low: Math.round(low),
    high: Math.round(high),
    rain: day.precipitation_probability_max[index] ?? null,
  }
}

// Short-lived memory cache, limited to this tab. Keep city searches out of persistent storage.
const cache = new Map<string, { expires: number; data: unknown }>()

async function request<T>(
  address: string,
  params: Record<string, string>,
  signal: AbortSignal,
  schema: z.ZodType<T>,
) {
  const url = address + '?' + new URLSearchParams(params)
  const hit = cache.get(url)
  if (hit && hit.expires > Date.now()) return schema.parse(hit.data)
  const response = await fetch(url, { signal, credentials: 'omit', redirect: 'error' })
  if (!response.ok) throw new Error('Weather service unavailable')
  const data = schema.parse(await response.json())
  if (cache.size >= 30) cache.clear()
  cache.set(url, { expires: Date.now() + 30 * 60_000, data })
  return data
}

export async function findPlaces(name: string, signal: AbortSignal): Promise<Place[]> {
  const data = await request(
    'https://geocoding-api.open-meteo.com/v1/search',
    { name, count: '5' },
    signal,
    locations,
  )
  return (data.results ?? []).map((place) => ({
    label: [...new Set([place.name, place.admin1, place.country].filter(Boolean))].join(', '),
    point: [place.latitude, place.longitude],
  }))
}

export async function getForecast([lat, lon]: Point, date: string, signal: AbortSignal) {
  const data = await request(
    'https://api.open-meteo.com/v1/forecast',
    {
      latitude: lat.toFixed(3),
      longitude: lon.toFixed(3),
      forecast_days: '16',
      timezone: 'auto',
      daily: 'temperature_2m_min,temperature_2m_max,precipitation_probability_max',
    },
    signal,
    forecast,
  )
  return forecastOn(data, date)
}
