import type { Page } from '@playwright/test'
import { expect, test } from '../support/own'

const cardsOf = (page: Page, name: RegExp | string) => page.getByRole('list', { name }).getByRole('listitem')
const unique = (words: string) => `${words}${test.info().workerIndex}${Date.now().toString(36)}`

/** On a server of its own: elsewhere other tests send messages between the answer and the check. */
test.use({ role: 'admin' })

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

