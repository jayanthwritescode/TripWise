import { test, expect } from '@playwright/test'
import { readdirSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { sample } from '../src/local'
import { defaults, makeTrip, schedule } from '../src/trip'

test('benchmark only with an intercepted three-day fixture', async ({ browser }) => {
  test.setTimeout(60000)
  const plan = sample('Jaipur')
  const trip = makeTrip(defaults('Jaipur'), 'fixture', plan)
  const start = performance.now()
  for (let i = 0; i < 10000; i++) for (const day of trip.days) schedule(day.activities, 'balanced')
  const scheduleUs = (performance.now() - start) / 10
  const js = readdirSync('.qa/assets')
    .filter((f) => f.endsWith('.js'))
    .map((f) => {
      const data = readFileSync('.qa/assets/' + f)
      return { chunk: f.split('-')[0], bytes: data.length, gzip: gzipSync(data).length }
    })
  const timings: Record<string, number[]> = {
    load: [],
    firstPaint: [],
    sample: [],
    validated: [],
    usable: [],
  }
  for (let i = 0; i < 5; i++) {
    for (const mode of ['sample', 'fixture']) {
      const page = await browser.newPage({ serviceWorkers: 'block' })
      await page.route('https://test.invalid/api/itinerary', (route) =>
        route.fulfill({ json: { plan, source: 'fixture' } }),
      )
      await page.goto('http://127.0.0.1:4261')
      await page.evaluate(() => document.fonts.ready)
      if (mode === 'sample') {
        await page.locator('.card').first().click()
      } else {
        await page.getByPlaceholder('Where to?').fill('Jaipur')
        await page.getByText('Plan my trip').click()
        await page.getByText('Generate AI itinerary').click()
      }
      await expect(page.locator('.stop')).toHaveCount(3)
      await page.waitForFunction(() => performance.getEntriesByName('tripwise:usable').length > 0)
      const stats = await page.evaluate(() => {
        const mark = (s: string) => performance.getEntriesByName(s)[0]?.startTime
        const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
        return {
          load: nav.loadEventEnd,
          firstPaint: mark('first-contentful-paint'),
          sample: mark('tripwise:usable') - mark('tripwise:sample'),
          validated: mark('tripwise:validated') - mark('tripwise:request'),
          usable: mark('tripwise:usable') - mark('tripwise:request'),
        }
      })
      for (const [key, value] of Object.entries(stats)) if (Number.isFinite(value)) timings[key].push(value)
      await page.close()
    }
  }
  const medianMs = Object.fromEntries(
    Object.entries(timings).map(([key, t]) => {
      t.sort((a, b) => a - b)
      return [key, (t[Math.floor((t.length - 1) / 2)] + t[Math.floor(t.length / 2)]) / 2]
    }),
  )
  console.log(
    JSON.stringify(
      { mode: 'local HTTP interception, no inference', browser: browser.version(), js, scheduleUs, medianMs },
      null,
      2,
    ),
  )
})
