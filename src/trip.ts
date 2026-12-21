import { z } from 'zod'
import {
  ActivitySchema,
  PlanSchema,
  RequestSchema,
  dayCount,
  type TripRequest,
  type Plan,
} from '../shared/contract'

const StopSchema = ActivitySchema.extend({
  id: z
    .string()
    .min(1)
    .regex(/^[a-zA-Z0-9_-]+$/),
  fixed: z.number().int().min(0).max(1439).optional(),
  booking: z.boolean().optional(),
})
const Saved = z
  .object({
    id: z.string().min(1),
    request: z.strictObject(RequestSchema.shape),
    source: z.enum(['ai', 'fixture', 'local', 'manual', 'sample', 'archive']),
    title: z.string(),
    summary: z.string(),
    days: z
      .array(z.object({ theme: z.string(), activities: z.array(StopSchema) }))
      .min(1)
      .max(14),
  })
  .refine((t) => dayCount(t.request) === t.days.length && (t.source === 'archive' || t.days.length <= 10))
export type Trip = z.infer<typeof Saved>
export type Stop = z.infer<typeof StopSchema>
export type Day = Trip['days'][number]
export const sourceLabel = {
  ai: 'AI itinerary',
  fixture: 'Demo fixture',
  manual: 'Manual itinerary',
  local: 'Local itinerary',
  sample: 'Sample trip',
  archive: 'Imported trip',
}
export const uuid = () => crypto.randomUUID()
export const addDays = (date: string, offset: number) =>
  new Date(Date.parse(date) + offset * 86400000).toISOString().slice(0, 10)
export const today = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
export function defaults(destination = '', start = addDays(today(), 7)): TripRequest {
  return {
    destination,
    start,
    end: addDays(start, 2),
    interests: [],
    pace: 'balanced',
    preferences: '',
    budget: 0,
    travelers: 1,
  }
}
export const displayDate = (d: string, weekday = false) =>
  new Date(d).toLocaleDateString('en-GB', {
    weekday: weekday ? 'short' : undefined,
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
export const money = (value: number) =>
  value.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
export function makeTrip(request: TripRequest, source: Trip['source'], plan?: Plan): Trip {
  RequestSchema.parse(request)
  const data = plan && PlanSchema.parse(plan)
  if (data && data.days.length !== dayCount(request)) throw Error('Unexpected number of days')
  const days = data
    ? data.days.map((d) => ({ ...d, activities: d.activities.map((a) => ({ ...a, id: uuid() })) }))
    : Array.from({ length: dayCount(request) }, () => ({ theme: 'Open day', activities: [] }))
  return Saved.parse({
    id: uuid(),
    source,
    request,
    title: data?.title || request.destination,
    summary: data?.summary || '',
    days,
  })
}

export function time(mins: number) {
  return [Math.floor(mins / 60), mins % 60].map((n) => String(n).padStart(2, '0')).join(':')
}
export function parseTime(value: string) {
  const [h, m] = value.split(':').map(Number)
  return h * 60 + m
}
export function totals(days: Day[], people: number) {
  return days
    .flatMap((d) => d.activities)
    .reduce(([low, high], a) => [low + a.cost[0] * people, high + a.cost[1] * people], [0, 0])
}
export type Slot = { stop: Stop; start: number; conflict?: string }
const windows = { morning: 540, afternoon: 780, evening: 1020 }
// Reserve fixed bookings first. Fit flexible stops around them in the user's order.
// Travel buffers are conservative planning allowances, never real route times.
export function schedule(stops: Stop[], pace: TripRequest['pace']): Slot[] {
  const gap = { relaxed: 45, balanced: 30, packed: 15 }[pace]
  const booked: Slot[] = stops
    .filter((a) => a.fixed !== undefined)
    .map((stop) => ({ stop, start: stop.fixed! }))
    .sort((a, b) => a.start - b.start)
  booked.forEach((a, i) => {
    if (
      booked.some(
        (b, j) => i !== j && b.start < a.start + a.stop.minutes && a.start < b.start + b.stop.minutes,
      )
    )
      a.conflict = 'Overlapping bookings'
    else if (a.start + a.stop.minutes > 1440) a.conflict = 'Ends after midnight'
  })
  let next = pace === 'relaxed' ? 600 : pace === 'packed' ? 480 : 540
  const slots = [...booked]
  for (const stop of stops) {
    if (stop.fixed !== undefined) continue
    let start = Math.max(next, windows[stop.window] - (pace === 'packed' ? 60 : 0))
    for (const b of booked) {
      if (start + stop.minutes + gap > b.start && start < b.start + b.stop.minutes + gap)
        start = b.start + b.stop.minutes + gap
    }
    if (start + stop.minutes > 1440) {
      slots.push({ stop, start: Infinity, conflict: 'No space today. Move to another day.' })
      continue
    }
    slots.push({
      stop,
      start,
      conflict: start + stop.minutes > 1320 ? 'Late finish. Consider another day.' : undefined,
    })
    next = start + stop.minutes + gap
  }
  return slots.sort((a, b) => a.start - b.start)
}
export function moveStop(trip: Trip, from: number, id: string, to: number, before?: string) {
  const item = trip.days[from]?.activities.find((a) => a.id === id)
  if (!item || item.fixed !== undefined || id === before || !trip.days[to]) return trip
  const days = trip.days.map((d) => ({ ...d, activities: d.activities.filter((a) => a.id !== id) }))
  const list = days[to].activities
  const pos = list.findIndex((a) => a.id === before)
  list.splice(pos < 0 ? list.length : pos, 0, item)
  return { ...trip, days }
}

const archive = z.object({
  id: z.string(),
  details: z.object({ destination: z.string(), startDate: z.string() }),
  itinerary: z.object({
    title: z.string(),
    summary: z.string(),
    days: z
      .array(
        z.object({
          theme: z.string(),
          activities: z.array(
            z.object({
              title: z.string(),
              location: z.string().optional(),
              description: z.string(),
              duration: z.string(),
              time: z.string(),
            }),
          ),
        }),
      )
      .min(1)
      .max(14),
    selectedHotel: z.object({ name: z.string() }).optional(),
    selectedFlight: z.object({ airline: z.string() }).optional(),
  }),
})
function migrate(entry: unknown): Trip {
  const { id, details, itinerary: p } = archive.parse(entry)
  const start = details.startDate.slice(0, 10)
  const request = { ...defaults(details.destination, start), end: addDays(start, p.days.length - 1) }
  const clean = (s: string, n: number) =>
    s
      .replace(/https?:\S+|www\.\S+/gi, '')
      .replace(/[<>\u0000-\u001f]/g, ' ')
      .trim()
      .slice(0, n) || '—'
  const summary = [p.summary, p.selectedFlight?.airline, p.selectedHotel?.name].filter(Boolean).join(' · ')
  return Saved.parse({
    id: 'archive-' + id,
    request,
    source: 'archive',
    title: p.title,
    summary,
    days: p.days.map((d) => ({
      theme: d.theme,
      activities: d.activities.map((a) => {
        const hour = Number(a.time.match(/\d+/)?.[0] || 9)
        const h = /pm/i.test(a.time) ? (hour % 12) + 12 : /am/i.test(a.time) ? hour % 12 : hour
        const hours = a.duration.match(/([\d.]+)\s*h/i)
        const mins = a.duration.match(/(\d+)\s*m/i)
        const minutes = hours ? Number(hours[1]) * 60 + Number(mins?.[1] || 0) : parseFloat(a.duration)
        return {
          id: uuid(),
          name: clean(a.title, 90),
          location: clean(a.location || a.title, 90),
          locality: clean(details.destination, 70),
          minutes: Math.max(10, Math.min(480, Math.round(minutes) || 60)),
          window: h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening',
          description: clean([a.time, a.duration, a.description].join(' · '), 240),
          cost: [0, 0],
          category: 'Culture',
          indoor: false,
        }
      }),
    })),
  })
}
export const storageKey = 'tripwise.v2'
export function readTrips(storage: Pick<Storage, 'getItem'>) {
  const current = storage.getItem(storageKey)
  const raw: unknown = JSON.parse(current ?? storage.getItem('tripwise_saved_trips') ?? '[]')
  if (!Array.isArray(raw)) throw Error('Invalid archive')
  const trips: Trip[] = []
  for (const item of raw) {
    try {
      trips.push(current === null ? migrate(item) : Saved.parse(item))
    } catch {
      /* isolate corrupt entries */
    }
  }
  return { trips, skipped: raw.length - trips.length }
}
