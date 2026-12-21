import { readFileSync } from 'node:fs'
import { API_LOG } from '../support/env'
import { visit } from '../support/pages'
import { expect, test, unique } from '../support/test'

/** Emails are printed to the server's log here instead of being sent. */
function unsubscribeLink(email: string): string | undefined {
  const [, message] = readFileSync(API_LOG, 'utf8').split(`[email simulated] to: ${email}\n`)
  return message?.match(/Unsubscribe: \S+?(\/unsubscribe\?token=\S+)/)?.[1]
}

test('someone signs up for news and leaves with the link in the email', async ({ page, openAs }) => {
  const email = `${unique('reader').replace(' ', '')}@example.com`
  await visit(page, '/')
  const form = page.getByRole('region', { name: 'News by email' })

  await form.getByRole('button', { name: 'Sign up' }).click()
  await expect(form.getByLabel('Email address')).toBeFocused()
  await expect(form.getByLabel('Email address')).toHaveAccessibleDescription(/Enter an email address/)
  await expect(form.getByText('Tick the box so we know you want these emails.')).toBeVisible()

  await form.getByLabel('Email address').fill(email)
  await form.getByLabel(/^Email me news about the work/).check()
  await form.getByRole('button', { name: 'Sign up' }).click()
  await expect(form.getByText('Your address is on the list.')).toBeVisible()

  const admin = await openAs('admin')
  const row = admin.getByRole('row').filter({ hasText: email })
  const status = async (expected: string) => {
    await admin.goto('/admin/subscribers')
    await admin.getByRole('searchbox', { name: 'Search by email' }).fill(email)
    await expect(row.getByText(expected, { exact: true })).toBeVisible()
  }
  await status('Subscribed')

  await expect.poll(() => unsubscribeLink(email), 'a welcome email with an unsubscribe link').toBeTruthy()
  await visit(page, unsubscribeLink(email)!)
  // Mail scanners open links, so opening the page must change nothing.
  await expect(page.getByRole('heading', { level: 1, name: 'Stop our emails?' })).toBeVisible()
  await status('Subscribed')

  await page.getByRole('button', { name: 'Unsubscribe' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'You are unsubscribed.' })).toBeFocused()
  await status('Unsubscribed')
})
