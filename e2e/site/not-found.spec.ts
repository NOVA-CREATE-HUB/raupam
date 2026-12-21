import { axeProblems, readThrough, sidewaysProblems, visit } from '../support/pages'
import { expect, test } from '../support/test'

test.use({ refusals: [/^GET \/api\/content\/[\w-]+ 404$/] })

for (const path of ['/no-such-page', '/no/such/page', '/programmes/no-such-programme', '/publications/no-such-publication', '/library/no-such-work', '/work/pillars/no-such-pillar']) {
  test(`${path} shows the 404 page`, async ({ page }) => {
    await visit(page, path)
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(/This page fell apart\./)
    await expect(page).toHaveTitle('Page not found | RAU-PAM')
    await page.getByRole('link', { name: 'Go to the home page' }).click()
    await expect(page).toHaveURL('/')
  })
}

test('an item is not shown under the wrong kind of address', async ({ page }) => {
  await visit(page, '/publications/leadership-academy')
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(/This page fell apart\./)
})

for (const width of [320, 375, 1440]) {
  test(`the 404 page is accessible and fits at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await visit(page, '/no-such-page')
    await readThrough(page)
    expect(await axeProblems(page)).toEqual([])
    await expect.poll(() => sidewaysProblems(page)).toEqual([])
  })
}
