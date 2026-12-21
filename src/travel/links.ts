import type { Activity, TripRequest } from '../../shared/contract'
import { matchDestination } from '../local'
import { addDays } from '../trip'

export type Point = [number, number]
export type Pin = { label: string; index: number; point: Point }

function url(base: string, params: Record<string, string>) {
  const link = new URL(base)
  link.search = new URLSearchParams(params).toString()
  return link.href
}

const cityPages = new Map([
  ['bengaluru', 'bangalore'],
  ['kochi', 'cochin'],
  ['delhi', 'delhi'],
  ['mumbai', 'mumbai'],
  ['goa', 'goa'],
  ['udaipur', 'udaipur'],
  ['jaipur', 'jaipur'],
  ['gokarna', 'gokarna'],
])

type Search = Pick<TripRequest, 'destination' | 'travelers' | 'start' | 'end'> & {
  rooms: number
  origin: string
  roundTrip: boolean
}

export function travelLinks({ destination, travelers, start, end, rooms, origin, roundTrip }: Search) {
  const checkout = start === end ? addDays(start, 1) : end
  const adults = travelers === 1 ? '1 adult' : travelers + ' adults'
  const from = origin.trim() ? ' from ' + origin.trim() : ''
  const flights =
    (roundTrip ? 'Flights' : 'One-way flights') +
    from +
    ' to ' +
    destination +
    ' on ' +
    start +
    (roundTrip ? ' returning ' + end : '') +
    ' for ' +
    adults
  const stays =
    'Hotels in ' +
    destination +
    ' from ' +
    start +
    ' to ' +
    checkout +
    ' for ' +
    adults +
    ', ' +
    rooms +
    (rooms === 1 ? ' room' : ' rooms')
  const slug = cityPages.get(matchDestination(destination)?.toLowerCase() ?? '')
  return {
    flights,
    stays,
    checkout,
    providers: [
      {
        label: 'Google Flights',
        href: url('https://www.google.com/travel/flights', { q: flights }),
        hint: 'Flight search',
      },
      { label: 'Skyscanner', href: 'https://www.skyscanner.co.in/', hint: 'Enter details' },
      {
        label: 'Booking.com',
        href: url('https://www.booking.com/searchresults.html', {
          ss: destination,
          checkin: start,
          checkout,
          group_adults: String(travelers),
          no_rooms: String(rooms),
          group_children: '0',
        }),
        hint: 'Stay search',
      },
      {
        label: 'Google Hotels',
        href: url('https://www.google.com/travel/hotels', { q: stays }),
        hint: 'Stay search',
      },
      {
        label: 'MakeMyTrip',
        href: slug
          ? 'https://www.makemytrip.com/hotels/' + slug + '-hotels.html'
          : 'https://www.makemytrip.com/',
        hint: slug ? 'City hotels' : 'Enter details',
      },
    ],
  }
}

// The Maps URL grammar reserves a pipe between waypoints.
export function placeLabel(destination: string, stop: Pick<Activity, 'location' | 'locality'>) {
  return [...new Set([stop.location, stop.locality, destination].filter(Boolean))]
    .join(', ')
    .replaceAll('|', ' ')
}

export function placeLink(label: string) {
  return url('https://www.google.com/maps/search/', {
    api: '1',
    query: Array.from(label).slice(0, 160).join(''),
  })
}

// Limit each link to three intermediate stops (mobile browsers) and 2,048 encoded characters.
// Repeat the last stop as the next origin so no segment is skipped.
export function directions(places: string[]) {
  const routes: { from: number; to: number; href: string }[] = []
  let from = 0
  while (from < places.length - 1) {
    let to = Math.min(from + 4, places.length - 1)
    const link = () =>
      url('https://www.google.com/maps/dir/', {
        api: '1',
        origin: places[from],
        destination: places[to],
        ...(to > from + 1 ? { waypoints: places.slice(from + 1, to).join('|') } : {}),
      })
    while (to > from + 1 && link().length > 2048) to--
    // Fall back to the individual search links instead of routing to a truncated name.
    if (link().length > 2048) return []
    routes.push({ from: from + 1, to: to + 1, href: link() })
    from = to
  }
  return routes
}
