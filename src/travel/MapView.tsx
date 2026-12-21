import { memo, useEffect, useRef, useState } from 'react'
import type { Pin, Point } from './links'

type View = { pins: Pin[]; center: Point }

// The editor recalculates slots on every change. Preserve the viewport while editing unrelated fields.
function sameView(a: View, b: View) {
  const samePoint = (p: Point, q: Point) => p[0] === q[0] && p[1] === q[1]
  return (
    samePoint(a.center, b.center) &&
    a.pins.length === b.pins.length &&
    a.pins.every(
      ({ label, index, point }, i) =>
        label === b.pins[i].label && index === b.pins[i].index && samePoint(point, b.pins[i].point),
    )
  )
}

export const MapView = memo(function MapView({ pins, center }: View) {
  const node = useRef<HTMLDivElement>(null)
  const [message, setMessage] = useState('Loading the map…')
  useEffect(() => {
    let disposed = false
    let remove: (() => void) | undefined
    const fail = () => {
      if (!disposed) setMessage('Map unavailable. Use the location links below when online.')
    }
    import('./map')
      .then(({ showMap }) => {
        if (!disposed && node.current) {
          remove = showMap(node.current, pins, center, fail)
          setMessage('')
        }
      })
      .catch(fail)
    return () => {
      disposed = true
      remove?.()
    }
  }, [pins, center])
  return (
    <>
      <div className="tw-map" ref={node} aria-label="Interactive map" />
      {message && <p role="status">{message}</p>}
      <a
        className="tw-fix"
        href="https://www.openstreetmap.org/fixthemap"
        target="_blank"
        rel="noopener noreferrer"
      >
        Report a map issue
      </a>
    </>
  )
}, sameView)
