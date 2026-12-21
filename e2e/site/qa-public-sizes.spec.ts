import type { Page } from '@playwright/test'
import { PUBLIC_PAGES, readThrough, sidewaysProblems, tabTo, visit } from '../support/pages'
import { expect, test } from '../support/test'

// The sizes the layout spec does not cover: a phone turned on its side, a laptop at 200% zoom, and a very wide screen.
const SIZES = [
  { name: 'a phone on its side', width: 844, height: 390, theme: 'light', touch: true },
  { name: '200% zoom', width: 720, height: 450, theme: 'dark', touch: false },
  { name: 'a very wide screen', width: 2560, height: 1200, theme: 'light', touch: false },
] as const

const bottom = (page: Page) => page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))

for (const size of SIZES) {
  test.describe(`${size.name}, ${size.width}x${size.height}`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, colorScheme: size.theme, hasTouch: size.touch })

    for (const [name, path] of PUBLIC_PAGES) {
      test(name, async ({ page }) => {
        await visit(page, path)
        await expect(page.locator('h1')).toHaveCount(1)
        await readThrough(page)
        await expect.poll(() => sidewaysProblems(page), 'parts of the page outside the window').toEqual([])
      })
    }

    test('the footer draws in once reached, and its last line ends the page', async ({ page }) => {
      await visit(page, '/privacy')
      const footer = page.locator('footer')
      await bottom(page)
      await expect(footer).toHaveAttribute('data-settled', 'true')
      // Drawing in makes the page shorter; the end of the footer is still the end of the window.
      await bottom(page)
      await expect
        .poll(() => page.evaluate(() => Math.round(document.querySelector('footer')!.getBoundingClientRect().bottom - innerHeight)))
        .toBe(0)
      await expect(footer.getByRole('link', { name: 'Staff sign in' })).toBeInViewport({ ratio: 1 })
      await expect.poll(() => sidewaysProblems(page)).toEqual([])
    })

    test('a keyboard reaches the footer, and what has focus stays in sight as it draws in', async ({ page }) => {
      await visit(page, '/privacy')
      const staff = page.locator('footer').getByRole('link', { name: 'Staff sign in' })
      await page.locator('main').getByRole('link').last().focus()
      await tabTo(page, staff)
      await expect(page.locator('footer')).toHaveAttribute('data-settled', 'true')
      await expect(staff).toBeInViewport({ ratio: 1 })
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(/\/admin/)
    })
  })
}

test.describe('a phone on its side', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true })

  test('every link in the menu can be reached', async ({ page }) => {
    await visit(page, '/')
    const opener = page.getByRole('button', { name: 'Open menu' })
    test.skip(!(await opener.isVisible()), 'the menu is in the header at this width')
    await opener.click()
    const menu = page.getByRole('dialog', { name: 'Menu' })
    const links = menu.getByRole('link')
    for (const link of await links.all()) {
      await link.scrollIntoViewIfNeeded()
      await expect(link).toBeInViewport({ ratio: 1 })
    }
    await links.last().click()
    await expect(menu).toHaveCount(0)
  })

  test('the Library viewer shows the whole work, its buttons a scroll away, and turns by a swipe', async ({ page }) => {
    await visit(page, '/library?tab=mural')
    await page.getByRole('link', { name: /^Open / }).first().click()
    const viewer = page.getByRole('dialog')
    await expect(viewer.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 })
    await expect(viewer.getByRole('img').first()).toBeInViewport({ ratio: 1 })
    for (const button of [/^Previous: /, /^Next: /]) {
      await viewer.getByRole('button', { name: button }).scrollIntoViewIfNeeded()
      await expect(viewer.getByRole('button', { name: button })).toBeInViewport({ ratio: 1 })
    }
    // A finger drawn from right to left across the work, back in sight, turns to the next one.
    await viewer.getByRole('img').first().scrollIntoViewIfNeeded()
    const box = (await viewer.getByRole('img').first().boundingBox())!
    const touch = await page.context().newCDPSession(page)
    const at = (x: number) => [{ x, y: box.y + box.height / 2 }]
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(box.x + box.width - 10) })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(box.x + box.width / 2) })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(viewer.getByText(/2 of \d+$/)).toBeVisible()
  })

  test('the join form can be filled and its button reached', async ({ page }) => {
    await visit(page, '/join?path=policy')
    const send = page.getByRole('main').getByRole('button', { name: /^Send|^Submit|request/i }).last()
    await send.scrollIntoViewIfNeeded()
    await expect(send).toBeInViewport({ ratio: 1 })
    await expect.poll(() => sidewaysProblems(page)).toEqual([])
  })
})
