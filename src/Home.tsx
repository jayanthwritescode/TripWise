import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  MapPin,
  Users,
  CalendarDays,
  Sparkles,
  ChevronDown,
  Landmark,
  Utensils,
  Trees,
  Mountain,
  Waves,
  ShoppingBag,
  Music,
  Palette,
  LoaderCircle,
  Minus,
  Plus,
  Globe2,
} from 'lucide-react'
import { RequestSchema, interests, dayCount, type TripRequest } from '../shared/contract'
import { defaults, addDays, displayDate, makeTrip, today, type Trip } from './trip'
import { destinations, matchDestination, recommend, sample } from './local'
import { Dialog } from './Dialog'
import { generate, GenerationError, worker, siteKey } from './generate'
import Verification from './Verification'

const icons = [Landmark, Utensils, Trees, Mountain, Waves, ShoppingBag, Music, Palette]
const featured = [
  ['Jaipur', 'India', 'Palaces & crafts'],
  ['Goa', 'India', 'Beaches & churches'],
  ['Kyoto', 'Japan', 'Temples & gardens'],
  ['Tuscany', 'Italy', 'Art & old towns'],
]
function DateFields({ r, patch }: { r: TripRequest; patch: (x: Partial<TripRequest>) => void }) {
  return (
    <div className="fields">
      <label>
        Start date
        <input
          type="date"
          required
          value={r.start}
          min={today()}
          max="9999-12-21"
          onChange={(e) => {
            const start = e.target.value
            patch(
              start && start >= '1000-01-01' && start <= '9999-12-21'
                ? { start, end: addDays(start, Math.min(Math.max(dayCount(r) || 3, 1), 10) - 1) }
                : { start },
            )
          }}
        />
      </label>
      <label>
        End date
        <input
          type="date"
          required
          value={r.end}
          min={r.start || today()}
          max={r.start && r.start <= '9999-12-21' ? addDays(r.start, 9) : undefined}
          onChange={(e) => patch({ end: e.target.value })}
        />
      </label>
    </div>
  )
}
export function Home({ open, online }: { open: (t: Trip) => void; online: boolean }) {
  const [r, set] = useState(() => defaults())
  const [dialog, show] = useState<'dates' | 'plan' | 'people' | 'all'>()
  const [error, setError] = useState('')
  const [canRepair, repair] = useState(false)
  const [loading, setLoading] = useState(false)
  const [token, setToken] = useState('')
  const [challenge, reload] = useState(0)
  const active = useRef<AbortController | null>(null)

  const local = matchDestination(r.destination.trim())
  const ai = !!worker && online
  const fixture = /^http:\/\/(localhost|127\.0\.0\.1):8787$/.test(worker)
  const count = dayCount(r)
  function patch(x: Partial<TripRequest>) {
    set((v) => ({ ...v, ...x }))
    setError('')
    repair(false)
  }
  function resetToken() {
    setToken('')
    reload((v) => v + 1)
  }
  function cancel() {
    active.current?.abort()
    active.current = null
    setLoading(false)
    repair(false)
    resetToken()
  }
  function close() {
    cancel()
    show(undefined)
    setError('')
  }
  useEffect(
    () => () => {
      active.current?.abort()
      active.current = null
    },
    [],
  )
  function getRequest() {
    const parsed = RequestSchema.safeParse({ ...r, preferences: r.preferences.trim().replace(/\s+/g, ' ') })
    if (!parsed.success || r.start < today()) {
      setError(
        'Enter a destination and 1–10 travel days. Leave out web links, angle brackets and contact details.',
      )
      return
    }
    return parsed.data
  }
  async function run(mode: 'ai' | 'local' | 'manual', isRepair = false) {
    if (active.current) return
    if (mode === 'ai' && canRepair && !isRepair) return
    const req = getRequest()
    if (!req) return
    setError('')
    repair(false)
    if (mode === 'manual') {
      open(makeTrip(req, 'manual'))
      return
    }
    if (mode === 'local') {
      const plan = recommend(req)
      if (plan) open(makeTrip(req, 'local', plan))
      else setError('No local route here yet. Start manually or try a sample.')
      return
    }
    const controller = new AbortController()
    active.current = controller
    setLoading(true)
    const timeout = setTimeout(() => controller.abort(), 90000)
    try {
      performance.mark('tripwise:request')
      const trip = await generate(req, controller.signal, token, isRepair)
      if (active.current === controller && !controller.signal.aborted) {
        performance.mark('tripwise:validated')
        open(trip)
      }
    } catch (err) {
      if (active.current !== controller) return
      setError(
        controller.signal.aborted
          ? 'The request timed out. It may still count toward your limit.'
          : err instanceof GenerationError
            ? err.message
            : 'Couldn’t get a valid plan. Check your connection or continue locally.',
      )
      repair(err instanceof GenerationError && err.reason === 'malformed' && !isRepair)
    } finally {
      clearTimeout(timeout)
      if (active.current === controller) {
        active.current = null
        setLoading(false)
        resetToken()
      }
    }
  }
  function preview(d: string) {
    performance.mark('tripwise:sample')
    open(makeTrip(defaults(d), 'sample', sample(d)))
  }
  const places = (
    <datalist id="places">
      {destinations.map((d) => (
        <option value={d} key={d} />
      ))}
    </datalist>
  )
  const dates = <DateFields r={r} patch={patch} />
  const people = (
    <div className="people">
      <span>Travellers</span>
      <button
        type="button"
        className="icon"
        aria-label="Fewer travellers"
        disabled={r.travelers <= 1}
        onClick={() => patch({ travelers: r.travelers - 1 })}
      >
        <Minus size={16} />
      </button>
      {r.travelers}
      <button
        type="button"
        className="icon"
        aria-label="More travellers"
        disabled={r.travelers >= 20}
        onClick={() => patch({ travelers: r.travelers + 1 })}
      >
        <Plus size={16} />
      </button>
    </div>
  )
  return (
    <main>
      <section className="hero">
        <div className="art" aria-hidden="true"></div>
        <div className="wrap">
          <div className="intro">
            <h1>
              Your next trip,
              <br />
              <em>thoughtfully</em> planned.
            </h1>
            <p>
              Build a day-by-day itinerary around your interests,
              <br className="wide" /> your pace and your budget.
            </p>
          </div>
          <form
            className="search"
            onSubmit={(e) => {
              e.preventDefault()
              show('plan')
            }}
          >
            <label>
              <MapPin />
              <span>
                Destination
                <input
                  list="places"
                  maxLength={80}
                  autoComplete="off"
                  placeholder="Where to?"
                  value={r.destination}
                  onChange={(e) => patch({ destination: e.target.value })}
                />
              </span>
            </label>
            {places}
            <button type="button" onClick={() => show('dates')}>
              <CalendarDays />
              <span>
                Dates
                <small>
                  {r.start && r.end ? displayDate(r.start) + ' – ' + displayDate(r.end) : 'Select dates'}
                </small>
              </span>
              <ChevronDown />
            </button>
            <button type="button" onClick={() => show('people')}>
              <Users />
              <span>
                Travellers
                <small>
                  {r.travelers} traveller{r.travelers > 1 ? 's' : ''}
                </small>
              </span>
              <ChevronDown />
            </button>
            <button className="primary">
              Plan my trip <ArrowRight size={19} />
            </button>
          </form>
        </div>
      </section>
      <section id="samples" className="wrap samples">
        <div className="sample-head">
          <h2>Explore sample trips</h2>
          <button className="link" onClick={() => show('all')}>
            View all trips <ArrowRight size={17} />
          </button>
        </div>
        <div className="cards">
          {featured.map(([name, country, theme]) => (
            <button
              key={name}
              onClick={() => preview(name)}
              className="card"
              aria-label={'Explore ' + name + ' sample trip'}
            >
              <img src={'/' + name.toLowerCase() + '.svg'} alt="" width="500" height="340" />
              <span className="badge">3 days</span>
              <div>
                <h3>{name}</h3>
                <small>
                  {country} · {theme}
                </small>
              </div>
              <span className="circle">
                <ArrowUpRight size={19} />
              </span>
            </button>
          ))}
        </div>
      </section>
      <footer className="wrap">
        <Globe2 size={17} />
        TripWise <span>Save and edit trips on this device, even offline.</span>
      </footer>
      {dialog === 'all' && (
        <Dialog title="Sample trips" close={close}>
          <p>Open a three-day sample to edit and save your own copy.</p>
          <div className="choices">
            {destinations.map((d) => (
              <button key={d} className="outline" onClick={() => preview(d)}>
                {d}
                <ArrowUpRight size={16} />
              </button>
            ))}
          </div>
        </Dialog>
      )}
      {(dialog === 'dates' || dialog === 'people') && (
        <Dialog title={dialog === 'dates' ? 'Travel dates' : 'Travel party'} close={close}>
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault()
              close()
            }}
          >
            {dialog === 'dates' ? (
              <>
                {dates}
                <small>Choose up to 10 days, including arrival and departure.</small>
              </>
            ) : (
              people
            )}
            <button className="primary">Done</button>
          </form>
        </Dialog>
      )}
      {dialog === 'plan' && (
        <Dialog title="Personalise your trip" close={close}>
          {loading ? (
            <div className="empty" role="status">
              <LoaderCircle className="spin" />
              <h3>
                Planning {count} {count === 1 ? 'day' : 'days'} in {r.destination}…
              </h3>
              <p>Waiting for a complete itinerary. Cancelling may still use a request.</p>
              <button className="outline" onClick={cancel}>
                Cancel request
              </button>
            </div>
          ) : (
            <form
              className="form"
              onSubmit={(e) => {
                e.preventDefault()
                run(ai ? 'ai' : local ? 'local' : 'manual')
              }}
            >
              <div className="fields">
                <label>
                  Destination
                  <input
                    autoFocus={!r.destination}
                    maxLength={80}
                    list="places"
                    required
                    value={r.destination}
                    placeholder="City or region"
                    onChange={(e) => patch({ destination: e.target.value })}
                  />
                </label>
                {people}
              </div>
              {dates}
              <fieldset>
                <legend>What do you enjoy?</legend>
                <div className="choices">
                  {interests.map((name, i) => {
                    const Icon = icons[i],
                      selected = r.interests.includes(name)
                    return (
                      <button
                        key={name}
                        type="button"
                        aria-pressed={selected}
                        className="chip"
                        onClick={() =>
                          patch({
                            interests: selected
                              ? r.interests.filter((v) => v !== name)
                              : [...r.interests, name],
                          })
                        }
                      >
                        <Icon size={15} />
                        {name}
                      </button>
                    )
                  })}
                </div>
              </fieldset>
              <div className="fields">
                <label>
                  Pace
                  <select
                    value={r.pace}
                    onChange={(e) => patch({ pace: e.target.value as TripRequest['pace'] })}
                  >
                    <option value="relaxed">Relaxed</option>
                    <option value="balanced">Balanced</option>
                    <option value="packed">Packed</option>
                  </select>
                </label>
                <label>
                  ₹ per person / day
                  <input
                    type="number"
                    min="0"
                    max="1000000"
                    placeholder="No target"
                    value={r.budget || ''}
                    onChange={(e) => patch({ budget: Number(e.target.value) })}
                  />
                </label>
              </div>
              <label>
                Preferences (optional)
                <textarea
                  rows={2}
                  maxLength={400}
                  value={r.preferences}
                  placeholder="Vegetarian food, quiet mornings…"
                  onChange={(e) => patch({ preferences: e.target.value })}
                />
              </label>
              <small>
                {ai
                  ? fixture
                    ? 'Local demo Worker. Sends these fields to localhost and returns placeholder activities.'
                    : 'AI sends these details to Cloudflare. Leave out personal information. Up to 3 requests per day, subject to shared limits.'
                  : !online
                    ? 'Offline. '
                    : 'AI isn’t connected. '}
                {!ai &&
                  (local
                    ? 'Local plans use the destination guide, interests, pace and budget. Notes are kept with your trip.'
                    : 'Start manually anywhere, or pick a local guide for automatic planning.')}
              </small>
              {!local && (
                <div className="choices">
                  {destinations.map((d) => (
                    <button key={d} type="button" className="link" onClick={() => patch({ destination: d })}>
                      {d}
                    </button>
                  ))}
                </div>
              )}
              {ai && siteKey && <Verification key={challenge} onToken={setToken} />}
              {error && (
                <div className="notice" role="alert">
                  {error}
                </div>
              )}
              {canRepair && ai ? (
                <button
                  type="button"
                  disabled={!!siteKey && !token}
                  className="primary"
                  onClick={() => run('ai', true)}
                >
                  Repair once (uses quota)
                </button>
              ) : (
                <button className="primary" disabled={ai && !!siteKey && !token}>
                  {ai ? (
                    <>
                      <Sparkles size={18} />
                      {fixture ? 'Generate demo itinerary' : 'Generate AI itinerary'}
                    </>
                  ) : local ? (
                    'Create local itinerary'
                  ) : (
                    'Start manually'
                  )}
                  <ArrowRight size={17} />
                </button>
              )}
              <div className="choices center">
                {ai && local && (
                  <button className="link" type="button" onClick={() => run('local')}>
                    Use local guide
                  </button>
                )}
                {(ai || local) && (
                  <button className="link" type="button" onClick={() => run('manual')}>
                    Start manually
                  </button>
                )}
              </div>
            </form>
          )}
        </Dialog>
      )}
    </main>
  )
}
