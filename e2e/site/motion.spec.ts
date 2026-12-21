import { framesAskedFor, PUBLIC_PAGES, readThrough, visit } from '../support/pages'
import { expect, test } from '../support/test'

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('the home page shows its finished state at once', async ({ page }) => {
    await visit(page, '/')
    await expect(page.getByRole('slider', { name: 'Chalk sketch to finished mural' })).toHaveValue('100')
    // The headline whose letters fall is set as two plain lines, with nothing to replay.
    await expect(page.getByRole('heading', { name: 'Divided, we fall. Held together, we stand.' })).toBeVisible()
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
  await visit(page, '/')
  await page.getByRole('heading', { name: 'Divided, we fall. Held together, we stand.' }).scrollIntoViewIfNeeded()
  await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible({ timeout: 15_000 })
})

test('drawing pauses while the moving pictures are out of sight', async ({ page }) => {
  await visit(page, '/story')
  const portrait = page.getByRole('img', { name: /drawn in points of colour/ })
  await expect(portrait).toBeInViewport()
  await expect.poll(() => framesAskedFor(page)).toBeGreaterThan(0)
  await readThrough(page)
  await portrait.evaluate((canvas) => window.scrollTo({ top: canvas.getBoundingClientRect().bottom + scrollY + 10, behavior: 'instant' }))
  await expect(portrait).not.toBeInViewport()
  await expect(page.getByRole('group', { name: 'A lamp over the artwork' })).not.toBeInViewport()
  await expect.poll(() => framesAskedFor(page), 'animation frames asked for between the moving pictures').toBe(0)
})
