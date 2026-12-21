import { openSettings as open, saveSettings as save } from '../support/cms'
import { visit } from '../support/pages'
import { expect, test } from '../support/test'

test.describe('settings, as an administrator', () => {
  test.use({ role: 'admin' })
  // They change the same settings, so they take turns.
  test.describe.configure({ mode: 'default' })

  /** Tests share one database, so whatever a test saved is put back. */
  let before: Record<string, unknown>
  test.beforeEach(async ({ call }) => {
    before = await (await call('admin', 'GET', '/admin/settings')).json()
  })
  test.afterEach(async ({ call }) => {
    for (const key of ['words', 'theme', 'sections', 'features']) await call('admin', 'PUT', '/site-settings', { key, value: before[key] })
  })

  test('a sentence is found by its words, changed, and put back to the original', async ({ page, openAs }) => {
    await open(page, 'words')
    await page.getByLabel('Find a sentence').fill('see all our WORK')
    const link = page.getByLabel('Link under the engines', { exact: true })
    await link.fill('Read {nothing}')
    await expect(page.getByText('{nothing} is not available here')).toBeVisible()
    await link.fill('Read on')
    await save(page, 'site wording')

    const visitor = await openAs(null)
    await visit(visitor, '/')
    await expect(visitor.getByRole('link', { name: 'Read on', exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Use the original for “Link under the engines”' }).click()
    await expect(link).toHaveValue('See all our work')
    await save(page, 'site wording')
  })

  test('a sentence kept in another section is pointed out, and the address follows', async ({ page }) => {
    await open(page, 'words')
    await page.getByLabel('Publications heading', { exact: true }).fill('Not saved yet')
    await page.getByLabel('Find a sentence').fill('a working architecture of cooperation')
    await page.getByRole('button', { name: 'Open Home opening' }).click()
    await expect(page).toHaveURL(/section=hero$/)
    await expect(page.getByRole('button', { name: 'Site wording Not saved' })).toBeVisible()
    await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Leave without saving?' })).toContainText('Site wording')
  })

  test('a colour that is hard to read gets a warning, and the site takes the new colours', async ({ page, openAs }) => {
    await open(page, 'theme')
    const softer = page.getByLabel('Softer text, Light', { exact: true })
    await softer.fill('#d8c8b8')
    await expect(page.getByText(/^Softer text would be hard to read/)).toBeVisible()
    await softer.fill('#3b2a55')
    await expect(page.getByText(/^Softer text would be hard to read/)).toHaveCount(0)
    await save(page, 'colours and fonts')
    const visitor = await openAs(null)
    await visit(visitor, '/')
    expect(await visitor.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--muted').trim())).toBe('#3b2a55')

    await page.getByRole('button', { name: 'Back to the logo colours' }).click()
    await page.getByRole('button', { name: 'Use the logo colours' }).click()
    await expect(softer).toHaveValue('#6b4a42')
  })

  test('one switch keeps the whole site still for every visitor', async ({ page, openAs }) => {
    await open(page, 'features')
    const dots = page.getByRole('switch', { name: 'Picture made of dots' })
    await expect(dots).toBeEnabled()
    await page.getByRole('switch', { name: 'All animations' }).click()
    await expect(dots).toBeDisabled()
    await save(page, 'effects and features')

    const visitor = await openAs(null)
    await visit(visitor, '/publications')
    await expect(visitor.locator('html')).toHaveClass(/\bstill\b/)
    // The departure board waits to be asked, as it does for people who ask their device for less movement.
    await expect(visitor.getByRole('button', { name: 'Next title' })).toBeVisible()

    // The CMS itself goes on moving.
    await page.goto('/admin')
    await expect(page.locator('html')).not.toHaveClass(/\bstill\b/)
  })

  test('the parts of the home page change places by keyboard', async ({ page, call }) => {
    await open(page, 'sections')
    await page.getByRole('button', { name: 'Move Three production engines up' }).press('Enter')
    await expect(page.getByRole('button', { name: 'Move Three production engines down' })).toBeFocused()
    await save(page, 'home sections')
    const { sections } = await (await call(null, 'GET', '/site-settings')).json()
    expect(sections.order.slice(0, 2)).toEqual(['engines', 'counts'])
  })

  test('each part of the home page switches off and on by itself', async ({ page, openAs }) => {
    test.slow()
    const visitor = await openAs(null)
    const parts = [
      ['Counts strip', 'The mandate at a glance'],
      ['Three production engines', 'Three production engines'],
      ['12 pillars', '12 foundational pillars'],
      ['Annual rhythm', 'The annual rhythm'],
      ['Latest publications', 'Latest publications'],
      ['Our symbol', 'Our symbol'],
      ['Call to join', 'There is a place for you in the mandate.'],
    ] as const
    const main = visitor.getByRole('main')
    const all = parts.map(([, region]) => region)
    /** The parts the visitor now sees, once everything the page asked for has arrived. */
    const shown = async (expected: string[]) => {
      await visit(visitor, '/')
      for (const region of all) await expect(main.getByRole('region', { name: region, exact: true })).toHaveCount(expected.includes(region) ? 1 : 0)
    }
    await shown(all)
    await open(page, 'sections')
    for (const [name, region] of parts) {
      const part = page.getByRole('switch', { name, exact: true })
      await part.click()
      await save(page, 'home sections')
      await shown(all.filter((other) => other !== region))
      await part.click()
      await save(page, 'home sections')
    }
    await shown(all)
  })

  test.describe('beside a colleague', () => {
    test.use({ refusals: [/^PUT \/api\/site-settings 409$/] })

    test('nobody’s changes are lost without a question', async ({ page, call }) => {
      await open(page, 'words')
      const heading = page.getByLabel('Publications heading', { exact: true })
      await heading.fill('Mine')
      await call('admin', 'PUT', '/site-settings', { key: 'words', value: { ...(before.words as object), 'home.publications_heading': 'Theirs' } })
      await page.getByRole('button', { name: 'Save site wording' }).click()
      const question = page.getByRole('dialog', { name: 'Someone else changed this' })
      await question.getByRole('button', { name: 'Load the newer version' }).click()
      await expect(heading).toHaveValue('Theirs')
    })
  })
})
