import type { Page } from '@playwright/test'
import { withSettings } from '../support/made'
import { visit } from '../support/pages'
import { expect, test } from '../support/test'

const VIDEO = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
const EMBED = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'

/** A publication with a YouTube video. The player itself is not loaded: nothing is asked of an outside service. */
async function withVideo(page: Page) {
  await page.route(/youtube-nocookie\.com|player\.vimeo\.com/, (route) => route.fulfill({ contentType: 'text/html', body: '<p>player</p>' }))
  await page.route('**/api/content/reading-the-emblem', async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, json: { ...(await response.json()), media_url: VIDEO } })
  })
}

const banner = (page: Page) => page.getByRole('region', { name: 'Cookie choice' })

test.describe('a first visit', () => {
  test.use({ cookies: null })

  test('asks once, and "Accept all" lets the video load and is kept', async ({ page }) => {
    await withVideo(page)
    await visit(page, '/publications/reading-the-emblem')
    await expect(banner(page)).toBeVisible()
    await expect(page.locator('main iframe')).toHaveCount(0)
    await banner(page).getByRole('button', { name: 'Accept all' }).click()
    await expect(banner(page)).toHaveCount(0)
    await expect(page.locator('main iframe')).toHaveAttribute('src', EMBED)
    await page.reload()
    await expect(page.locator('h1')).toBeAttached()
    await expect(banner(page)).toHaveCount(0)
    await expect(page.locator('main iframe')).toHaveAttribute('src', EMBED)
  })

  test('"Essential only" keeps the video waiting until it is played, and the footer link asks again', async ({ page }) => {
    await withVideo(page)
    await visit(page, '/publications/reading-the-emblem')
    await banner(page).getByRole('button', { name: 'Essential only' }).click()
    await expect(banner(page)).toHaveCount(0)
    await expect(page.locator('main iframe')).toHaveCount(0)
    await expect(page.getByText('This video plays from YouTube, which sets its own cookies.')).toBeVisible()
    await page.getByRole('button', { name: /Play the video/ }).click()
    await expect(page.locator('main iframe')).toHaveAttribute('src', `${EMBED}?autoplay=1`)

    await page.reload()
    await expect(page.locator('h1')).toBeAttached()
    await expect(banner(page)).toHaveCount(0)
    await expect(page.locator('main iframe')).toHaveCount(0)
    await page.getByRole('contentinfo').getByRole('button', { name: 'Cookie choices' }).click()
    await expect(banner(page)).toBeVisible()
    await banner(page).getByRole('button', { name: 'Accept all' }).click()
    await expect(page.locator('main iframe')).toHaveAttribute('src', EMBED)
  })

  test('the banner fits a phone and leaves the page usable', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await visit(page, '/')
    const box = (await banner(page).boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(360)
    expect(box.height).toBeLessThan(740 * 0.6)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  })

  test('switched off in the CMS, nobody is asked and videos load straight away', async ({ page }) => {
    await withSettings(page, (settings) => {
      settings.features.cookie_banner = false
    })
    await withVideo(page)
    await visit(page, '/publications/reading-the-emblem')
    await expect(page.locator('main iframe')).toHaveAttribute('src', EMBED)
    await expect(banner(page)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Cookie choices' })).toHaveCount(0)
  })
})
