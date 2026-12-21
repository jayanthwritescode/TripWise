import { Component, useEffect, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Bookmark, Plane, Trash2, ArrowLeft, Plus } from 'lucide-react'
import { Home } from './Home'
import { displayDate, readTrips, storageKey, type Trip } from './trip'
import Editor from './Editor'
import './style.css'

class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <main className="wrap section">
        <h1>We couldn’t open this view.</h1>
        <p>Reconnect and reload to get the latest version. Saved trips stay on your device.</p>
        <button className="primary" onClick={() => location.reload()}>
          Reload
        </button>
      </main>
    ) : (
      this.props.children
    )
  }
}
function read() {
  try {
    return readTrips(localStorage)
  } catch {
    return { trips: [], skipped: 1 }
  }
}
function App() {
  const [{ trips: initial, skipped }] = useState(read)
  const [trips, setTrips] = useState(initial)
  const [view, setView] = useState<'home' | 'archive' | 'trip'>('home')
  const [trip, setTrip] = useState<Trip>()
  const [online, setOnline] = useState(navigator.onLine)
  const [problem, setProblem] = useState('')
  const saved = trips.find((t) => t.id === trip?.id)
  const dirty = view === 'trip' && trip !== saved
  useEffect(() => {
    function update() {
      setOnline(navigator.onLine)
    }
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = true
    }
    if (dirty) window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  function persist(list: Trip[]) {
    try {
      if (skipped) {
        const raw = localStorage.getItem(storageKey)
        if (raw && !localStorage.getItem(storageKey + '.backup'))
          localStorage.setItem(storageKey + '.backup', raw)
      }
      localStorage.setItem(storageKey, JSON.stringify(list))
      setTrips(list)
      setProblem('')
    } catch {
      setProblem(
        skipped
          ? 'Couldn’t back up unreadable records and save this trip. Export your changes or free space.'
          : 'Couldn’t save. Allow browser storage or free some space, then try again.',
      )
    }
  }
  function go(page: 'home' | 'archive' | 'trip', next?: Trip, anchor?: string) {
    if (dirty && !confirm('Leave without saving this trip?')) return
    setView(page)
    setTrip(next)
    setProblem('')
    requestAnimationFrame(() => {
      if (anchor) document.getElementById(anchor)?.scrollIntoView()
      else window.scrollTo(0, 0)
    })
  }
  const open = (t: Trip) => go('trip', t)
  return (
    <>
      <header className={view === 'home' ? 'landing' : ''}>
        <nav className="wrap">
          <button className="brand" onClick={() => go('home')}>
            <span>
              <Plane size={23} strokeWidth={2.2} />
            </span>
            TripWise
          </button>
          <div className="navlinks">
            {view === 'home' ? (
              <button className="sample-link" onClick={() => go('home', undefined, 'samples')}>
                Sample trips
              </button>
            ) : (
              <button onClick={() => go('home')}>
                <Plus size={17} />
                New trip
              </button>
            )}
            <button className="outline" onClick={() => go('archive')}>
              <Bookmark size={17} />
              Saved trips{trips.length > 0 && <b>{trips.length}</b>}
            </button>
          </div>
        </nav>
      </header>
      {!online && (
        <div className="notice" role="status">
          Offline · Saved trips, samples and local planning are available.
        </div>
      )}
      {problem && (
        <div className="notice" role="alert">
          {problem}
        </div>
      )}
      {view === 'home' && <Home online={online} open={open} />}
      {view === 'archive' && (
        <main className="wrap section">
          <button className="link" onClick={() => go('home')}>
            <ArrowLeft size={17} />
            Back to planner
          </button>
          <h1>Saved trips</h1>
          <p>Stored only in this browser. Clearing site data will remove your trips.</p>
          {skipped > 0 && (
            <p role="alert">Some records couldn’t be read. The original archive is unchanged.</p>
          )}
          {!trips.length && (
            <div className="empty">
              <Bookmark />
              <h2>Your travel plans will appear here.</h2>
              <button className="primary" onClick={() => go('home')}>
                Plan a trip
              </button>
            </div>
          )}
          {trips.map((t) => (
            <div className="archive" key={t.id}>
              <button onClick={() => open(t)}>
                <strong>{t.title}</strong>
                <span>
                  {t.request.destination} · {displayDate(t.request.start)} – {displayDate(t.request.end)}{' '}
                  {t.request.end.slice(0, 4)}
                </span>
              </button>
              <button
                className="icon"
                aria-label={'Delete ' + t.title}
                onClick={() => {
                  if (confirm('Delete this saved trip?')) persist(trips.filter((s) => s.id !== t.id))
                }}
              >
                <Trash2 size={19} />
              </button>
            </div>
          ))}
        </main>
      )}
      {view === 'trip' && trip && (
        <Editor
          key={trip.id}
          trip={trip}
          saved={!dirty}
          onChange={setTrip}
          onSave={() => persist([trip, ...trips.filter((t) => t.id !== trip.id)])}
          onBack={() => go(saved ? 'archive' : 'home')}
        />
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(
  <Boundary>
    <App />
  </Boundary>,
)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
