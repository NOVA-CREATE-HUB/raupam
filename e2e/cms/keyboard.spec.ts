import { holdsFocus, tabTo } from '../support/pages'
import { expect, test } from '../support/test'

test.use({ role: 'super_admin' })

test('a CMS dialog keeps the keyboard inside and gives focus back', async ({ page }) => {
  await page.goto('/admin/team')
  const opener = page.getByRole('button', { name: 'Add a person' })
  await expect(opener).toBeVisible()
  await tabTo(page, opener)
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Add a person' })
  await expect(dialog).toBeVisible()
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press('Tab')
    expect(await holdsFocus(dialog), `focus stays in the dialog after ${i + 1} presses of Tab`).toBe(true)
  }
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(opener).toBeFocused()
})

test('the actions menu of a content item works with the arrow keys', async ({ page }) => {
  await page.goto('/admin/content?q=Two+Chairs&type=initiative')
  const opener = page.getByRole('button', { name: 'Actions for Two Chairs' })
  await expect(opener).toBeVisible()
  await tabTo(page, opener)
  await page.keyboard.press('Enter')
  const menu = page.getByRole('menu', { name: 'Actions for Two Chairs' })
  await expect(menu.getByRole('menuitem', { name: 'Edit' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(menu.getByRole('menuitem', { name: 'Preview' })).toBeFocused()
  await page.keyboard.press('End')
  await expect(menu.getByRole('menuitem', { name: 'Delete' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(opener).toBeFocused()
})
