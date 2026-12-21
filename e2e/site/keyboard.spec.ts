import { holdsFocus, readThrough, tabTo, visit } from '../support/pages'
import { expect, test } from '../support/test'

test('the menu on a phone works with the keyboard alone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 })
  await visit(page, '/')

  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeInViewport()

  const opener = page.getByRole('button', { name: 'Open menu' })
  await tabTo(page, opener, 3)
  await page.keyboard.press('Enter')
  const menu = page.getByRole('dialog', { name: 'Menu' })
  await expect(menu).toBeVisible()
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press('Tab')
    expect(await holdsFocus(menu), `focus stays in the menu after ${i + 1} presses of Tab`).toBe(true)
  }

  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(opener).toBeFocused()

  await page.keyboard.press('Enter')
  await tabTo(page, menu.getByRole('link', { name: 'Library' }), 10)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL('/library')
  await expect(menu).toHaveCount(0)
  // Reading starts at the new page, not back at the top of the old one.
  await expect(page.getByRole('main')).toBeFocused()
})

test('the skip link leads past the menu', async ({ page }) => {
  await visit(page, '/about')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
})

test('the picture slider on the home page works with the arrow keys', async ({ page }) => {
  await visit(page, '/')
  const slider = page.getByRole('slider', { name: 'Chalk sketch to finished mural' })
  await tabTo(page, slider, 20)

  const share = async () => Number((await slider.getAttribute('aria-valuetext'))?.match(/(\d+)%/)?.[1])
  await page.keyboard.press('End')
  await expect.poll(share).toBe(100)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect.poll(share).toBe(96)
  await page.keyboard.press('ArrowRight')
  await expect.poll(share).toBe(98)
  await page.keyboard.press('Home')
  await expect.poll(share).toBe(0)
  // The opening animation must not take over from someone who has moved it.
  await page.keyboard.press('ArrowRight')
  await expect.poll(share).toBe(2)
  await expect(slider).toHaveValue('2')
})

test('a work in the library opens, changes and closes with the keyboard, and gives focus back', async ({ page }) => {
  await visit(page, '/library?tab=mural')
  await readThrough(page)
  await tabTo(page, page.getByRole('link', { name: 'Open One grip' }))
  await page.keyboard.press('Enter')

  const viewer = page.getByRole('dialog', { name: 'One grip' })
  await expect(viewer).toBeVisible()
  await expect(page).toHaveURL('/library/one-grip?tab=mural')
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab')
    expect(await holdsFocus(viewer), `focus stays in the dialog after ${i + 1} presses of Tab`).toBe(true)
  }

  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('dialog', { name: 'Over and under' })).toBeVisible()
  await expect(page).toHaveURL('/library/over-and-under?tab=mural')

  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL('/library?tab=mural')
  await expect(page.getByRole('link', { name: 'Open Over and under' })).toBeFocused()
})
