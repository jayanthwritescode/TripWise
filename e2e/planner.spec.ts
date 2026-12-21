import { test, expect, type Page } from '@playwright/test'
import { sample } from '../src/local'

const api = 'https://test.invalid/api/itinerary'
async function plan(p: Page, d = 'Jaipur') {
  await p.goto('/')
  await p.getByPlaceholder('Where to?').fill(d)
  await p.getByRole('button', { name: 'Plan my trip' }).click()
  await p.getByRole('button', { name: 'Culture', exact: true }).click()
}
test('edit, save, reopen offline, reorder, add booking and export', async ({ page, context }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Explore Jaipur sample trip' }).click()
  await page.getByRole('button', { name: 'Edit', exact: true }).first().click()
  await page.getByLabel('Activity name').fill('Sunrise walk')
  await page.getByText('Apply changes').click()
  await page.getByText('Save trip', { exact: true }).click()
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await context.setOffline(true)
  await page.reload()
  await page.locator('.navlinks .outline').click()
  await page.locator('.archive strong').click()
  await expect(page.locator('.stop h3').first()).toHaveText('Sunrise walk')
  await page.getByLabel('Move down Sunrise walk').click()
  await expect(page.locator('.stop h3').nth(1)).toHaveText('Sunrise walk')
  await page.getByText('Add a booking').click()
  await page.getByLabel('Booking name').fill('Flight to Mumbai')
  await page.getByText('Add booking', { exact: true }).click()
  await expect(page.locator('.stop h3').first()).toHaveText('Flight to Mumbai')
  await expect(page.locator('.stop').first().locator('.when strong')).toHaveText('09:00')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Calendar', exact: true }).click()
  expect((await download).suggestedFilename()).toBe('TripWise.ics')
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.print section')).toHaveCount(3)
  expect((await page.pdf()).length).toBeGreaterThan(5000)
})
test('quota fallback does not send more requests', async ({ page }) => {
  let sent = 0
  await page.route(api, (route) => {
    sent++
    return route.fulfill({ status: 429, json: { code: 'quota' } })
  })
  await plan(page)
  await page.getByText('Generate AI itinerary').click()
  await expect(page.getByRole('alert')).toContainText('limited')
  await page.getByText('Use local guide').click()
  await expect(page.locator('.source')).toHaveText('Local itinerary')
  expect(sent).toBe(1)
})
test('repair is a separate action, strictly one click per request', async ({ page }) => {
  const headers: string[] = []
  await page.route(api, (route) => {
    headers.push(route.request().headers()['x-repair'] || 'first')
    return route.fulfill(
      headers.length === 1
        ? { status: 502, json: { code: 'malformed' } }
        : { json: { source: 'fixture', plan: sample('Jaipur') } },
    )
  })
  await plan(page)
  await page.getByText('Generate AI itinerary').click()
  await expect(page.getByRole('alert')).toContainText('incomplete')
  expect(headers).toEqual(['first'])
  await page.getByText('Repair once', { exact: false }).click()
  await expect(page.locator('.source')).toHaveText('Demo fixture')
  expect(headers).toEqual(['first', '1'])
})
test('cancel and start manually outside catalogue', async ({ page }) => {
  let finish!: () => void
  const wait = new Promise<void>((r) => {
    finish = r
  })
  await page.route(api, async (route) => {
    await wait
    await route.fulfill({ json: { source: 'fixture', plan: { ...sample('Goa'), destination: 'Salzburg' } } })
  })
  await plan(page, 'Salzburg')
  const sent = page.waitForRequest(api)
  await page.getByText('Generate AI itinerary').click()
  await sent
  await page.getByText('Cancel request').click()
  await page.getByText('Start manually').click()
  finish()
  await page.getByRole('button', { name: 'Add activity' }).click()
  await page.getByLabel('Activity name').fill('City walk')
  await page.getByRole('dialog').getByText('Add activity').click()
  await expect(page.locator('.stop h3')).toHaveText('City walk')
  await expect(page.locator('.source')).toHaveText('Manual itinerary')
})
test('mobile layout, map failure and booking links', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.route('https://tile.openstreetmap.org/**', (route) => route.abort())
  await page.goto('/')
  await page.getByRole('button', { name: 'Explore Kyoto sample trip' }).click()
  await page.getByText('Load OpenStreetMap').click()
  await expect(page.getByText(/Map unavailable/)).toBeVisible()
  await page.getByText('Flights & stays').click()
  await page.getByPlaceholder('City or airport').fill('Mumbai')
  await expect(page.locator('.tw-links a')).toHaveCount(5)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})

test('choose dates, travellers and interests, then personalise a local route without inference', async ({
  page,
}) => {
  let requests = 0
  await page.route(api, (route) => {
    requests++
    return route.abort()
  })
  await page.goto('/')
  await page.getByPlaceholder('Where to?').fill('Goa')
  await page.getByRole('button', { name: /Dates/ }).click()
  await page.getByLabel('Start date').fill('2031-02-12')
  await page.getByLabel('End date').fill('2031-02-13')
  await page.getByText('Done').click()
  await page.getByRole('button', { name: /Travellers/ }).click()
  await page.getByLabel('More travellers').click()
  await page.getByText('Done').click()
  await page.getByText('Plan my trip').click()
  await page.getByRole('button', { name: 'Nature' }).click()
  await page.getByLabel('Preferences').fill('Early lunch')
  await page.getByText('Use local guide').click()
  await expect(page.locator('.days button')).toHaveCount(2)
  await expect(page.locator('.trip-heading')).toContainText('2 travellers')
  await expect(page.locator('.trip-heading')).toContainText('Early lunch')
  await page.getByText('Edit trip details').click()
  await page.getByLabel('Trip title').fill('Our Goa weekend')
  await page.getByText('Apply changes').click()
  await expect(page.locator('.editor h1')).toHaveText('Our Goa weekend')
  await page.locator('.stop').first().dragTo(page.locator('.days button').last())
  await expect(page.locator('.days button').last()).toHaveAttribute('aria-pressed', 'true')
  expect(requests).toBe(0)
})

test('one matching route per day and repeat locations flagged for review', async ({ page }) => {
  const result = sample('Jaipur')
  const repeated = result.days[0].activities[0].location
  result.days[2].activities[2].location = repeated.toUpperCase()
  await page.route(api, (route) => route.fulfill({ json: { source: 'ai', plan: result } }))
  await plan(page)
  await page.getByText('Generate AI itinerary').click()
  await page.getByText('Flights & stays').click()
  await page.getByPlaceholder('City or airport').fill('Mumbai')
  for (const day of [2, 3, 1]) {
    await page.getByRole('button', { name: new RegExp('^Day ' + day + ' ') }).click()
    await expect(page.getByRole('heading', { name: /Day \d+ route/ })).toHaveText(['Day ' + day + ' route'])
    await expect(page.getByPlaceholder('City or airport')).toHaveValue('Mumbai')
  }
  await expect(page.getByText(/Also on day 3/)).toBeVisible()
  await page.locator('.stop').first().getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByLabel('Location', { exact: true }).fill('Different venue')
  await page.getByText('Apply changes').click()
  await expect(page.getByText(/Also on day 3/)).toHaveCount(0)
})
