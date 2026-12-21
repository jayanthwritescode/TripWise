import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, ChevronDown, CloudSun, Map, MapPin, Plane, Plus, Route } from 'lucide-react'
import type { Activity, TripRequest } from '../../shared/contract'
import { resolvePlace, distanceKm, center } from '../local'
import { addDays } from '../trip'
import { directions, placeLabel, placeLink, travelLinks, type Pin } from './links'
import { MapView } from './MapView'
import { findPlaces, getForecast, type Place, type Conditions } from './weather'
import './explore.css'

type Props = { request: TripRequest; dayIndex: number; activities: Activity[]; onBook: () => void }
const external = { target: '_blank', rel: 'noopener noreferrer' }
const weatherEnabled = import.meta.env.VITE_WEATHER !== 'false'

function useLookup<T>() {
  const active = useRef<AbortController | null>(null)
  const [state, setState] = useState<{ busy?: boolean; result?: T; error?: boolean }>({})
  useEffect(() => () => active.current?.abort(), [])
  async function run(load: (signal: AbortSignal) => Promise<T>) {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setState({ busy: true })
    const timer = setTimeout(() => controller.abort(), 9000)
    try {
      const result = await load(controller.signal)
      setState(controller.signal.aborted ? { error: true } : { result })
    } catch {
      setState({ error: true })
    } finally {
      clearTimeout(timer)
      active.current = null
    }
  }
  return { ...state, run }
}

function Forecast({ place, date }: { place: Place; date: string }) {
  const lookup = useLookup<Conditions | undefined>()
  const ahead = Date.parse(date) - Date.now()
  // Allow for UTC offsets. The provider's local dates are authoritative.
  const inRange = ahead > -2 * 86400000 && ahead < 16 * 86400000
  const data = lookup.result
  return (
    <div className="tw-weather">
      <div className="tw-inline">
        <CloudSun size={19} /> <strong>Weather near {place.label}</strong>
      </div>
      {!inRange || ('result' in lookup && !data) ? (
        <p>Forecast unavailable for this day. Check within 16 days of travel.</p>
      ) : data ? (
        <div role="status">
          <strong>
            {data.low}–{data.high} °C
          </strong>
          {data.rain != null && <> · Up to {data.rain}% chance of precipitation</>}
          {data.rain != null && data.rain >= 60 && <p>Keep an indoor option handy for showers.</p>}
        </div>
      ) : (
        <>
          <button
            className="tw-text"
            type="button"
            disabled={lookup.busy}
            onClick={() => lookup.run((signal) => getForecast(place.point, date, signal))}
          >
            {lookup.busy ? 'Checking forecast…' : 'Check forecast'}
          </button>
          {lookup.error && <p role="status">Weather unavailable. Try again later.</p>}
        </>
      )}
      <p>
        Forecast by{' '}
        <a {...external} href="https://open-meteo.com/">
          Open-Meteo
        </a>{' '}
        ·{' '}
        <a {...external} href="https://creativecommons.org/licenses/by/4.0/">
          CC BY 4.0
        </a>
        {data && ' · Rounded temperatures'}
      </p>
    </div>
  )
}

function CityPicker({ destination, choose }: { destination: string; choose: (place: Place) => void }) {
  const lookup = useLookup<Place[]>()
  return (
    <>
      <p>Open-Meteo can look up {destination} for a city map and forecast.</p>
      {!lookup.result?.length ? (
        <button
          type="button"
          className="tw-text"
          disabled={lookup.busy}
          onClick={() => lookup.run((signal) => findPlaces(destination, signal))}
        >
          {lookup.busy ? 'Finding cities…' : 'Find city'}
        </button>
      ) : (
        lookup.result.map((place, i) => (
          <button type="button" key={i} className="tw-text" onClick={() => choose(place)}>
            {place.label}
          </button>
        ))
      )}
      {(lookup.error || lookup.result?.length === 0) && (
        <p role="status">No city match available. Use the Google Maps links.</p>
      )}
      <p>
        Location data by{' '}
        <a {...external} href="https://www.geonames.org/">
          GeoNames
        </a>{' '}
        via{' '}
        <a {...external} href="https://open-meteo.com/">
          Open-Meteo
        </a>
      </p>
    </>
  )
}

function DayRoute({ request, activities, dayIndex }: Omit<Props, 'onBook'>) {
  const [open, setOpen] = useState(false)
  const [city, setCity] = useState<Place>()
  const { destination, start } = request
  const date = addDays(start, dayIndex)
  const pins = useMemo(
    () =>
      activities.flatMap<Pin>(({ location }, index) => {
        const point = resolvePlace(destination, location)
        return point ? [{ index: index + 1, point, label: location }] : []
      }),
    [destination, activities],
  )
  const area = useMemo(() => center(destination), [destination])
  const place = pins[0] ?? (area ? { point: area, label: destination } : city)
  const km =
    pins.length > 1 && pins.length === activities.length
      ? pins.slice(1).reduce((sum, next, index) => sum + distanceKm(pins[index].point, next.point), 0)
      : undefined
  const labels = activities.map((a) => placeLabel(destination, a))
  const routes = directions(labels)
  return (
    <section>
      <h3>
        <Route size={21} />
        Day {dayIndex + 1} route
      </h3>
      {place && (
        <>
          <button type="button" className="tw-action" aria-expanded={open} onClick={() => setOpen(!open)}>
            <Map size={16} />
            {open ? 'Hide map' : 'Load OpenStreetMap'}
          </button>
          {open && <MapView pins={pins} center={place.point} />}
          <p>
            {pins.length
              ? pins.length === activities.length
                ? 'Map pins are approximate.'
                : 'Approximate pins for ' + pins.length + ' of ' + activities.length + ' stops.'
              : 'Area map only. No individual stop pins.'}
            {km !== undefined && <> About {km.toFixed(1)} km in straight lines. Actual routes vary.</>}
          </p>
          {city && !pins.length && (
            <p>
              City by{' '}
              <a href="https://www.geonames.org/" {...external}>
                GeoNames
              </a>{' '}
              ·{' '}
              <button
                className="tw-reset"
                type="button"
                onClick={() => {
                  setOpen(false)
                  setCity(undefined)
                }}
              >
                Change city
              </button>
            </p>
          )}
        </>
      )}
      {!place && <p>No local pins. Check locations on Google Maps.</p>}
      <ol>
        {activities.map((stop, i) => (
          <li key={i}>
            <a {...external} href={placeLink(labels[i])} aria-label={'Search Google Maps for ' + labels[i]}>
              <span>{i + 1}</span>
              {stop.location}
              <ArrowUpRight size={15} />
            </a>
          </li>
        ))}
      </ol>
      {activities.length > 1 && !routes.length && <p>Route link too long. Open stops individually.</p>}
      {routes.map(({ from, to, href }) => (
        <a key={from} href={href} {...external} className="tw-text">
          <MapPin size={15} /> Google Maps directions{routes.length > 1 && ' · ' + from + '–' + to}
          <ArrowUpRight size={15} />
        </a>
      ))}
      {!activities.length && (
        <a {...external} className="tw-text" href={placeLink(destination)}>
          Find {destination} on Google Maps <ArrowUpRight size={15} />
        </a>
      )}
      {weatherEnabled &&
        (place ? (
          <Forecast key={place.point.join(',') + date} place={place} date={date} />
        ) : (
          <CityPicker destination={destination} choose={setCity} />
        ))}
    </section>
  )
}

function Bookings({ request, onBook }: Pick<Props, 'request' | 'onBook'>) {
  const [origin, setOrigin] = useState('')
  const [rooms, setRooms] = useState(1)
  const [roundTrip, setRoundTrip] = useState(true)
  const [copied, setCopied] = useState('')
  const { travelers } = request
  const { flights, stays, providers } = travelLinks({ ...request, origin, rooms, roundTrip })
  const details = flights + '\n' + stays
  return (
    <section>
      <details>
        <summary>
          <h3>
            <Plane size={20} />
            Flights &amp; stays
            <ChevronDown size={18} />
          </h3>
        </summary>
        <label>
          Flying from
          <input
            maxLength={80}
            value={origin}
            placeholder="City or airport"
            onChange={(e) => setOrigin(e.target.value)}
          />
        </label>
        <div className="tw-fields">
          <label>
            Flight
            <select
              value={roundTrip ? 'return' : 'one'}
              onChange={(e) => setRoundTrip(e.target.value === 'return')}
            >
              <option value="return">Round trip</option>
              <option value="one">One way</option>
            </select>
          </label>
          <label>
            Rooms
            <select value={rooms} onChange={(e) => setRooms(Number(e.target.value))}>
              {Array.from({ length: travelers }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p>{flights}</p>
        <p>{stays}</p>
        <button
          type="button"
          className="tw-text"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(details)
              setCopied(details)
            } catch {
              setCopied('failed')
            }
          }}
        >
          {copied === details ? 'Copied' : 'Copy search details'}
        </button>
        {copied === 'failed' && <p>Select the details above to copy them manually.</p>}
        <div className="tw-links">
          {providers.map(({ label, hint, href }) => (
            <a {...external} href={href} key={label}>
              {label}
              <span>{hint}</span>
              <ArrowUpRight size={15} />
            </a>
          ))}
        </div>
        <p>Providers may reset dates and guest counts. Check details and prices on their sites.</p>
      </details>
      <button type="button" className="tw-action" onClick={onBook}>
        <Plus size={16} />
        Add a booking
      </button>
    </section>
  )
}

export default function Explore({ request, activities, dayIndex, onBook }: Props) {
  return (
    <aside className="tw-explore" aria-label="Travel tools">
      <DayRoute
        key={'route:' + request.destination + request.start + dayIndex}
        request={request}
        activities={activities}
        dayIndex={dayIndex}
      />
      <Bookings
        key={'bookings:' + request.destination + request.start + request.travelers}
        request={request}
        onBook={onBook}
      />
    </aside>
  )
}
