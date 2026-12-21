import type { Page } from '@playwright/test'
import { addContent } from '../support/cms'
import type { Role } from '../support/env'
import { expect, test, unique } from '../support/test'

const cardsOf = (page: Page, name: RegExp | string) => page.getByRole('list', { name }).getByRole('listitem')

/** The API's list behind each screen a card leads to. */
const listBehind = (href: string) => {
  const { pathname, searchParams } = new URL(href, 'http://cms.test')
  const path = { '/admin/content': '/admin/content', '/admin/messages': '/submissions', '/admin/subscribers': '/subscribers', '/admin/media': '/media' }[pathname]
  if (!path) throw new Error(`No list is known for ${href}`)
  searchParams.set('limit', '1')
  return `${path}?${searchParams}`
}

const CARDS: Record<'admin' | 'editor', string[]> = {
  admin: ['Unread messages?', 'Waiting for approval', 'Published', 'Drafts?', 'Media files?', 'Subscribers?'],
  editor: ['In review', 'Published', 'Drafts?', 'Media files?'],
}

for (const role of ['admin', 'editor'] as const) {
  test.describe(`the dashboard of an ${role}`, () => {
    test.use({ role })

    test('every number is the length of the list its card opens', async ({ page, call }) => {
      // Something of every kind, and somebody who has left the email list.
      await addContent(call, { title: unique('Half written') }, 'editor')
      await addContent(call, { title: unique('Waiting'), status: 'pending' }, 'editor')
      const email = `${unique('gone').replace(' ', '')}@example.com`
      await call(null, 'POST', '/newsletter', { email, consent: true })
      const { id } = (await (await call('admin', 'GET', `/subscribers?q=${email}`)).json()).items[0]
      await call('admin', 'PATCH', `/subscribers/${id}`, { status: 'unsubscribed' })

      // Other tests write to the same database, so a number that has just moved is read again.
      await expect(async () => {
        await page.goto('/admin')
        const cards = cardsOf(page, 'Where things stand')
        await expect(cards).toHaveText(CARDS[role].map((label) => new RegExp(`^${label}\\d`)), { timeout: 3000 })
        for (const card of await cards.all()) {
          const said = Number((await card.locator('.font-display').innerText()).replace(/,/g, ''))
          const href = (await card.getByRole('link').getAttribute('href'))!
          const { count } = await (await call(role as Role, 'GET', listBehind(href))).json()
          expect(said, `${await card.innerText()} → ${href}`).toBe(count)
        }
      }).toPass({ timeout: 25_000 })
    })
  })
}

test.describe('the dashboard', () => {
  test.use({ role: 'admin' })

  test('each card opens its screen with the filter on', async ({ page }) => {
    test.slow()
    for (const [label, address, filter] of [
      [/^Unread messages?/, '/admin/messages?status=new', 'Unread'],
      [/^Waiting for approval/, '/admin/content?status=pending', 'pending'],
      [/^Published/, '/admin/content?status=published', 'published'],
      [/^Drafts?/, '/admin/content?status=draft', 'draft'],
      [/^Subscribers?/, '/admin/subscribers?status=subscribed', 'subscribed'],
      [/^Media files?/, '/admin/media', ''],
    ] as const) {
      await page.goto('/admin')
      await cardsOf(page, 'Where things stand').getByRole('link', { name: label }).click()
      await expect(page).toHaveURL(address)
      if (filter === 'Unread') await expect(page.getByRole('button', { name: filter, exact: true })).toHaveAttribute('aria-pressed', 'true')
      else if (filter) await expect(page.getByLabel(/^Status/)).toHaveValue(filter)
    }
  })

  test('the period changes the numbers, the charts and the table, which agree with each other', async ({ page, call }) => {
    await call(null, 'POST', '/newsletter', { email: `${unique('chart').replace(' ', '')}@example.com`, consent: true })
    await page.goto('/admin')
    for (const [days, step, rows] of [[7, 'day', 7], [90, 'week', 13], [30, 'day', 30]] as const) {
      const answer = page.waitForResponse((response) => response.url().endsWith(`/api/stats?days=${days}`))
      if (days !== 30) await page.getByText(`${days} days`, { exact: true }).click()
      else {
        await page.getByRole('radio', { name: '90 days' }).focus()
        await page.keyboard.press('ArrowLeft')
      }
      const { period } = await (await answer).json()
      await expect(page.getByRole('heading', { name: `The last ${days} days` })).toBeVisible()
      const cards = cardsOf(page, `The last ${days} days`)
      await expect(cards.filter({ hasText: 'Newly published' })).toContainText(String(period.published))
      await expect(cards.filter({ hasText: 'Messages received' })).toContainText(String(period.submissions))
      await expect(cards.filter({ hasText: 'New subscribers' })).toContainText(String(period.new_subscribers))
      const { sent, simulated, failed } = { sent: period.email.sent + period.sms.sent, simulated: period.email.simulated + period.sms.simulated, failed: period.email.failed + period.sms.failed }
      await expect(cards.filter({ hasText: 'Emails and texts' })).toContainText(String(sent + simulated + failed))
      await expect(page.getByText(`Each bar is one ${step}.`)).toBeVisible()
      await expect(page.getByRole('group', { name: new RegExp(`^Messages: ${period.submissions} messages?\\.`) })).toBeVisible()

      await page.getByRole('button', { name: 'Show as a table' }).click()
      const table = page.getByRole('region', { name: 'Messages and new subscribers' }).getByRole('row')
      await expect(table).toHaveCount(rows + 1)
      const cells = (await table.allInnerTexts()).slice(1).map((row) => row.split('\t').map(Number))
      expect(cells.reduce((total, row) => total + row[1]!, 0)).toBe(period.submissions)
      expect(cells.reduce((total, row) => total + row[2]!, 0)).toBe(period.new_subscribers)
      await page.getByRole('button', { name: 'Show as charts' }).click()
    }

    // Each bar can be read with the keyboard, and with the pointer.
    const chart = page.getByRole('group', { name: /^New subscribers: / })
    await chart.focus()
    await page.keyboard.press('End')
    const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    await expect(chart.getByText(`, ${today}`)).toBeVisible()
    await page.keyboard.press('ArrowLeft')
    await expect(chart.getByText(`, ${today}`)).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(chart.locator('[aria-live] p')).toHaveCount(0)
    await chart.hover()
    await expect(chart.locator('[aria-live] p')).toBeVisible()
  })

  test('the buttons at the top open what they say', async ({ page }) => {
    for (const [name, address, heading] of [
      ['Write a publication', '/admin/content/new?type=story', /^New publication \|/],
      ['New programme', '/admin/content/new?type=initiative', /^New programme \|/],
      ['Upload media', '/admin/media', /^Media \|/],
      ['All content', '/admin/content', /^Content \|/],
    ] as const) {
      await page.goto('/admin')
      await page.getByRole('main').getByRole('link', { name, exact: true }).click()
      await expect(page).toHaveURL(address)
      await expect(page).toHaveTitle(heading)
    }
  })

  test('what was just done is listed, in a sentence that reads well and names no visitor', async ({ page, call }) => {
    const item = await addContent(call, { title: unique('Just written') })
    await page.goto('/admin')
    await page.getByRole('main').getByRole('link', { name: new RegExp(item.title) }).click()
    await expect(page).toHaveURL(`/admin/content/${item.id}`)

    const full_name = unique('Hidden Name')
    const email = `${full_name.split(' ').pop()}@example.com`
    await call(null, 'POST', '/submissions', { pathway: 'fund', full_name, email, country: 'Ghana', message: 'Hello there.', interests: ['venture_studio'], consent: true })
    const { id } = (await (await call('admin', 'GET', `/submissions?q=${email}`)).json()).items[0]
    await call('admin', 'PATCH', `/submissions/${id}`, { status: 'archived' })
    await call('admin', 'POST', '/comms/send-email', { recipients: [email], subject: 'Hello', message: 'Hello', idempotency_key: crypto.randomUUID() })
    await page.goto('/admin')
    const activity = page.locator('section', { has: page.getByRole('heading', { name: 'Activity' }) })
    await expect(activity.getByText(/^Efua Admin archived a message \(Cooperative Fund\)$/).first()).toBeVisible()
    await expect(activity.getByText(/^Efua Admin sent an email to one person \(simulated\)$/).first()).toBeVisible()
    await expect(activity).not.toContainText(full_name)
  })
})
