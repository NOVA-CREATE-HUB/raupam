import type { Page } from '@playwright/test'
import { visit } from '../support/pages'
import { expect, test } from '../support/test'

/** Everything here is refused on purpose. */
test.use({ refusals: [/ (404|429|500|503)$/] })

/** Refuses matching requests until `mend` is called, and counts them. */
async function broken(page: Page, address: RegExp, body: object | string = { error: 'Something went wrong. Please try again.' }) {
  const state = { mended: false, asked: 0 }
  await page.route((url) => address.test(url.pathname + url.search), (route) => {
    if (state.mended) return route.continue()
    state.asked++
    return route.fulfill({ status: 503, ...(typeof body === 'string' ? { contentType: 'text/html', body } : { json: body }) })
  })
  return state
}

test('a site that does not answer says so, and opens at “Try again”', async ({ page }) => {
  const settings = await broken(page, /site-settings/)
  await page.goto('/programmes')
  await expect(page.getByRole('heading', { level: 1, name: 'The site is not answering.' })).toBeVisible()
  settings.mended = true
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Programmes' })).toBeVisible()
})

test('a sleeping host that answers with a page of its own is not shown as an empty site', async ({ page }) => {
  await page.route('**/api/site-settings', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Waking up</h1>' }))
  await page.goto('/')
  await expect(page.getByText('The server gave an answer we could not read. Please try again in a minute.')).toBeVisible()
  await page.unroute('**/api/site-settings')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('main').getByRole('slider').first()).toBeAttached()
})

/** Page, what fails on it, and something that is there once it works. */
const PARTS = [
  ['/', 'type=engine', 'Three production engines'],
  ['/', 'type=pillar', '12 foundational pillars'],
  ['/', 'type=story', 'Latest publications'],
  ['/work', 'type=pillar', 'Food & Land Systems'],
  ['/work?tab=economy', 'type=(engine|economic_layer|decade)', 'First decade'],
  ['/work?tab=training', 'type=module', 'Module 1'],
  ['/work?tab=rituals', 'type=ritual', 'Oath'],
  ['/work/pillars/food-land-systems', 'content/food-land-systems', 'Core structures'],
  ['/work/pillars/food-land-systems', 'type=initiative', 'Campus Food Security Brigades'],
  ['/work/pillars/food-land-systems', 'type=story', 'No publications under this pillar yet.'],
  ['/programmes', 'type=initiative', 'Campus Food Security Brigades'],
  ['/programmes', 'type=pillar', 'Food & Land Systems'],
  ['/programmes/leadership-academy', 'content/leadership-academy', 'Leadership Academy'],
  ['/publications', 'type=story', 'Reading the emblem'],
  ['/publications/reading-the-emblem', 'content/reading-the-emblem', 'The faces'],
  ['/library', 'type=canon', 'PDF to come'],
  ['/library?tab=mural', 'type=gallery', 'One grip'],
  ['/join', 'type=chapter', 'Chapters will be listed here as they register.'],
  ['/constitution', 'content/constitution', 'Full Constitution: to be published.'],
] as const

for (const [path, fails, then] of PARTS) {
  test(`${path} without ${fails} says what is wrong, and mends at a press`, async ({ page }) => {
    const part = await broken(page, new RegExp(fails))
    await page.goto(path)
    const main = page.getByRole('main')
    const alert = main.getByRole('alert')
    await expect(alert).toHaveCount(1)
    await expect(alert).toContainText('Something went wrong. Please try again.')
    await expect(main.getByText(then)).toHaveCount(0)
    part.mended = true
    await alert.getByRole('button', { name: 'Try again' }).click()
    await expect(main.getByText(then).filter({ visible: true }).first()).toBeVisible()
    await expect(alert).toHaveCount(0)
  })
}

test('a shared work of the Library opens even when the wall does not load', async ({ page }) => {
  await broken(page, /type=gallery/)
  await page.goto('/library/one-grip')
  await expect(page.getByRole('dialog', { name: 'One grip' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL('/library?tab=mural')
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible()
})

test('a slow answer holds the shape of the page and never shows an empty list', async ({ page }) => {
  let answer = () => {}
  const waiting = new Promise<void>((resolve) => (answer = resolve))
  await page.route('**/api/content**', async (route) => {
    await waiting
    await route.continue()
  })
  await page.goto('/programmes')
  await expect(page.getByRole('main').getByRole('status', { name: 'Loading' }).first()).toBeAttached()
  await expect(page.getByText('Programmes will be listed here as they are confirmed.')).toHaveCount(0)
  answer()
  await expect(page.getByRole('heading', { name: 'Leadership Academy' })).toBeVisible()
})

test('a page keeps what it shows when the connection goes, and says why a new one cannot open', async ({ page, context }) => {
  await visit(page, '/programmes')
  await page.route('**/api/content/**', (route) => route.fulfill({ status: 503, json: { error: 'We are restarting. Please try again in a minute.' } }))
  await page.locator('main ol > li a').first().click()
  await expect(page.getByRole('main').getByRole('alert')).toContainText('We are restarting.')
  await page.goBack()
  await expect(page.locator('main ol > li a').first()).toBeVisible()
  expect(context.pages()).toHaveLength(1)
})

test.describe('forms that cannot be sent', () => {
  test('the join form keeps every word, says why, and sends at the next press', async ({ page }) => {
    const door = await broken(page, /\/submissions/, { error: 'Too many messages. Please try again in ten minutes.' })
    await visit(page, '/join?path=policy')
    const form = page.getByRole('main').locator('form')
    await form.getByText('Model law', { exact: true }).click()
    await form.getByLabel('Organisation').fill('Accra Policy Forum')
    await form.getByLabel('Full name', { exact: true }).fill('Ama Mensah')
    await form.getByLabel('Email', { exact: true }).fill('ama.trouble@example.com')
    await form.getByLabel('Country').fill('Ghana')
    await form.getByLabel('Your message').fill('Please send the model law.')
    await form.getByLabel(/^I agree that/).check()
    await form.getByRole('button', { name: 'Send', exact: true }).click()
    const alert = form.getByRole('alert')
    await expect(alert).toContainText('Too many messages. Please try again in ten minutes.')
    await expect(alert).toBeFocused()
    await expect(form.getByLabel('Your message')).toHaveValue('Please send the model law.')
    door.mended = true
    await form.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(page.getByRole('heading', { name: /^Thank you, Ama\./ })).toBeVisible()
  })

  test('a refusal that names a field is shown at that field', async ({ page }) => {
    await page.route('**/api/submissions', (route) => route.fulfill({ status: 500, json: { error: 'Please check the form.', fields: { email: 'We cannot write to this address' } } }))
    await visit(page, '/join?path=academy')
    const form = page.getByRole('main').locator('form')
    await form.getByText('Statecraft', { exact: true }).click()
    await form.getByLabel('Your current stage').selectOption({ index: 1 })
    await form.getByLabel('Full name', { exact: true }).fill('Ama Mensah')
    await form.getByLabel('Email', { exact: true }).fill('ama@example.com')
    await form.getByLabel('Country').fill('Ghana')
    await form.getByLabel('Your message').fill('I would like to apply.')
    await form.getByLabel(/^I agree that/).check()
    await form.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(form.getByLabel('Email', { exact: true })).toBeFocused()
    await expect(form.getByLabel('Email', { exact: true })).toHaveAccessibleDescription('We cannot write to this address')
  })

  test('the newsletter field says why, keeps the address, and works at the next press', async ({ page }) => {
    const door = await broken(page, /\/newsletter/)
    await visit(page, '/privacy')
    const news = page.getByRole('region', { name: 'News by email' })
    await news.getByLabel('Email address').fill('ama.news@example.com')
    await news.getByLabel(/^Email me news/).check()
    await news.getByRole('button', { name: 'Sign up' }).click()
    await expect(news.getByRole('alert')).toContainText('Something went wrong. Please try again.')
    await expect(news.getByLabel('Email address')).toHaveValue('ama.news@example.com')
    door.mended = true
    await news.getByRole('button', { name: 'Sign up' }).click()
    await expect(news.getByText('Your address is on the list.')).toBeVisible()
  })

  test('the cloth beside the thanks can be loaded again', async ({ page }) => {
    const cloth = await broken(page, /\/cloth/)
    await visit(page, '/join?path=fund')
    const form = page.getByRole('main').locator('form')
    await form.getByText('Venture Studio', { exact: true }).click()
    await form.getByLabel('Full name', { exact: true }).fill('Kojo Asante')
    await form.getByLabel('Email', { exact: true }).fill('kojo.cloth@example.com')
    await form.getByLabel('Country').fill('Ghana')
    await form.getByLabel('Your message').fill('I would like to know more.')
    await form.getByLabel(/^I agree that/).check()
    await form.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(page.getByRole('heading', { name: /^Thank you, Kojo\./ })).toBeVisible()
    await expect(page.getByText('The cloth did not load.')).toBeVisible()
    cloth.mended = true
    await page.getByRole('button', { name: 'Load it again' }).click()
    await expect(page.getByText(/strips? so far\. Every message adds one/)).toBeVisible()
  })
})

test.describe('the unsubscribe page', () => {
  test('without its token it says that the link is incomplete', async ({ page }) => {
    await visit(page, '/unsubscribe')
    await expect(page.getByRole('heading', { level: 1, name: 'This link is incomplete.' })).toBeVisible()
    await page.getByRole('main').getByRole('link', { name: 'Go to the home page' }).click()
    await expect(page).toHaveURL('/')
  })
  test('“Keep getting updates” changes nothing and leads home', async ({ page }) => {
    let sent = 0
    page.on('request', (request) => request.method() === 'POST' && sent++)
    await visit(page, '/unsubscribe?token=00000000-0000-4000-8000-000000000000')
    await page.getByRole('link', { name: 'Keep getting updates' }).click()
    await expect(page).toHaveURL('/')
    expect(sent).toBe(0)
  })
  test('says so when it cannot reach the server, and works at the next press', async ({ page }) => {
    const door = await broken(page, /\/newsletter\/unsubscribe/)
    await visit(page, '/unsubscribe?token=00000000-0000-4000-8000-000000000000')
    await page.getByRole('button', { name: 'Unsubscribe' }).click()
    await expect(page.getByRole('main').getByRole('alert')).toContainText('Something went wrong.')
    door.mended = true
    await page.getByRole('button', { name: 'Unsubscribe' }).click()
    // Nobody has this token, and the page says that instead.
    await expect(page.getByRole('main').getByRole('alert')).not.toContainText('Something went wrong.')
    await expect(page.getByRole('main').getByRole('alert')).toContainText(/link/)
  })
})
