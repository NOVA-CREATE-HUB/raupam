import { addContent, chooseAction, openActions, toast } from '../support/cms'
import { visit } from '../support/pages'
import { expect, test, unique } from '../support/test'

const NOBODY = '00000000-0000-4000-8000-000000000000'

test.describe('as an editor', () => {
  test.use({ role: 'editor' })

  test('work is sent for review, and an administrator publishes it', async ({ page, openAs }) => {
    const title = unique('Letters across a border')
    await page.goto('/admin/content/new?type=story')
    await page.getByLabel('Title', { exact: true }).fill(title)
    await page.getByLabel('Summary').fill('Two schools write to each other for a year.')
    await expect(page.getByRole('button', { name: /^Publish/ })).toHaveCount(0)
    await page.getByRole('button', { name: 'Submit for review' }).click()
    await expect(toast(page, 'Sent for review. An administrator will publish it.')).toBeVisible()
    await expect(page.getByText('In review', { exact: true })).toBeVisible()

    // The editor has no way to publish, here or in the list.
    await expect(page.getByRole('button', { name: /^Publish/ })).toHaveCount(0)
    await page.goto('/admin/content')
    const own = await openActions(page, title)
    await expect(own.getByRole('menuitem', { name: 'Edit' })).toBeVisible()
    await expect(own.getByRole('menuitem', { name: /Publish|Archive|Delete/ })).toHaveCount(0)

    const admin = await openAs('admin')
    await admin.goto('/admin/content?status=pending')
    const actions = await openActions(admin, title)
    await actions.getByRole('menuitem', { name: 'Publish now' }).click()
    await expect(toast(admin, `“${title}” published`)).toBeVisible()

    const visitor = await openAs(null)
    await visit(visitor, '/publications')
    await expect(visitor.getByRole('heading', { level: 2, name: title })).toBeVisible()

    // Once it is live, the editor can read it but not change it.
    await page.goto(`/admin/content?q=${encodeURIComponent(title)}`)
    await page.getByRole('link', { name: title }).click()
    await expect(page.getByText(/so only an administrator can change it/)).toBeVisible()
    await expect(page.getByLabel('Title', { exact: true })).toBeDisabled()
    await expect(page.getByRole('button', { name: /Save|Submit|Publish/ })).toHaveCount(0)
  })

  test('the menu and the screens leave out what an editor may not do', async ({ page }) => {
    await page.goto('/admin')
    const menu = page.getByRole('navigation', { name: 'CMS' })
    await expect(menu.getByRole('link')).toHaveText(['Dashboard', 'All content', 'Pages', 'Programmes', 'Publications', 'Library', 'Canon Library', 'Media', 'Chapters', 'Profile'])
    for (const screen of ['terms', 'messages', 'subscribers', 'notifications', 'settings', 'team']) {
      await page.goto(`/admin/${screen}`)
      await expect(page.getByRole('heading', { level: 1, name: 'This page needs a different role' })).toBeVisible()
    }
  })

  test('the dashboard and the bell show an editor their own work, not approvals or messages', async ({ page }) => {
    await page.goto('/admin')
    const cards = page.getByRole('list', { name: 'Where things stand' })
    await expect(cards.getByText('In review', { exact: true })).toBeVisible()
    await expect(cards.getByText(/Waiting for approval|Unread message|Subscriber/)).toHaveCount(0)
    await page.getByRole('banner').getByRole('button', { name: /^Your work, / }).click()
    const panel = page.getByRole('region', { name: 'Waiting for you' })
    await expect(panel).toBeVisible()
    await expect(panel.getByText(/To approve|Unread message/)).toHaveCount(0)
  })
})

test.describe('as an administrator', () => {
  test.use({ role: 'admin' })

  test('the team is left to super administrators', async ({ page, call }) => {
    await page.goto('/admin')
    const menu = page.getByRole('navigation', { name: 'CMS' })
    await expect(menu.getByRole('link', { name: 'Messages' })).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Team' })).toHaveCount(0)
    await page.goto('/admin/team')
    await expect(page.getByRole('heading', { level: 1, name: 'This page needs a different role' })).toBeVisible()
    // Settings are for administrators too.
    expect((await call('admin', 'GET', '/admin/settings')).status()).toBe(200)
  })

  test('the bell in the header lists work to approve, and closes back onto itself', async ({ page, call }) => {
    const item = await addContent(call, { title: unique('Waiting at the bell'), status: 'pending' }, 'editor')
    await page.goto('/admin')
    const bell = page.getByRole('banner').getByRole('button', { name: /^Approvals and messages, \d+ to approve/ })
    await bell.click()
    const panel = page.getByRole('region', { name: 'Waiting for you' })
    await expect(panel.getByRole('heading', { name: /^To approve/ })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
    await expect(bell).toBeFocused()

    await bell.click()
    await page.getByRole('heading', { level: 1 }).click()
    await expect(panel).toHaveCount(0)

    // The newest is listed first, so the one just added is among those shown.
    await bell.press('Enter')
    await panel.getByRole('link', { name: new RegExp(item.title) }).click()
    await expect(page).toHaveURL(`/admin/content/${item.id}`)
  })

  test('work in review can be sent back to its writer', async ({ page, call }) => {
    const item = await addContent(call, { title: unique('Needs another look'), status: 'pending' }, 'editor')
    await page.goto(`/admin/content/${item.id}`)
    await chooseAction(page, 'Move to draft')
    await expect(toast(page, 'Moved to draft')).toBeVisible()
    const saved = await (await call('editor', 'GET', `/admin/content/${item.id}`)).json()
    expect(saved.status).toBe('draft')
  })
})

test('the CMS sends visitors to sign in, then on to the page they wanted', async ({ page }) => {
  await page.goto('/admin/messages')
  await expect(page).toHaveURL(`/admin/login?next=${encodeURIComponent('/admin/messages')}`)
})

test.describe('with the wrong password', () => {
  test.use({ refusals: [/^POST \/api\/auth\/login 401$/] })

  test('signing in is refused in plain words', async ({ page }) => {
    await page.goto('/admin/login')
    await page.getByLabel('Email').fill('admin@e2e.test')
    await page.getByLabel('Password', { exact: true }).fill('not-the-password')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByText('That email and password do not match.')).toBeVisible()
    await expect(page).toHaveURL('/admin/login')
  })
})

test('the API refuses what a role may not do', async ({ call }) => {
  const draft = await addContent(call, { title: unique('Not yours to publish') }, 'editor')
  const live = await addContent(call, { title: unique('Already live'), status: 'published' })
  const forbidden = {
    editor: [
      ['PUT', `/content/${draft.id}`, { status: 'published' }],
      ['PUT', `/content/${draft.id}`, { status: 'scheduled', scheduled_for: '2090-01-01T00:00:00Z' }],
      ['PUT', `/content/${live.id}`, { title: 'Changed' }],
      ['POST', '/content', { type: 'story', title: 'Straight to live', status: 'published' }],
      ['POST', '/admin/content/bulk', { ids: [draft.id], action: 'publish' }],
      ['DELETE', `/content/${draft.id}`],
      ['POST', '/categories', { name: 'Mine' }],
      ['DELETE', `/media/${NOBODY}`],
      ['GET', '/submissions'],
      ['GET', '/submissions/export.csv'],
      ['GET', '/subscribers'],
      ['POST', '/comms/send-email', {}],
      ['GET', '/team'],
      ['GET', '/admin/settings'],
      ['PUT', '/site-settings', { key: 'notice', value: { enabled: false, text: '' } }],
    ],
    admin: [
      ['POST', '/team', {}],
      ['PATCH', `/team/${NOBODY}`, { role: 'admin' }],
      ['DELETE', `/team/${NOBODY}`],
    ],
  } as const

  for (const role of ['editor', 'admin'] as const) {
    for (const [method, path, data] of forbidden[role]) {
      const refused = await call(role, method, path, data)
      expect.soft(refused.status(), `${role}: ${method} ${path}`).toBe(403)
      const anonymous = await call(null, method, path, data)
      expect.soft(anonymous.status(), `nobody: ${method} ${path}`).toBe(401)
    }
  }
  const after = await (await call('admin', 'GET', `/admin/content/${draft.id}`)).json()
  expect(after.status).toBe('draft')
  expect((await call(null, 'GET', `/content/${draft.slug}`)).status()).toBe(404)
})
