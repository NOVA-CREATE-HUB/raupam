import { PUBLIC_PAGES, readThrough, sidewaysProblems, THEMES, visit } from '../support/pages'
import { expect, test } from '../support/test'

const WIDTHS = [320, 375, 390, 768, 1024, 1440, 1920]

for (const theme of THEMES) {
  for (const width of WIDTHS) {
    test.describe(`${width}px, ${theme}`, () => {
      test.use({ viewport: { width, height: width < 768 ? 780 : 900 }, colorScheme: theme, hasTouch: width < 1024 })

      for (const [name, path] of PUBLIC_PAGES) {
        test(name, async ({ page }) => {
          await visit(page, path)
          await expect(page.locator('html')).toHaveClass(theme === 'dark' ? /\bdark\b/ : /^(?!.*\bdark\b)/)
          await expect(page.locator('h1')).toHaveCount(1)
          await readThrough(page)
          await expect.poll(() => sidewaysProblems(page), 'parts of the page outside the window').toEqual([])
        })
      }
    })
  }
}

for (const width of WIDTHS) {
  test(`the main menu works at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await visit(page, '/')
    const opener = page.getByRole('button', { name: 'Open menu' })
    const inMenu = await opener.isVisible()
    if (inMenu) await opener.click()
    const menu = inMenu ? page.getByRole('dialog', { name: 'Menu' }) : page.getByRole('banner')

    await menu.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: 'Programmes' }).click()
    await expect(page).toHaveURL('/programmes')
    await expect(page.getByRole('heading', { level: 1, name: 'Programmes' })).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Menu' })).toHaveCount(0)
    if (!inMenu) await expect(menu.getByRole('link', { name: 'Programmes' })).toHaveAttribute('aria-current', 'page')
  })
}
