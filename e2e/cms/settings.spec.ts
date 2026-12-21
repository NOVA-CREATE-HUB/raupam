import type { Page } from '@playwright/test'
import { visit } from '../support/pages'
import { expect, test } from '../support/test'

const open = async (page: Page, section: string) => {
  await page.goto(`/admin/settings?section=${section}`)
  await expect(page.getByRole('heading', { level: 2 })).toBeVisible()
}
const save = async (page: Page, name: string) => {
  await page.getByRole('button', { name: `Save ${name}`, exact: true }).click()
  await expect(page.getByText('Saved. The site shows it now.').or(page.getByText('Saved.', { exact: true })).filter({ visible: true })).toBeVisible()
}

test.describe('settings, as an administrator', () => {
  test.use({ role: 'admin' })
  // They change the same settings, so they take turns.
  test.describe.configure({ mode: 'default' })

  /** Tests share one database, so whatever a test saved is put back. */
  let before: Record<string, unknown>
  test.beforeEach(async ({ call }) => {
    before = await (await call('admin', 'GET', '/admin/settings')).json()
  })
  test.afterEach(async ({ call }) => {
    for (const key of ['words', 'theme', 'sections', 'features']) await call('admin', 'PUT', '/site-settings', { key, value: before[key] })
  })

  test('a sentence is found by its words, changed, and put back to the original', async ({ page, openAs }) => {
    await open(page, 'words')
    await page.getByLabel('Find a sentence').fill('read the whole STORY')
    const link = page.getByLabel('Link to the story', { exact: true })
    await link.fill('Read {nothing}')
    await expect(page.getByText('{nothing} is not available here')).toBeVisible()
    await link.fill('Read on')
    await save(page, 'site wording')

    const visitor = await openAs(null)
    await visit(visitor, '/')
    await expect(visitor.getByRole('link', { name: 'Read on', exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Use the original for “Link to the story”' }).click()
    await expect(link).toHaveValue('Read the whole story')
    await save(page, 'site wording')
  })

  test('a sentence kept in another section is pointed out, and the address follows', async ({ page }) => {
    await open(page, 'words')
    await page.getByLabel('Line that falls', { exact: true }).fill('Not saved yet')
    await page.getByLabel('Find a sentence').fill('two people, one cloth')
    await page.getByRole('button', { name: 'Open Home opening' }).click()
    await expect(page).toHaveURL(/section=hero$/)
    await expect(page.getByRole('button', { name: 'Site wording Not saved' })).toBeVisible()
    await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Leave without saving?' })).toContainText('Site wording')
  })

  test('a colour that is hard to read gets a warning, and the site takes the new colours', async ({ page, openAs }) => {
    await open(page, 'theme')
    const softer = page.getByLabel('Softer text, Light', { exact: true })
    await softer.fill('#d8c8b8')
    await expect(page.getByText(/^Softer text would be hard to read/)).toBeVisible()
    await softer.fill('#3b2a55')
    await expect(page.getByText(/^Softer text would be hard to read/)).toHaveCount(0)
    await save(page, 'colours and fonts')
    const visitor = await openAs(null)
    await visit(visitor, '/')
    expect(await visitor.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--muted').trim())).toBe('#3b2a55')

    await page.getByRole('button', { name: 'Back to the logo colours' }).click()
    await page.getByRole('button', { name: 'Use the logo colours' }).click()
    await expect(softer).toHaveValue('#6b4a42')
  })

  test('one switch keeps the whole site still for every visitor', async ({ page, openAs }) => {
    await open(page, 'features')
    const dots = page.getByRole('switch', { name: 'Picture made of dots' })
    await expect(dots).toBeEnabled()
    await page.getByRole('switch', { name: 'All animations' }).click()
    await expect(dots).toBeDisabled()
    await save(page, 'effects and features')

    const visitor = await openAs(null)
    await visit(visitor, '/updates')
    await expect(visitor.locator('html')).toHaveClass(/\bstill\b/)
    // The departure board waits to be asked, as it does for people who ask their device for less movement.
    await expect(visitor.getByRole('button', { name: 'Next title' })).toBeVisible()

    // The CMS itself goes on moving.
    await page.goto('/admin')
    await expect(page.locator('html')).not.toHaveClass(/\bstill\b/)
  })

  test('the parts of the home page change places by keyboard', async ({ page, call }) => {
    await open(page, 'sections')
    await page.getByRole('button', { name: 'Move Falling letters up' }).press('Enter')
    await expect(page.getByRole('button', { name: 'Move Falling letters down' })).toBeFocused()
    await save(page, 'home sections')
    const { sections } = await (await call(null, 'GET', '/site-settings')).json()
    expect(sections.order.slice(0, 2)).toEqual(['divided', 'emblem'])
  })

  test.describe('beside a colleague', () => {
    test.use({ refusals: [/^PUT \/api\/site-settings 409$/] })

    test('nobody’s changes are lost without a question', async ({ page, call }) => {
      await open(page, 'words')
      const heading = page.getByLabel('Updates heading', { exact: true })
      await heading.fill('Mine')
      await call('admin', 'PUT', '/site-settings', { key: 'words', value: { ...(before.words as object), 'home.updates_heading': 'Theirs' } })
      await page.getByRole('button', { name: 'Save site wording' }).click()
      const question = page.getByRole('dialog', { name: 'Someone else changed this' })
      await question.getByRole('button', { name: 'Load the newer version' }).click()
      await expect(heading).toHaveValue('Theirs')
    })
  })
})
