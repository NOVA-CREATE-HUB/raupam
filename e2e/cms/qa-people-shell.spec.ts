import type { Page } from '@playwright/test'
import { addContent } from '../support/cms'
import type { Role } from '../support/env'
import { sidewaysProblems } from '../support/pages'
import { expect, test, unique } from '../support/test'

/** Every item of the menu: its words, its address, and the lowest role that has it. */
const MENU: [label: string, address: string, role: Role, heading?: string][] = [
  ['Dashboard', '/admin', 'editor', ''],
  ['All content', '/admin/content', 'editor'],
  ['Pages', '/admin/content?type=page', 'editor'],
  ['Programmes', '/admin/content?type=initiative', 'editor'],
  ['Publications', '/admin/content?type=story', 'editor'],
  ['Library', '/admin/content?type=gallery', 'editor'],
  ['Canon Library', '/admin/content?type=canon', 'editor'],
  ['Media', '/admin/media', 'editor'],
  ['Pillars', '/admin/content?type=pillar', 'editor'],
  ['Production engines', '/admin/content?type=engine', 'editor'],
  ['Economic engine', '/admin/content?type=economic_layer', 'editor'],
  ['Sector priorities', '/admin/content?type=decade', 'editor'],
  ['Training modules', '/admin/content?type=module', 'editor'],
  ['Rituals', '/admin/content?type=ritual', 'editor', 'Rituals and culture'],
  ['Chapters', '/admin/content?type=chapter', 'editor'],
  ['Messages', '/admin/messages', 'admin'],
  ['Subscribers', '/admin/subscribers', 'admin'],
  ['Notifications', '/admin/notifications', 'admin'],
  ['Categories and tags', '/admin/terms', 'admin'],
  ['Settings', '/admin/settings', 'admin'],
  ['Team', '/admin/team', 'super_admin'],
  ['Profile', '/admin/profile', 'editor'],
]
const RANK = { editor: 0, admin: 1, super_admin: 2 }
const menuOf = (page: Page) => page.getByRole('navigation', { name: 'CMS' })

for (const role of ['super_admin', 'admin', 'editor'] as const) {
  test.describe(`as ${role}`, () => {
    test.use({ role })

    test('every item of the menu opens its screen, with its own heading and tab title', async ({ page }) => {
      test.slow()
      await page.goto('/admin')
      const menu = menuOf(page)
      const mine = MENU.filter(([, , needed]) => RANK[role] >= RANK[needed])
      await menu.getByRole('button', { name: 'Our work' }).click()
      await expect(menu.getByRole('link')).toHaveText(mine.map(([label]) => new RegExp(`^${label}`)))
      for (const [label, address, , heading = label] of mine) {
        const link = menu.getByRole('link', { name: new RegExp(`^${label}( \\d+ .*)?$`) })
        await link.click()
        await expect(page).toHaveURL(address)
        await expect(page.getByRole('heading', { level: 1 })).toContainText(heading)
        await expect(page).toHaveTitle(new RegExp(`^${address === '/admin/content' ? 'Content' : heading || label} \\| .+ admin$`))
        await expect(menu.locator('[aria-current=page]')).toHaveCount(1)
        await expect(link).toHaveAttribute('aria-current', 'page')
      }
    })
  })
}

test.describe('the frame of the CMS', () => {
  test.use({ role: 'admin' })

  test('the menu narrows to icons, stays so after a reload, and widens again', async ({ page }) => {
    await page.goto('/admin')
    const rail = page.getByRole('complementary', { name: 'Menu' })
    await page.getByRole('button', { name: 'Narrow the menu' }).click()
    await expect.poll(async () => (await rail.boundingBox())!.width).toBeLessThan(90)
    await page.reload()
    await expect.poll(async () => (await rail.boundingBox())!.width).toBeLessThan(90)
    // Every link keeps its name.
    await menuOf(page).getByRole('link', { name: 'Subscribers' }).click()
    await expect(page).toHaveURL('/admin/subscribers')
    await page.getByRole('button', { name: 'Widen the menu' }).click()
    await expect.poll(async () => (await rail.boundingBox())!.width).toBeGreaterThan(200)
  })

  test('the logo leads to the dashboard, and View site opens the site in a new tab', async ({ page }) => {
    await page.goto('/admin/subscribers')
    await page.getByRole('link', { name: /, dashboard$/ }).click()
    await expect(page).toHaveURL('/admin')
    const [site] = await Promise.all([page.waitForEvent('popup'), page.getByRole('link', { name: /^View site/ }).click()])
    await expect(site).toHaveURL('/')
    await expect(site.getByRole('heading', { level: 1 })).toBeVisible()
  })

  test('the light and dark switch works both ways and is remembered', async ({ page }) => {
    await page.goto('/admin')
    await page.getByRole('button', { name: 'Switch to dark theme' }).click()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await page.reload()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await page.getByRole('button', { name: 'Switch to light theme' }).click()
    await expect(page.locator('html')).not.toHaveClass(/dark/)
  })

  test('the account menu says who is signed in and leads to the profile', async ({ page }) => {
    await page.goto('/admin')
    const account = page.getByRole('button', { name: /^Your account, / })
    await account.click()
    const banner = page.getByRole('banner')
    await expect(banner.getByText('admin@e2e.test')).toBeVisible()
    await expect(banner.getByText('Administrator', { exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(account).toBeFocused()
    await expect(banner.getByText('admin@e2e.test')).toHaveCount(0)
    await account.click()
    await banner.getByRole('link', { name: 'Profile' }).click()
    await expect(page).toHaveURL('/admin/profile')
    await expect(banner.getByRole('link', { name: 'Profile' })).toHaveCount(0)
  })

  for (const address of ['/admin/nothing-here', '/admin/messages/extra', '/admin/team/x/y']) {
    test(`a wrong address says so: ${address}`, async ({ page }) => {
      await page.goto(address)
      await expect(page.getByRole('heading', { level: 1, name: 'There is no page here' })).toBeVisible()
      await expect(page).toHaveTitle(/^Page not found \| /)
      await expect(menuOf(page).locator('[aria-current=page]')).toHaveCount(0)
      await page.getByRole('link', { name: 'Back to the dashboard' }).click()
      await expect(page).toHaveURL('/admin')
    })
  }

  test('a kind of content that does not exist is not a blank screen', async ({ page }) => {
    await page.goto('/admin/content/new?type=nonsense')
    await expect(page.getByLabel('Title', { exact: true })).toBeVisible()
    await page.goto('/admin/content?type=toString')
    await expect(page.getByRole('heading', { level: 1, name: 'All content' })).toBeVisible()
    await expect(page).toHaveTitle(/^Content \| /)
  })

  test('a filter that does not exist is ignored', async ({ page }) => {
    await page.goto('/admin/subscribers?status=nonsense')
    await expect(page.getByLabel('Status')).toHaveValue('')
    await expect(page.getByText(/^\d+ (person|people)$/)).toBeVisible()
    await page.goto('/admin/messages?status=nonsense')
    await expect(page.getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await page.goto('/admin/notifications?view=log&status=nonsense&channel=fax')
    await expect(page.getByLabel('Status')).toHaveValue('')
    await expect(page.getByLabel('Channel')).toHaveValue('')
    await expect(page.getByText('This did not load')).toHaveCount(0)
  })
})

test.describe('with a deleted item', () => {
  test.use({ role: 'admin', refusals: [/^GET \/api\/admin\/content\/[\w-]+ 4\d\d$/] })

  test('an address of an item that is gone says so', async ({ page }) => {
    await page.goto('/admin/content/00000000-0000-4000-8000-000000000000')
    await expect(page.getByRole('heading', { name: 'This item is gone' })).toBeVisible()
    await page.goto('/admin/content/not-an-item')
    await expect(page.getByRole('heading', { name: /This item is gone|This did not load/ })).toBeVisible()
  })
})

test.describe('on a phone', () => {
  test.use({ role: 'admin', viewport: { width: 390, height: 844 } })

  test('the menu opens, closes in every way, and closes when a list is chosen', async ({ page }) => {
    await page.goto('/admin')
    const open = page.getByRole('button', { name: 'Open menu' })
    const drawer = page.getByRole('dialog', { name: 'Menu' })
    await open.click()
    await drawer.getByRole('button', { name: 'Close menu' }).click()
    await expect(drawer).toHaveCount(0)
    await open.click()
    await page.keyboard.press('Escape')
    await expect(drawer).toHaveCount(0)
    await expect(open).toBeFocused()
    await open.click()
    await page.mouse.click(380, 400)
    await expect(drawer).toHaveCount(0)

    // The lists of content share one screen, so only what follows the question mark changes.
    for (const [label, address] of [['Publications', '/admin/content?type=story'], ['Pages', '/admin/content?type=page'], ['Pages', '/admin/content?type=page'], ['Messages', '/admin/messages']] as const) {
      await open.click()
      await drawer.getByRole('link', { name: new RegExp(`^${label}`) }).click()
      await expect(page).toHaveURL(address)
      await expect(drawer, `the menu after choosing ${label}`).toHaveCount(0)
    }
  })

  test('the screens for people fit', async ({ page, call }) => {
    await addContent(call, { title: unique('A fairly long title for a narrow screen'), status: 'pending' }, 'editor')
    for (const address of ['/admin', '/admin/messages', '/admin/subscribers', '/admin/notifications', '/admin/notifications?view=log', '/admin/profile']) {
      await page.goto(address)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('main [aria-busy=true]')).toHaveCount(0)
      expect(await sidewaysProblems(page), address).toEqual([])
    }
    await page.goto('/admin')
    await page.getByRole('button', { name: /^Approvals and messages/ }).click()
    expect(await sidewaysProblems(page), 'the bell').toEqual([])
  })
})
