import type { Page } from '@playwright/test'
import { visit } from '../support/pages'
import { expect, test } from '../support/test'

const scrolled = (page: Page) => page.evaluate(() => Math.round(window.scrollY))
/** Scrolls, and waits until the page has been told, as it always has by the time a person clicks something. */
const scrollTo = (page: Page, top: number) =>
  page.evaluate(async (y) => {
    window.scrollTo({ top: y, behavior: 'instant' })
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame)
  }, top)
/** How far below the top of the window a part of the page starts. */
const topOf = async (page: Page, id: string) => Math.round((await page.locator(`[id="${id}"]`).boundingBox())!.y)
const atTop = (page: Page, id: string) => expect.poll(() => topOf(page, id), `#${id} is brought to the top`).toBeLessThan(200)

test.describe('links to a place on the page', () => {
  test('the contents of the About page lead there, again and again', async ({ page }) => {
    await visit(page, '/about')
    const contents = page.getByRole('navigation', { name: 'On this page' })
    const link = contents.getByRole('link').nth(3)
    const id = (await link.getAttribute('href'))!.split('#')[1]!
    await scrollTo(page, 60)
    for (let i = 0; i < 2; i++) {
      await link.click()
      await atTop(page, id)
      await scrollTo(page, 0)
    }
  })

  test('the numbers on the home page lead to their part, again and again', async ({ page }) => {
    await visit(page, '/')
    for (let i = 0; i < 2; i++) {
      await page.getByRole('region', { name: 'The mandate at a glance' }).getByRole('link').first().click()
      await atTop(page, 'engines')
      await scrollTo(page, 0)
    }
  })

  test('the index of the pillars leads to each one, again and again', async ({ page }) => {
    await visit(page, '/work')
    const link = page.getByRole('main').getByRole('navigation').getByRole('link').nth(5)
    for (let i = 0; i < 2; i++) {
      await link.click()
      await atTop(page, 'food-land-systems')
      await scrollTo(page, 300)
    }
  })

  for (const address of ['/about#%E0%A4%A', '/work#%', '/#%zz', '/library#50%'])
    test(`a damaged anchor does not break the page: ${address}`, async ({ page }) => {
      await page.goto(address)
      await expect(page.locator('main h1')).toBeVisible()
      await expect(page.getByText('This page did not open properly.')).toHaveCount(0)
    })

  test('a slow part above does not push away the place asked for', async ({ page }) => {
    await page.route('**/api/content?type=engine*', async (route) => {
      await new Promise((later) => setTimeout(later, 1200))
      await route.continue()
    })
    await page.goto('/#pillars')
    await expect(page.locator('#engines')).toBeVisible()
    await atTop(page, 'pillars')
  })
})

for (const [from, link, to] of [['/work?tab=rituals', 'Our work', '/work'], ['/programmes', 'Programmes', '/programmes'], ['/join?path=fund', 'Join', '/join']] as const) {
  test(`the footer link “${link}” on ${from} leads to the top of ${to}`, async ({ page }) => {
    await visit(page, from)
    await scrollTo(page, 99999)
    await page.getByRole('contentinfo').getByRole('link', { name: link, exact: true }).click()
    await expect(page).toHaveURL(to)
    await expect.poll(() => scrolled(page)).toBe(0)
  })
}

test('a filter leaves the page where it is, and going back to it does too', async ({ page }) => {
  await visit(page, '/programmes')
  await scrollTo(page, 250)
  await page.getByRole('navigation', { name: 'Pillar' }).getByRole('link').nth(1).click()
  await expect(page).toHaveURL(/pillar=/)
  expect(await scrolled(page)).toBe(250)
  await page.locator('main ol > li a').first().focus()
  const left = await scrolled(page)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/programmes\//)
  await expect.poll(() => scrolled(page)).toBe(0)
  await page.goBack()
  await expect(page).toHaveURL(/pillar=/)
  await expect.poll(() => scrolled(page)).toBe(left)
})

test('back and forward between the ways to join and a form return to the same places', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 })
  await visit(page, '/join')
  await scrollTo(page, 260)
  await page.getByRole('main').getByRole('link', { name: /^Policy, partnership/ }).click()
  const form = page.getByRole('main').locator('form')
  await expect(form).toBeVisible()
  await expect.poll(() => scrolled(page)).toBe(0)
  await scrollTo(page, 500)
  await page.goBack()
  await expect(form).toHaveCount(0)
  await expect.poll(() => scrolled(page)).toBeGreaterThan(200)
  await page.goForward()
  await expect(form).toBeVisible()
  await expect.poll(() => scrolled(page)).toBe(500)
})

test('going back returns to the place that was left, and so does loading the page again', async ({ page }) => {
  await visit(page, '/work')
  const link = page.locator('main li h2 a').nth(4)
  await link.scrollIntoViewIfNeeded()
  await expect(link).toBeInViewport()
  await page.evaluate(() => document.addEventListener('click', () => sessionStorage.setItem('left', String(window.scrollY)), { capture: true, once: true }))
  await link.click()
  await expect(page).toHaveURL(/work\/pillars/)
  const y = await page.evaluate(() => Number(sessionStorage.getItem('left')))
  expect(y).toBeGreaterThan(500)
  await expect.poll(() => scrolled(page)).toBe(0)
  await expect(page.getByRole('main')).toBeFocused()
  await page.goBack()
  await expect.poll(async () => Math.abs((await scrolled(page)) - y)).toBeLessThan(60)
  await page.reload()
  await expect.poll(async () => Math.abs((await scrolled(page)) - y)).toBeLessThan(60)
})

test('going back after a link in the contents of the About page undoes it', async ({ page }) => {
  await visit(page, '/about')
  await page.getByRole('main').getByRole('navigation').getByRole('link').nth(3).click()
  await expect.poll(() => scrolled(page)).toBeGreaterThan(600)
  await page.goBack()
  await expect(page).toHaveURL('/about')
  await expect.poll(() => scrolled(page)).toBe(0)
  await page.goForward()
  await expect.poll(() => scrolled(page)).toBeGreaterThan(600)
})
