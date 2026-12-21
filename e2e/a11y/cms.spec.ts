import type { Page } from '@playwright/test'
import { axeProblems, sidewaysProblems, THEMES } from '../support/pages'
import { expect, test } from '../support/test'

const SCREENS = [
  ['dashboard', '/admin'],
  ['content list', '/admin/content'],
  ['new content', '/admin/content/new?type=initiative'],
  ['media', '/admin/media'],
  ['categories and tags', '/admin/terms'],
  ['messages', '/admin/messages'],
  ['subscribers', '/admin/subscribers'],
  ['notifications', '/admin/notifications'],
  ['settings', '/admin/settings'],
  ['settings, colours', '/admin/settings?section=theme'],
  ['settings, pictures', '/admin/settings?section=pictures'],
  ['settings, home sections', '/admin/settings?section=sections'],
  ['settings, wording', '/admin/settings?section=words'],
  ['settings, messages', '/admin/settings?section=messages'],
  ['team', '/admin/team'],
  ['profile', '/admin/profile'],
] as const

/** Loaded, and past the short fade that each screen starts with. */
async function ready(page: Page) {
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveCount(1)
  await expect(page.locator('[aria-busy=true]')).toHaveCount(0)
  await expect
    .poll(() => page.evaluate(() => document.getAnimations().filter(({ playState }) => playState === 'running').length), 'animations still running')
    .toBe(0)
}

for (const theme of THEMES) {
  test.describe(theme, () => {
    test.use({ colorScheme: theme })

    for (const [name, path] of [['sign in', '/admin/login'], ['forgotten password', '/admin/forgot']] as const) {
      test(`${name} meets WCAG A and AA`, async ({ page }) => {
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        expect(await axeProblems(page)).toEqual([])
      })
    }

    test.describe('signed in', () => {
      test.use({ role: 'super_admin' })

      for (const [name, path] of SCREENS) {
        test(`${name} meets WCAG A and AA`, async ({ page }) => {
          await page.goto(path)
          await ready(page)
          expect(await axeProblems(page)).toEqual([])
        })
      }

      test('the editor of a page made of sections meets WCAG A and AA', async ({ page, call }) => {
        const { items } = await (await call('admin', 'GET', '/admin/content?type=page&q=Host+a+Two+Chairs')).json()
        await page.goto(`/admin/content/${items[0].id}`)
        await ready(page)
        expect(await axeProblems(page)).toEqual([])
      })

      test('an open message meets WCAG A and AA', async ({ page, call }) => {
        const words = { full_name: 'Yaw Boateng', email: 'yaw@example.com', category: 'Volunteer', message: 'A message to look at.', website: '' }
        await call(null, 'POST', '/submissions', words)
        await page.goto('/admin/messages')
        await page.getByRole('button', { name: /Yaw Boateng/ }).first().click()
        await expect(page.getByRole('article', { name: 'Message from Yaw Boateng' })).toBeVisible()
        await ready(page)
        expect(await axeProblems(page)).toEqual([])
      })
    })
  })
}

test.describe('on a phone', () => {
  test.use({ role: 'super_admin', viewport: { width: 390, height: 780 }, hasTouch: true })

  for (const [name, path] of SCREENS) {
    test(`${name} fits and meets WCAG A and AA`, async ({ page }) => {
      await page.goto(path)
      await ready(page)
      await expect.poll(() => sidewaysProblems(page)).toEqual([])
      expect(await axeProblems(page)).toEqual([])
    })
  }
})
