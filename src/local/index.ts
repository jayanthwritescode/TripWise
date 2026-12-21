import { dayCount, type Activity, type Plan, type TripRequest } from '../../shared/contract'
import { guides, type Point, type Stop } from './guides'

export const destinations = Object.keys(guides)
const regions: Record<string, string[]> = {
  Karnataka: ['Gokarna', 'Bengaluru'],
  Rajasthan: ['Jaipur', 'Udaipur'],
  Maharashtra: ['Mumbai'],
  Kerala: ['Kochi'],
  Goa: ['Goa'],
  Delhi: ['Delhi'],
}
const key = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

// Restrict matches to known names and region suffixes. For example, Kochi, Japan
// must never show pins from the city in Kerala.
export function matchDestination(input: string): string | undefined {
  const value = key(input)
  return destinations.find((name) => {
    const { aliases, country } = guides[name]
    const suffixes = ['', country]
    for (const [region, cities] of Object.entries(regions)) {
      if (cities.includes(name)) suffixes.push(region, region + ' ' + country)
    }
    return [name, ...aliases].some((alias) => suffixes.some((suffix) => value === key(alias + ' ' + suffix)))
  })
}

export function center(destination: string): Point | undefined {
  const city = matchDestination(destination)
  return city ? [...guides[city].center] : undefined
}

export function resolvePlace(destination: string, location: string): Point | undefined {
  const city = matchDestination(destination)
  if (!city) return
  const label = key(location)
  for (const area of guides[city].areas) {
    for (const [name, point] of area.stops) {
      if (key(name) === label || key(name + ' ' + city) === label) return [...point]
    }
  }
}

// Great-circle estimate only. Never used as a road or transit distance.
export function distanceKm([latA, lonA]: Point, [latB, lonB]: Point) {
  const rad = Math.PI / 180
  const h =
    Math.sin(((latB - latA) * rad) / 2) ** 2 +
    Math.cos(latA * rad) * Math.cos(latB * rad) * Math.sin(((lonB - lonA) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)))
}

function activity(locality: string, stop: Stop): Activity {
  const [location, , name, category, window, minutes, cost, indoor, description, alternative] = stop
  return {
    name,
    location,
    locality,
    minutes,
    window,
    description,
    cost: [...cost],
    category,
    indoor,
    ...(alternative ? { alternative } : {}),
  }
}

export function sample(destination: string): Plan {
  const city = matchDestination(destination)
  if (!city) throw new Error('No sample for this destination')
  const { title, summary, areas } = guides[city]
  return {
    title,
    destination: city,
    summary,
    days: areas.slice(0, 3).map(({ theme, locality, stops }) => ({
      theme,
      activities: stops.slice(0, 3).map((s) => activity(locality, s)),
    })),
  }
}

const paceLimits = {
  relaxed: { max: 2, minutes: 240 },
  balanced: { max: 3, minutes: 390 },
  packed: { max: 5, minutes: 540 },
}
const windows = { morning: 0, afternoon: 1, evening: 2 }

type Candidate = { stop: Stop; point: Point; details: Activity }
type Choice = { area: number; picks: Candidate[]; score: number }

function rank(picks: Candidate[], request: TripRequest, visited: boolean) {
  const costs = picks.reduce((sum, { details }) => sum + details.cost[1], 0)
  if (request.budget && costs > request.budget) return -Infinity
  const distance = picks.slice(1).reduce((km, { point }, i) => km + distanceKm(picks[i].point, point), 0)
  // Reserve additional time for changes of venue and longer transfers.
  const minutes =
    picks.reduce((t, { details }) => t + details.minutes, 0) + 15 * (picks.length - 1) + distance * 4
  if (minutes > paceLimits[request.pace].minutes) return -Infinity

  // Reward a requested category more than adding another stop. Prefer varied
  // interests, different times of day and shorter transfers in close calls.
  const matches = picks.map((p) => p.details.category).filter((c) => request.interests.includes(c))
  return (
    picks.length * 10 +
    matches.length * 18 +
    new Set(matches).size * 9 +
    new Set(picks.map((p) => p.details.window)).size * 2 -
    distance * 0.35 -
    (visited ? 5 : 0)
  )
}

// Each small hand-curated area has at most five stops. Compare all subsets so
// that one long or expensive stop doesn't automatically displace a better pair.
function choose(request: TripRequest, pools: Candidate[][], visited: Set<number>, daysLeft: number) {
  const remaining = pools.reduce((sum, pool) => sum + pool.length, 0)
  const max = Math.min(paceLimits[request.pace].max, Math.ceil(remaining / daysLeft))
  let best: Choice | undefined
  for (const [area, pool] of pools.entries()) {
    for (let mask = 1; mask < 2 ** pool.length; mask++) {
      const picks = pool.filter((_, i) => mask & (1 << i))
      if (picks.length > max) continue
      const score = rank(picks, request, visited.has(area))
      if (score > (best?.score ?? -Infinity)) best = { area, picks, score }
    }
  }
  return best
}

export function recommend(request: TripRequest): Plan | null {
  const city = matchDestination(request.destination)
  if (!city) return null
  const { areas } = guides[city]
  const count = dayCount(request)
  const pools = areas.map(({ locality, stops }) =>
    stops
      .map((stop) => ({ stop, point: stop[1], details: activity(locality, stop) }))
      .filter(({ details }) => !request.budget || details.cost[1] <= request.budget)
      .sort((a, b) => windows[a.details.window] - windows[b.details.window]),
  )
  const visited = new Set<number>()
  const days: Plan['days'] = []
  for (let left = count; left > 0; left--) {
    const choice = choose(request, pools, visited, left)
    if (!choice) {
      days.push({ theme: 'Free day · add your own stops', activities: [] })
      continue
    }
    const { area, picks } = choice
    const { theme, locality, stops } = areas[area]
    const activities = picks.map((p) => p.details)
    const includesHighlights = stops.slice(0, 3).every((stop) => picks.some((p) => p.stop === stop))
    days.push({
      theme:
        activities.length === 1
          ? activities[0].location
          : includesHighlights
            ? theme
            : (visited.has(area) ? 'More of ' : 'Exploring ') + locality,
      activities,
    })
    visited.add(area)
    pools[area] = pools[area].filter((p) => !picks.includes(p))
  }
  const summary = [
    'Each day focuses on one area. Allow extra for transport and check opening days.',
    days.some((d) => !d.activities.length)
      ? 'Some days are open because the remaining stops exceed your daily budget.'
      : '',
    request.preferences
      ? 'Check your additional preferences manually. Local plans use the selected interests, dates, pace and budget.'
      : '',
  ]
    .filter(Boolean)
    .join(' ')
  return { title: city + ' in ' + count + (count === 1 ? ' day' : ' days'), destination: city, summary, days }
}
