import { framesAskedFor, PUBLIC_PAGES, readThrough, visit } from '../support/pages'
import { expect, test } from '../support/test'

/** Tests of the settings switch effects off for a moment, for every visitor. Here they stay on. */
test.beforeEach(async ({ page }) => {
  await page.route('**/api/site-settings', async (route) => {
    const response = await route.fetch()
    const settings = await response.json()
    for (const feature of Object.keys(settings.features)) settings.features[feature] = true
    await route.fulfill({ response, json: settings })
  })
})

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('the home page shows its finished state at once', async ({ page }) => {
    await visit(page, '/')
    await expect(page.getByRole('slider', { name: 'Chalk sketch to finished mural' })).toHaveValue('100')
  })

  test('the headline that falls apart is set as two plain lines', async ({ page }) => {
    await visit(page, '/no/such/page')
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(/^This page fell apart\. The rest still holds\.$/)
    // Nothing fell, so there is nothing to replay.
    await expect(page.getByRole('button', { name: 'Play again' })).toHaveCount(0)
  })

  for (const [name, path] of PUBLIC_PAGES) {
    test(`nothing keeps moving on: ${name}`, async ({ page }) => {
      await visit(page, path)
      await readThrough(page)
      const endless = () =>
        page.evaluate(() =>
          document
            .getAnimations()
            .filter((animation) => animation.playState === 'running' && animation.effect?.getComputedTiming().endTime === Infinity)
            .map((animation) => (animation.effect as KeyframeEffect).target?.outerHTML.slice(0, 120)),
        )
      await expect.poll(endless, 'animations that never end').toEqual([])
      await expect.poll(() => framesAskedFor(page), 'animation frames asked for on a page at rest').toBe(0)
    })
  }
})

test('the falling headline plays when it comes into view', async ({ page }) => {
  await visit(page, '/no/such/page')
  await page.getByRole('heading', { level: 1 }).scrollIntoViewIfNeeded()
  await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible({ timeout: 15_000 })
})

test('drawing pauses while the moving pictures are out of sight', async ({ page }) => {
  await visit(page, '/about')
  const portrait = page.getByRole('img', { name: /drawn in points of colour/ })
  await expect(portrait).toBeInViewport()
  await expect.poll(() => framesAskedFor(page)).toBeGreaterThan(0)
  await readThrough(page)
  await portrait.evaluate((canvas) => window.scrollTo({ top: canvas.getBoundingClientRect().bottom + scrollY + 10, behavior: 'instant' }))
  await expect(portrait).not.toBeInViewport()
  await expect(page.getByRole('group', { name: 'A lamp over the artwork' })).not.toBeInViewport()
  await expect.poll(() => framesAskedFor(page), 'animation frames asked for between the moving pictures').toBe(0)
})

test('the footer arrives tall, draws in once it is reached, and is tall again for the next time', async ({ page }) => {
  await visit(page, '/privacy')
  const footer = page.locator('footer')
  const height = async () => (await footer.boundingBox())!.height
  await expect(footer).not.toBeInViewport()
  const tall = await height()
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
  await expect.poll(height).toBeLessThan(tall - 100)
  await expect(footer.getByRole('link', { name: 'Staff sign in' })).toBeInViewport()
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect.poll(height).toBe(tall)
})
