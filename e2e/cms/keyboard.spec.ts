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
  await page.goto('/admin/content?q=Leadership+Academy&type=initiative')
  const opener = page.getByRole('button', { name: 'Actions for Leadership Academy' })
  await expect(opener).toBeVisible()
  await tabTo(page, opener)
  await page.keyboard.press('Enter')
  const menu = page.getByRole('menu', { name: 'Actions for Leadership Academy' })
  await expect(menu.getByRole('menuitem', { name: 'Edit' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(menu.getByRole('menuitem', { name: 'Preview' })).toBeFocused()
  await page.keyboard.press('End')
  await expect(menu.getByRole('menuitem', { name: 'Delete' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(opener).toBeFocused()
})

test('keys pressed with no field in focus change nothing', async ({ page }) => {
  await page.goto('/admin/content')
  await expect(page.getByRole('heading', { level: 1, name: 'All content' })).toBeVisible()
  const state = () => page.evaluate(() => [location.href, document.documentElement.className, document.querySelectorAll('dialog[open]').length].join(' '))
  const before = await state()
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.keyboard.type('the quick brown fox jumps over the lazy dog 0123456789 /?.,[]')
  expect(await state()).toBe(before)
})
