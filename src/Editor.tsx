import { lazy, Suspense, useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Bookmark,
  CalendarPlus,
  Check,
  Clock3,
  GripVertical,
  LockKeyhole,
  MapPin,
  Pencil,
  Plus,
  Printer,
  Trash2,
  Undo2,
} from 'lucide-react'
import { ActivitySchema, interests, type TripRequest } from '../shared/contract'
import {
  schedule,
  totals,
  time,
  parseTime,
  displayDate,
  addDays,
  money,
  moveStop,
  sourceLabel,
  uuid,
  type Trip,
  type Stop,
} from './trip'
import { resolvePlace } from './local'
import { downloadCalendar } from './export'
import { Dialog } from './Dialog'
import './editor.css'

const Explore = lazy(() =>
  import('./travel/Explore').catch(() => ({
    default: () => <p>Travel tools couldn’t load. Reconnect and reload to try again.</p>,
  })),
)

type Edit = { stop?: Stop; booking?: boolean }
type Props = {
  trip: Trip
  saved: boolean
  onChange: (next: Trip) => void
  onSave: () => void
  onBack: () => void
}
function StopForm({
  edit,
  trip,
  index,
  close,
  apply,
}: {
  edit: Edit
  trip: Trip
  index: number
  close: () => void
  apply: (a: Stop, to: number) => void
}) {
  const { stop: a, booking } = edit
  const [fixed, lock] = useState(a?.fixed !== undefined || !!booking)
  const [error, fail] = useState('')
  return (
    <Dialog close={close} title={a ? 'Edit stop' : booking ? 'Add a booking' : 'Add an activity'}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const get = (name: string) => String(data.get(name) || '').trim()
          const result = ActivitySchema.safeParse({
            name: get('name'),
            location: get('location') || (booking ? trip.request.destination : get('name')),
            locality: get('locality') || trip.request.destination.slice(0, 70),
            description: get('notes').replace(/\s+/g, ' ') || '—',
            minutes: Number(get('minutes')),
            window: get('window'),
            category: get('category'),
            cost: [Number(get('min')), Number(get('max') || get('min'))],
            indoor: get('setting') === 'indoor',
            alternative: get('alternative') || undefined,
          })
          if (!result.success) {
            fail('Check the cost range and leave out web links or angle brackets.')
            return
          }
          apply(
            {
              ...result.data,
              id: a?.id || uuid(),
              fixed: fixed ? parseTime(get('time')) : undefined,
              booking: !!booking && fixed,
            },
            Number(get('day')),
          )
        }}
      >
        {booking && <small>Keep references private. Locations are shared when you open directions.</small>}
        <label>
          {booking ? 'Booking name' : 'Activity name'}
          <input
            name="name"
            required
            maxLength={90}
            defaultValue={a?.name}
            placeholder={booking ? 'Flight or hotel check-in' : 'What would you like to do?'}
          />
        </label>
        <div className="fields">
          <label>
            Location
            <input name="location" maxLength={90} defaultValue={a?.location} />
          </label>
          <label>
            Locality
            <input
              name="locality"
              maxLength={70}
              defaultValue={a?.locality}
              placeholder={trip.request.destination}
            />
          </label>
        </div>
        <div className="fields">
          <label>
            Day
            <select name="day" defaultValue={index}>
              {trip.days.map((_, i) => (
                <option value={i} key={i}>
                  Day {i + 1} · {displayDate(addDays(trip.request.start, i))}
                </option>
              ))}
            </select>
          </label>
          <label>
            Duration (minutes)
            <input type="number" name="minutes" required min="10" max="480" defaultValue={a?.minutes || 60} />
          </label>
        </div>
        <div className="fields">
          <label className="check">
            <input type="checkbox" checked={fixed} onChange={(e) => lock(e.target.checked)} />
            Fixed time
          </label>
          <label hidden={fixed}>
            Preferred time
            <select name="window" defaultValue={a?.window}>
              <option value="morning">Morning</option>
              <option value="afternoon">Afternoon</option>
              <option value="evening">Evening</option>
            </select>
          </label>
          {fixed && (
            <label>
              Start time
              <input type="time" name="time" required defaultValue={time(a?.fixed ?? 540)} />
            </label>
          )}
        </div>
        <div className="fields">
          <label>
            Min ₹ / person
            <input type="number" min="0" max="1000000" name="min" defaultValue={a?.cost[0] ?? 0} />
          </label>
          <label>
            Max ₹ / person
            <input type="number" min="0" max="1000000" name="max" defaultValue={a?.cost[1]} />
          </label>
        </div>
        <div className="fields">
          <label>
            Category
            <select name="category" defaultValue={a?.category}>
              {interests.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Setting
            <select name="setting" defaultValue={a?.indoor ? 'indoor' : 'outdoor'}>
              <option value="outdoor">Outdoors</option>
              <option value="indoor">Indoors</option>
            </select>
          </label>
        </div>
        <label>
          Notes
          <textarea name="notes" rows={2} maxLength={240} defaultValue={a?.description} />
        </label>
        <label>
          Alternative
          <input name="alternative" maxLength={100} defaultValue={a?.alternative} />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary">{a ? 'Apply changes' : booking ? 'Add booking' : 'Add activity'}</button>
      </form>
    </Dialog>
  )
}
function PrintTrip({ trip }: { trip: Trip }) {
  return (
    <article className="print">
      <h1>TripWise · {trip.title}</h1>
      <p>
        {trip.request.start} – {trip.request.end} · {sourceLabel[trip.source]} · Estimated activities{' '}
        {totals(trip.days, trip.request.travelers).map(money).join(' – ')}
      </p>
      <p>{trip.summary}</p>
      {trip.days.map((d, i) => (
        <section key={i}>
          <h2>
            {displayDate(addDays(trip.request.start, i), true)} · {d.theme}
          </h2>
          {schedule(d.activities, trip.request.pace).map(({ stop: a, start, conflict }) => (
            <div key={a.id}>
              <strong>
                {Number.isFinite(start) ? time(start) : 'Unscheduled'}{' '}
                {a.fixed !== undefined ? '· Fixed' : ''} · {a.name} ({a.minutes} min)
              </strong>
              <p>
                {a.location}, {a.locality} · {a.cost.map(money).join(' – ')} per person
              </p>
              <p>
                {a.description} {a.alternative ? 'Alternative: ' + a.alternative : ''} {conflict}
              </p>
            </div>
          ))}
        </section>
      ))}
    </article>
  )
}
export default function Editor({ trip: t, saved, onChange, onSave, onBack }: Props) {
  const [index, select] = useState(0)
  const [edit, setEdit] = useState<Edit>()
  const [details, showDetails] = useState(false)
  const [previous, remember] = useState<Trip>()
  const [message, notify] = useState('')
  const { request: r, days } = t
  const day = days[index]
  const otherVisits = new Map<string, number>()
  if (t.source === 'ai') {
    days.forEach((d, i) => {
      if (i !== index)
        for (const stop of d.activities) otherVisits.set(stop.location.trim().toLowerCase(), i + 1)
    })
  }
  const slots = schedule(day.activities, r.pace)
  const flexible = day.activities.filter((a) => a.fixed === undefined)
  const range = totals(days, r.travelers)
  const budget = r.budget * days.length * r.travelers
  function change(next: Trip) {
    remember(t)
    onChange(next)
    notify('')
  }
  function updateRequest(patch: Partial<TripRequest>) {
    change({ ...t, request: { ...r, ...patch } })
  }
  function apply(stop: Stop, to: number) {
    const updated = days.map((d, i) => {
      const items = d.activities.filter((a) => a.id !== stop.id)
      if (i === to) {
        const pos = d.activities.findIndex((a) => a.id === stop.id)
        items.splice(pos < 0 ? items.length : pos, 0, stop)
      }
      return { ...d, activities: items }
    })
    change({ ...t, days: updated })
    select(to)
    setEdit(undefined)
  }
  function drop(id: string, to: number, before?: string) {
    const result = moveStop(t, index, id, to, before)
    if (result !== t) {
      change(result)
      select(to)
    }
  }
  useEffect(() => {
    performance.mark('tripwise:usable')
  }, [])
  return (
    <>
      <main className="wrap editor">
        <div className="bar">
          <button className="link" onClick={onBack}>
            <ArrowLeft size={17} />
            Back
          </button>
          <div className="tools">
            {previous && (
              <button
                className="link"
                onClick={() => {
                  onChange(previous)
                  remember(undefined)
                  notify('')
                }}
              >
                <Undo2 size={16} />
                Undo
              </button>
            )}
            <button
              className="outline"
              onClick={() => {
                notify('Choose Save as PDF in the print dialog.')
                window.print()
              }}
            >
              <Printer size={16} />
              PDF
            </button>
            <button className="outline" onClick={() => notify(downloadCalendar(t))}>
              <CalendarPlus size={16} />
              Calendar
            </button>
            <button className="primary" disabled={saved} onClick={onSave}>
              {saved ? (
                <>
                  <Check size={17} />
                  Saved
                </>
              ) : (
                <>
                  <Bookmark size={16} />
                  Save trip
                </>
              )}
            </button>
          </div>
        </div>
        {message && <p role="status">{message}</p>}
        <div className="trip-heading">
          <span className="source">{sourceLabel[t.source]}</span>{' '}
          <span>
            {r.destination} · {displayDate(r.start)} – {displayDate(r.end)} {r.end.slice(0, 4)} ·{' '}
            {r.travelers} {r.travelers === 1 ? 'traveller' : 'travellers'}
          </span>
          <h1>{t.title}</h1>
          <p>{t.summary}</p>
          <button className="link" onClick={() => showDetails(true)}>
            <Pencil size={14} />
            Edit trip details
          </button>
          {r.preferences && (
            <p>
              <b>My notes</b> · {r.preferences}
            </p>
          )}
          {t.source === 'ai' && (
            <p>
              AI suggestions can be inaccurate. Verify places, hours, costs and availability before
              travelling.
            </p>
          )}
          {t.source === 'archive' && (
            <p>
              Imported from your original archive. Review approximate times, categories and missing costs.
            </p>
          )}
        </div>
        <div className="days" role="group" aria-label="Trip days">
          {days.map((_, i) => (
            <button
              key={i}
              aria-pressed={index === i}
              onClick={() => select(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                drop(e.dataTransfer.getData('text/plain'), i)
              }}
            >
              Day {i + 1}
              <small>{displayDate(addDays(r.start, i), true)}</small>
            </button>
          ))}
        </div>
        <div className="workspace">
          <div className="timeline">
            <div className="bar">
              <h2>{day.theme}</h2>
              <button className="link" onClick={() => setEdit({})}>
                <Plus size={16} />
                Add activity
              </button>
            </div>
            <p className="help">
              Drag stops onto another day or use Edit. Times include{' '}
              {{ relaxed: 45, balanced: 30, packed: 15 }[r.pace]} min between flexible stops for travel and
              breaks.
            </p>
            {!slots.length && (
              <div className="empty">
                <CalendarPlus />
                <h3>This day is open.</h3>
                <p>Add a stop or move one from another day.</p>
              </div>
            )}
            {slots.map(({ stop: a, start, conflict }) => {
              const repeat = otherVisits.get(a.location.trim().toLowerCase())
              const unverified = t.source === 'ai' && !a.booking && !resolvePlace(r.destination, a.location)
              const pos = flexible.findIndex((v) => v.id === a.id)
              return (
                <article
                  key={a.id}
                  className="stop"
                  draggable={pos >= 0}
                  onDragStart={(e) => e.dataTransfer.setData('text/plain', a.id)}
                  onDragOver={(e) => {
                    if (pos >= 0) e.preventDefault()
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    if (pos >= 0) drop(e.dataTransfer.getData('text/plain'), index, a.id)
                  }}
                >
                  <div className="when">
                    <strong>{Number.isFinite(start) ? time(start) : 'Later'}</strong>
                    <small>
                      {a.fixed !== undefined ? (
                        <>
                          <LockKeyhole size={12} />
                          {a.booking ? 'Booking' : 'Fixed'}
                        </>
                      ) : (
                        <>
                          <Clock3 size={12} />
                          {a.minutes} min
                        </>
                      )}
                    </small>
                  </div>
                  <div className="content">
                    <small>
                      {a.category} · {a.indoor ? 'Indoor' : 'Outdoor'} · {a.cost.map(money).join('–')} /
                      person
                    </small>
                    <h3>{a.name}</h3>
                    <span>
                      <MapPin size={14} />
                      {[...new Set([a.location, a.locality])].join(', ')}
                    </span>
                    {repeat && (
                      <p className="notice">Also on day {repeat}. Check whether you want to visit twice.</p>
                    )}
                    {unverified && (
                      <small>Place missing from the local guide. Check its location before travelling.</small>
                    )}
                    {a.description !== '—' && <p>{a.description}</p>}
                    {a.alternative && (
                      <p>
                        <b>Alternative</b> · {a.alternative}
                      </p>
                    )}
                    {conflict && <p className="notice">{conflict}</p>}
                    <div className="tools">
                      <button className="link" onClick={() => setEdit({ stop: a, booking: a.booking })}>
                        <Pencil size={14} />
                        Edit
                      </button>
                      <button
                        className="icon"
                        aria-label={'Remove ' + a.name}
                        onClick={() =>
                          change({
                            ...t,
                            days: days.map((d, i) =>
                              i === index
                                ? { ...d, activities: d.activities.filter((v) => v.id !== a.id) }
                                : d,
                            ),
                          })
                        }
                      >
                        <Trash2 size={15} />
                      </button>
                      {pos >= 0 && (
                        <>
                          <button
                            className="icon"
                            disabled={!pos}
                            aria-label={'Move up ' + a.name}
                            onClick={() => drop(a.id, index, flexible[pos - 1].id)}
                          >
                            <ArrowUp size={16} />
                          </button>
                          <button
                            className="icon"
                            disabled={pos === flexible.length - 1}
                            aria-label={'Move down ' + a.name}
                            onClick={() => drop(a.id, index, flexible[pos + 2]?.id)}
                          >
                            <ArrowDown size={16} />
                          </button>
                          <GripVertical className="grip" size={17} />
                        </>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
          <div className="side">
            <section className="cost">
              <h3>Activity budget</h3>
              <strong>{range.map(money).join(' – ')}</strong>
              <p>Estimated for the whole trip, all travellers. Includes only listed costs.</p>
              {budget > 0 && (
                <p className={range[1] > budget ? 'notice' : ''}>
                  {range[0] > budget ? 'Over target' : range[1] > budget ? 'May exceed' : 'Within'}{' '}
                  {money(budget)} target
                </p>
              )}
              <div className="fields">
                <label>
                  ₹ / person / day
                  <input
                    type="number"
                    min="0"
                    max="1000000"
                    placeholder="No target"
                    value={r.budget || ''}
                    onChange={(e) => {
                      if (e.target.validity.valid) updateRequest({ budget: Number(e.target.value) })
                    }}
                  />
                </label>
                <label>
                  Pace
                  <select
                    value={r.pace}
                    onChange={(e) => updateRequest({ pace: e.target.value as TripRequest['pace'] })}
                  >
                    <option value="relaxed">Relaxed</option>
                    <option value="balanced">Balanced</option>
                    <option value="packed">Packed</option>
                  </select>
                </label>
              </div>
            </section>
            <Suspense fallback={<small>Opening travel tools…</small>}>
              <Explore
                request={r}
                activities={slots.map((s) => s.stop)}
                dayIndex={index}
                onBook={() => setEdit({ booking: true })}
              />
            </Suspense>
          </div>
        </div>
      </main>
      {details && (
        <Dialog title="Edit trip details" close={() => showDetails(false)}>
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault()
              const data = new FormData(e.currentTarget)
              const start = String(data.get('start'))
              const title = String(data.get('title')).trim() || t.title
              const theme = String(data.get('theme')).trim() || day.theme
              change({
                ...t,
                title,
                summary: String(data.get('summary')).trim(),
                request: {
                  ...r,
                  start,
                  end: addDays(start, days.length - 1),
                  travelers: Number(data.get('people')),
                },
                days: days.map((d, i) => (i === index ? { ...d, theme } : d)),
              })
              showDetails(false)
            }}
          >
            <label>
              Trip title
              <input name="title" defaultValue={t.title} maxLength={120} required />
            </label>
            <label>
              Summary
              <textarea name="summary" defaultValue={t.summary} maxLength={1000} rows={3} />
            </label>
            <label>
              Day {index + 1} theme
              <input name="theme" defaultValue={day.theme} maxLength={100} required />
            </label>
            <div className="fields">
              <label>
                Start date
                <input
                  type="date"
                  name="start"
                  defaultValue={r.start}
                  min="0001-01-01"
                  max="9999-12-17"
                  required
                />
              </label>
              <label>
                Travellers
                <input type="number" name="people" defaultValue={r.travelers} min="1" max="20" required />
              </label>
            </div>
            <small>
              Changing dates shifts all {days.length} days, including fixed stops. Update real bookings
              separately.
            </small>
            <button className="primary">Apply changes</button>
          </form>
        </Dialog>
      )}
      {edit && <StopForm edit={edit} trip={t} index={index} close={() => setEdit(undefined)} apply={apply} />}
      <PrintTrip trip={t} />
    </>
  )
}
