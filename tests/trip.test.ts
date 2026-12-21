import { describe, expect, it } from 'vitest'
import { RequestSchema } from '../shared/contract'
import { calendar } from '../src/export'
import {
  addDays,
  defaults,
  makeTrip,
  moveStop,
  parseTime,
  readTrips,
  schedule,
  storageKey,
  time,
  totals,
  type Stop,
  type Trip,
} from '../src/trip'

function stop(id: string, overrides: Partial<Stop> = {}): Stop {
  return {
    id,
    name: id,
    location: 'City Palace',
    locality: 'Jaipur',
    minutes: 60,
    window: 'morning',
    description: 'Walk through the courtyards.',
    cost: [50, 100],
    category: 'Culture',
    indoor: false,
    ...overrides,
  }
}

function trip(...days: Stop[][]): Trip {
  const t = makeTrip(defaults('Jaipur', '2028-02-28'), 'manual')
  days.forEach((activities, i) => {
    t.days[i].activities = activities
  })
  return t
}

describe('local scheduling', () => {
  it.each([
    ['relaxed', '10:00', '11:45', '13:30'],
    ['balanced', '09:00', '10:30', '13:00'],
    ['packed', '08:00', '09:15', '12:00'],
  ] as const)('respects %s buffers and preferred time windows', (pace, first, second, third) => {
    const stops = [stop('A'), stop('B'), stop('C', { window: 'afternoon' })]
    expect(schedule(stops, pace).map((slot) => time(slot.start))).toEqual([first, second, third])
  })

  it('reserves fixed bookings first, even when supplied in reverse order', () => {
    const stops = [
      stop('A'),
      stop('Train', { booking: true, fixed: parseTime('11:45') }),
      stop('B'),
      stop('Tour', { booking: true, fixed: parseTime('10:30') }),
    ]
    const snapshot = structuredClone(stops)
    const slots = schedule(stops, 'balanced')
    expect(slots.map((s) => [s.stop.id, time(s.start)])).toEqual([
      ['A', '09:00'],
      ['Tour', '10:30'],
      ['Train', '11:45'],
      ['B', '13:15'],
    ])
    expect(slots.every((s) => !s.conflict)).toBe(true)
    expect(stops).toEqual(snapshot)
    expect(schedule(stops, 'balanced')).toEqual(slots)
  })

  it('flags overlapping and overnight bookings without silently moving them', () => {
    const slots = schedule(
      [
        stop('A', { fixed: 0 }),
        stop('B', { fixed: 30 }),
        stop('C', { fixed: 90 }),
        stop('D', { fixed: 1420 }),
      ],
      'packed',
    )
    expect(slots.map((s) => s.start)).toEqual([0, 30, 90, 1420])
    expect(slots[0].conflict).toMatch(/overlap/i)
    expect(slots[1].conflict).toMatch(/overlap/i)
    expect(slots[2].conflict).toBeUndefined()
    expect(slots[3].conflict).toMatch(/midnight/i)
  })

  it('distinguishes late activities from ones that no longer fit', () => {
    const slots = schedule(
      [stop('A', { window: 'evening', minutes: 330 }), stop('B', { minutes: 120 })],
      'balanced',
    )
    expect(slots[0].conflict).toMatch(/late/i)
    expect(Number.isFinite(slots[1].start)).toBe(false)
    expect(slots[1].conflict).toBeTruthy()
  })
})

describe('editing a trip', () => {
  it('creates independent open days over a leap day and totals costs per traveller', () => {
    const t = trip()
    expect(t.request.end).toBe('2028-03-01')
    expect(addDays(t.request.start, 1)).toBe('2028-02-29')
    expect(totals(t.days, 3)).toEqual([0, 0])
    t.days[0].activities.push(stop('A'))
    t.days[2].activities.push(stop('B', { cost: [0, 20] }))
    expect(t.days[1].activities).toEqual([])
    expect(totals(t.days, 3)).toEqual([150, 360])
  })

  it('reorders and moves a flexible stop exactly once, leaving undo history intact', () => {
    const original = trip([stop('A'), stop('B'), stop('C')], [stop('D')])
    const ids = (t: Trip) => t.days.map((d) => d.activities.map((a) => a.id))
    const changed = moveStop(original, 0, 'C', 0, 'B')
    const moved = moveStop(changed, 0, 'A', 1, 'D')
    const appended = moveStop(moved, 1, 'A', 2)
    expect(ids(original)).toEqual([['A', 'B', 'C'], ['D'], []])
    expect(ids(changed)).toEqual([['A', 'C', 'B'], ['D'], []])
    expect(ids(moved)).toEqual([['C', 'B'], ['A', 'D'], []])
    expect(ids(appended)).toEqual([['C', 'B'], ['D'], ['A']])
    expect(totals(appended.days, 2)).toEqual(totals(original.days, 2))
  })

  it('ignores stale drops, invalid days, self drops and fixed stops even at midnight', () => {
    const t = trip([stop('A', { fixed: 0 }), stop('B')])
    expect(moveStop(t, 0, 'A', 1)).toBe(t)
    expect(moveStop(t, 0, 'B', 99)).toBe(t)
    expect(moveStop(t, 1, 'B', 0)).toBe(t)
    expect(moveStop(t, 0, 'B', 0, 'B')).toBe(t)
  })
})

describe('calendar export', () => {
  const now = new Date('2027-12-31T23:59:58.123Z')
  it('uses floating destination wall times and rolls across midnight and leap day', () => {
    const t = trip([stop('night', { fixed: 1410 })], [], [stop('morning')])
    const { count, skipped, data } = calendar(t, now)
    expect([count, skipped]).toEqual([2, 0])
    expect(data).toContain('DTSTAMP:20271231T235958Z\r\n')
    expect(data).toContain('DTSTART:20280228T233000\r\nDTEND:20280229T003000\r\n')
    expect(data).toContain('DTSTART:20280301T090000\r\nDTEND:20280301T100000\r\n')
    expect(calendar(t, now).data).toBe(data)
  })

  it('escapes content and folds UTF-8 lines without breaking a character', () => {
    const name = '京都🌸'.repeat(15)
    const description = 'Museum, garden; tram\\walk\r\nSUMMARY:extra'
    const { data } = calendar(trip([stop('a', { name, description })]), now)
    expect(data.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(data.endsWith('END:VCALENDAR\r\n')).toBe(true)
    for (const line of data.split('\r\n'))
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
    const unfolded = data.replaceAll('\r\n ', '')
    expect(unfolded).toContain('SUMMARY:' + name + '\r\n')
    expect(unfolded).toContain('LOCATION:City Palace\\, Jaipur\r\n')
    expect(unfolded).toContain('DESCRIPTION:Museum\\, garden\\; tram\\\\walk\\nSUMMARY:extra\r\n')
    expect(unfolded.match(/^SUMMARY:/gm)).toHaveLength(1)
  })

  it('omits only unscheduled stops, returning an accurate count', () => {
    const t = trip([stop('short'), stop('long', { window: 'evening', minutes: 480 })])
    const result = calendar(t, now)
    expect([result.count, result.skipped]).toEqual([1, 1])
    expect(result.data.match(/BEGIN:VEVENT/g)).toHaveLength(1)
    expect(result.data).not.toContain('SUMMARY:long')
    expect(calendar(trip(), now).count).toBe(0)
  })
})

const legacyKey = 'tripwise_saved_trips'
function storage(data: Record<string, unknown>) {
  return { getItem: (key: string) => (Object.hasOwn(data, key) ? JSON.stringify(data[key]) : null) }
}

function legacy(count = 2) {
  return {
    id: 'old',
    details: { destination: 'Jaipur', startDate: '2028-02-28', days: count, objective: 'Culture' },
    itinerary: {
      title: 'Old town',
      summary: 'Visit the bazaars.',
      selectedHotel: { name: 'Old Inn' },
      selectedFlight: { airline: 'Flight Co' },
      days: Array.from({ length: count }, (_, i) => ({
        theme: 'Day ' + (i + 1),
        activities: [
          { title: 'Tour', time: '2:15 PM', duration: '1h 30m', description: 'Palace https://example.org' },
          {
            title: 'Train',
            time: '12:30 AM',
            duration: '45 mins',
            description: 'Depart',
            location: 'Station',
          },
        ],
      })),
    },
  }
}

describe('browser archive', () => {
  it('reads an empty archive and prefers a new archive over old data, even after deletion', () => {
    expect(readTrips(storage({}))).toEqual({ trips: [], skipped: 0 })
    expect(readTrips(storage({ [storageKey]: [], [legacyKey]: [legacy()] }))).toEqual({
      trips: [],
      skipped: 0,
    })
  })

  it('retains valid records and counts malformed siblings', () => {
    const t = trip([stop('tour', { booking: true, fixed: 540 })])
    const badDays = { ...t, days: t.days.slice(1) }
    const badRange = trip([stop('invalid', { cost: [100, 50] })])
    const result = readTrips(storage({ [storageKey]: [null, t, badDays, badRange] }))
    expect(result).toEqual({ trips: [t], skipped: 3 })
  })

  it('rejects a malformed stored calendar ID before export', () => {
    const t = trip([stop('valid')])
    t.days[0].activities[0].id = 'multi\r\nline'
    expect(readTrips(storage({ [storageKey]: [t] }))).toEqual({ trips: [], skipped: 1 })
  })

  it('fails clearly for unreadable top-level data rather than returning an empty archive', () => {
    expect(() => readTrips(storage({ [storageKey]: { trips: [] } }))).toThrow()
    expect(() => readTrips({ getItem: () => '{' })).toThrow()
  })

  it('imports prior activities, mixed durations, AM/PM windows and selected providers', () => {
    const {
      trips: [t],
      skipped,
    } = readTrips(storage({ [legacyKey]: [legacy()] }))
    expect(skipped).toBe(0)
    expect(t.source).toBe('archive')
    expect(t.request.end).toBe('2028-02-29')
    expect(t.summary).toContain('Flight Co')
    expect(t.summary).toContain('Old Inn')
    const [tour, train] = t.days[0].activities
    expect(tour).toMatchObject({ name: 'Tour', location: 'Tour', window: 'afternoon', minutes: 90 })
    expect(tour.description).not.toContain('https://')
    expect(train).toMatchObject({ name: 'Train', location: 'Station', window: 'morning', minutes: 45 })
    expect(tour.id).not.toBe(train.id)
  })

  it('keeps old 14-day trips editable and loadable without raising the generation ceiling', () => {
    const { trips, skipped } = readTrips(storage({ [legacyKey]: [legacy(14)] }))
    expect(skipped).toBe(0)
    expect(trips[0].days).toHaveLength(14)
    expect(RequestSchema.safeParse(trips[0].request).success).toBe(false)
    const edited = moveStop(trips[0], 0, trips[0].days[0].activities[0].id, 13)
    expect(edited.days[13].activities).toHaveLength(3)
    expect(readTrips(storage({ [storageKey]: [edited] }))).toEqual({ trips: [edited], skipped: 0 })
    const invalid = { ...edited, source: 'ai' }
    expect(readTrips(storage({ [storageKey]: [invalid] })).skipped).toBe(1)
  })
})
