import { axeProblems, PUBLIC_PAGES, readThrough, THEMES, visit } from '../support/pages'
import { expect, test } from '../support/test'

for (const theme of THEMES) {
  test.describe(theme, () => {
    test.use({ colorScheme: theme })

    for (const [name, path] of PUBLIC_PAGES) {
      test(`${name} meets WCAG A and AA`, async ({ page }) => {
        await visit(page, path)
        await readThrough(page)
        expect(await axeProblems(page)).toEqual([])
      })
    }

    test('the menu on a phone meets WCAG A and AA', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 780 })
      await visit(page, '/')
      await page.getByRole('button', { name: 'Open menu' }).click()
      await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
      expect(await axeProblems(page)).toEqual([])
    })

    test('form errors meet WCAG A and AA', async ({ page }) => {
      // The longest form there is: a chapter, for somebody under 18.
      await visit(page, '/join?path=chapter')
      await page.getByLabel('I am under 18').check()
      await page.getByRole('main').getByRole('button', { name: 'Send', exact: true }).click()
      await expect(page.getByText('Tell us your name')).toBeVisible()
      await expect(page.getByText('Give the full name of a parent or guardian')).toBeVisible()
      await readThrough(page)
      expect(await axeProblems(page)).toEqual([])
    })
  })
}
