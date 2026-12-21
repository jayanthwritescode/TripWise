import { describe, expect, it } from 'vitest'
import { ActivitySchema, PlanSchema, type TripRequest } from '../shared/contract'
import {
  center,
  destinations,
  distanceKm,
  matchDestination,
  recommend,
  resolvePlace,
  sample,
} from '../src/local'
import { guides } from '../src/local/guides'
import { defaults, makeTrip, schedule } from '../src/trip'

const request = (destination: string, n = 1, options: Partial<TripRequest> = {}): TripRequest => ({
  ...defaults(destination, '2030-03-01'),
  end: '2030-03-' + String(n).padStart(2, '0'),
  ...options,
})

describe.each(destinations)('offline guide for %s', (destination) => {
  it('has a fixed three-day sample that can be edited without changing the guide', () => {
    const plan = sample(destination)
    expect(PlanSchema.parse(plan).days).toHaveLength(3)
    for (const day of plan.days) expect(day.activities).toHaveLength(3)
    plan.days[0].activities[0].cost[0] = 999999
    plan.days[1].activities.reverse()
    expect(sample(destination).days[0].activities[0].cost[0]).toBeLessThan(999999)
    expect(sample(destination).days[1]).not.toEqual(plan.days[1])
  })
  it('has identifiable nearby pins and valid metadata for every stop', () => {
    const locations = new Set()
    for (const { locality, stops } of guides[destination].areas) {
      expect(stops.length).toBeLessThanOrEqual(5)
      for (const [
        location,
        point,
        name,
        category,
        window,
        minutes,
        cost,
        indoor,
        description,
        alternative,
      ] of stops) {
        ActivitySchema.parse({
          location,
          locality,
          name,
          category,
          window,
          minutes,
          cost,
          indoor,
          description,
          alternative,
        })
        expect(locations.has(location)).toBe(false)
        locations.add(location)
        expect(resolvePlace(destination, location)).toEqual(point)
        expect(distanceKm(center(destination)!, point)).toBeLessThan(100)
      }
    }
    expect(locations.size).toBeGreaterThanOrEqual(10)
  })
  it('covers ten days at all paces with no duplicate stops or scheduling conflicts', () => {
    for (const pace of ['relaxed', 'balanced', 'packed'] as const) {
      const input = request(destination, 10, { pace, interests: ['Food', 'Nature'] })
      const plan = recommend(input)!
      expect(recommend(input)).toEqual(plan)
      const trip = makeTrip(input, 'local', plan)
      expect(trip.days).toHaveLength(10)
      const stops = trip.days.flatMap((d) => d.activities)
      expect(new Set(stops.map((s) => s.name)).size).toBe(stops.length)
      for (const day of trip.days) {
        expect(new Set(day.activities.map((s) => s.locality)).size).toBe(1)
        expect(schedule(day.activities, pace).every((slot) => !slot.conflict)).toBe(true)
      }
    }
  })
  it('honours the upper expense bound even with a low budget and a large party', () => {
    const plan = recommend(request(destination, 10, { budget: 160, travelers: 10 }))!
    expect(plan.days[0].activities.length).toBeGreaterThan(0)
    for (const { activities } of plan.days) {
      expect(activities.reduce((sum, s) => sum + s.cost[1], 0)).toBeLessThanOrEqual(160)
    }
  })
})

it('uses interests and pace when choosing between nearby stops', () => {
  const day = (options: Partial<TripRequest>) => recommend(request('Jaipur', 1, options))!.days[0].activities
  const food = day({ interests: ['Food'] })
  expect(food.some((a) => a.category === 'Food')).toBe(true)
  expect(day({ interests: ['Culture'] })).not.toEqual(food)
  expect(day({ pace: 'relaxed' }).length).toBeLessThan(day({ pace: 'packed' }).length)
})
it('identifies only supported destinations and known landmarks', () => {
  expect(matchDestination('  Bangalore, Karnataka, India ')).toBe('Bengaluru')
  expect(matchDestination('New Delhi')).toBe('Delhi')
  expect(matchDestination('Kyōto, Japan')).toBe('Kyoto')
  expect(matchDestination('Kochi, Japan')).toBeUndefined()
  expect(resolvePlace('Jaipur', 'HAWA MAHAL, Jaipur')).toEqual([26.924, 75.8267])
  expect(resolvePlace('Kyoto', 'Hawa Mahal')).toBeUndefined()
  expect(resolvePlace('Goa', '15.42, 70.11')).toBeUndefined()
  expect(recommend(request('New York'))).toBeNull()
  expect(center('constructor')).toBeUndefined()
})
it('keeps one Tuscan city per day, even for a packed trip', () => {
  const plan = recommend(request('Tuscany', 3, { pace: 'packed', interests: ['Art', 'Nature'] }))!
  for (const day of plan.days) expect(new Set(day.activities.map((s) => s.locality)).size).toBe(1)
})
it('leaves days open once an exceptionally low budget exhausts the guide', () => {
  const plan = recommend(request('Gokarna', 10, { budget: 1, preferences: 'Bring snacks' }))!
  expect(plan.days.at(-1)?.activities).toEqual([])
  expect(plan.summary).toContain('budget')
  expect(plan.summary).toContain('preferences')
  expect(PlanSchema.safeParse(plan).success).toBe(true)
})
it('computes geographic distance in kilometres including the antimeridian', () => {
  expect(distanceKm([0, 0], [0, 0])).toBe(0)
  expect(distanceKm([0, -179.5], [0, 179.5])).toBeCloseTo(111.195, 2)
})
