import { visit } from '../support/pages'
import { expect, test } from '../support/test'

for (const system of ['light', 'dark'] as const) {
  const other = system === 'dark' ? 'light' : 'dark'

  test.describe(`on a device set to ${system}`, () => {
    test.use({ colorScheme: system })

    test(`choosing the ${other} theme is remembered`, async ({ page }) => {
      const isDark = () => page.locator('html').evaluate((root) => root.classList.contains('dark'))
      await visit(page, '/')
      expect(await isDark()).toBe(system === 'dark')

      await page.getByRole('banner').getByRole('button', { name: `Switch to ${other} theme` }).click()
      await expect.poll(isDark).toBe(other === 'dark')

      await page.reload({ waitUntil: 'commit' })
      // Set before React starts, so the page never flashes the wrong theme.
      await page.waitForFunction(() => document.body)
      expect(await isDark()).toBe(other === 'dark')
      await visit(page, '/library?tab=mural')
      expect(await isDark()).toBe(other === 'dark')
      await expect(page.getByRole('button', { name: `Switch to ${system} theme` })).toBeVisible()

      await page.goto('/admin/login')
      await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible()
      expect(await isDark()).toBe(other === 'dark')
    })
  })
}
