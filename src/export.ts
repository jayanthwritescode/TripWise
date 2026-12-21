import { addDays, schedule, time, type Trip } from './trip'
function escapeText(s: string) {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/\r\n?|\n/g, '\\n')
    .replace(/[,;]/g, '\\$&')
}
// RFC 5545 content lines are folded on UTF-8 octet boundaries.
function fold(line: string) {
  const encoder = new TextEncoder()
  let count = 0,
    result = ''
  for (const ch of line) {
    const size = encoder.encode(ch).length
    if (count + size > 75) {
      result += '\r\n '
      count = 1
    }
    result += ch
    count += size
  }
  return result
}
export function calendar(trip: Trip, now = new Date()) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TripWise//Planner//EN', 'CALSCALE:GREGORIAN']
  let skipped = 0,
    count = 0
  trip.days.forEach((day, i) => {
    const local = (m: number) =>
      addDays(trip.request.start, i + Math.floor(m / 1440)).replaceAll('-', '') +
      'T' +
      time(m % 1440).replace(':', '') +
      '00'
    for (const { stop: a, start } of schedule(day.activities, trip.request.pace)) {
      if (!Number.isFinite(start)) {
        skipped++
        continue
      }
      count++
      lines.push(
        'BEGIN:VEVENT',
        'UID:' + a.id + '@tripwise-travel-ai.web.app',
        'DTSTAMP:' + now.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z',
        'DTSTART:' + local(start),
        'DTEND:' + local(start + a.minutes),
        'SUMMARY:' + escapeText(a.name),
        'LOCATION:' + escapeText(a.location + ', ' + a.locality),
        'DESCRIPTION:' + escapeText(a.description),
        'END:VEVENT',
      )
    }
  })
  return { count, skipped, data: [...lines, 'END:VCALENDAR', ''].map(fold).join('\r\n') }
}
export function downloadCalendar(trip: Trip) {
  const { count, skipped, data } = calendar(trip)
  if (!count) return 'Add a scheduled activity to export your calendar.'
  const url = URL.createObjectURL(new Blob([data], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.download = 'TripWise.ics'
  link.href = url
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'Calendar uses local wall times. ' + (skipped ? skipped + ' unscheduled stops omitted.' : '')
}
