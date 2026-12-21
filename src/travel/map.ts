import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { Pin, Point } from './links'

export function showMap(node: HTMLElement, pins: Pin[], center: Point, onTileError: () => void) {
  const map = L.map(node, { scrollWheelZoom: false, maxZoom: 19 })
  map.attributionControl.setPrefix(false)
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution:
      '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
  })
    .on('tileerror', onTileError)
    .addTo(map)
  if (pins.length) {
    map.fitBounds(
      pins.map((p) => p.point),
      { padding: [28, 36], maxZoom: 15 },
    )
  } else {
    map.setView(center, 12)
  }

  for (const { point, label, index } of pins) {
    const popup = document.createElement('span')
    // Leaflet parses string popups as HTML. Treat every location as untrusted.
    popup.textContent = label
    const icon = L.divIcon({ className: 'tw-map-pin', html: String(index), iconSize: [30, 30] })
    L.marker(point, { title: index + '. ' + label, icon })
      .addTo(map)
      .bindPopup(popup, { maxWidth: 170 })
  }

  const observer = new ResizeObserver(() => map.invalidateSize())
  observer.observe(node)
  return () => {
    observer.disconnect()
    map.remove()
  }
}
