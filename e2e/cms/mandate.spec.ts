import type { Locator } from '@playwright/test'
import { chooseAction, openActions, openSettings, saveSettings, toast } from '../support/cms'
import { visit } from '../support/pages'
import { expect, test, unique } from '../support/test'

/**
 * The owner's acceptance checks: change something in the CMS, see it on the public page after one
 * reload, put the original back and see that too.
 */
const MARK = 'CMSTEST'

/** Adds the marker to what a field already says. */
async function mark(field: Locator, marker = MARK) {
  await expect(field).not.toHaveValue('')
  await field.fill(`${await field.inputValue()} ${marker}`)
}

/** Types the marker at the start of a rich text. */
async function markText(editor: Locator) {
  await editor.press('ControlOrMeta+a')
  await editor.press('ArrowLeft')
  await editor.pressSequentially(`${MARK} `)
  await expect(editor).toContainText(`${MARK} `)
}

test.use({ role: 'admin' })

test.describe('settings', () => {
  // They restore the settings they change, so they take turns.
  test.describe.configure({ mode: 'default' })

  const KEYS = ['brand', 'hero', 'rhythm', 'story', 'navigation', 'seo'] as const
  let before: Record<string, unknown>
  let restore: () => Promise<void>
  test.beforeEach(async ({ call }) => {
    before = await (await call('admin', 'GET', '/admin/settings')).json()
    restore = async () => {
      for (const key of KEYS) expect((await call('admin', 'PUT', '/site-settings', { key, value: before[key] })).status()).toBe(200)
    }
  })
  test.afterEach(() => restore())

  test('the full name shows in the header, the footer and the tab title', async ({ page, openAs }) => {
    const name = 'Real African Union – The Pan-African Mandate'
    const visitor = await openAs(null)
    const seen = async (words: string) => {
      await visit(visitor, '/')
      await expect(visitor.getByRole('banner').getByText(words, { exact: true }).filter({ visible: true })).toBeVisible()
      await expect(visitor.getByRole('contentinfo').getByText(words, { exact: true })).toBeVisible()
      await expect(visitor).toHaveTitle(`RAU-PAM | ${words}`)
    }
    await seen(name)

    await openSettings(page, 'brand')
    await mark(page.getByLabel('Full name'))
    await saveSettings(page, 'brand')
    // The tab title of the home page is a field of its own, because it is also what search engines show.
    await openSettings(page, 'seo')
    await mark(page.getByLabel('Title', { exact: true }).first())
    await saveSettings(page, 'search and sharing')
    await seen(`${name} ${MARK}`)

    await restore()
    await seen(name)
  })

  test('the home opening: headline, introduction, mission line and both buttons', async ({ page, openAs }) => {
    const visitor = await openAs(null)
    const main = visitor.getByRole('main')
    const seen = async (end: string) => {
      await visit(visitor, '/')
      // Words are kept whole at their hyphens by a character nobody sees.
      const text = async () => (await main.innerText()).replaceAll('\u2060', '')
      await expect(visitor.getByRole('heading', { level: 1 })).toHaveText(`Building the institutions that will outlive us.${end}`)
      await expect.poll(text).toContain(`into a working architecture of cooperation.${end}\n`)
      await expect.poll(text).toContain(`and unity as our horizon.${end}\n`)
    }
    const button = (name: string) => main.getByRole('link', { name, exact: true }).first()
    await seen('')
    await expect(button('Explore the 12 pillars')).toHaveAttribute('href', '/work')
    await expect(button('Join a chapter')).toHaveAttribute('href', '/join?path=chapter')

    await page.goto('/admin')
    await page.getByRole('navigation', { name: 'CMS' }).getByRole('link', { name: 'Settings' }).click()
    await page.getByRole('navigation', { name: 'Settings sections' }).getByRole('button', { name: 'Home opening' }).click()
    const headline = page.getByLabel('Headline')
    const original = await headline.inputValue()
    await headline.fill('')
    await page.getByRole('button', { name: 'Save home opening' }).click()
    await expect(headline).toHaveAttribute('aria-invalid', 'true')
    await headline.fill(`${original} ${MARK}`)
    for (const label of ['Introduction', 'Mission line', 'First button', 'Second button']) await mark(page.getByLabel(label, { exact: true }))
    await page.getByLabel('First button goes to').selectOption('Our work: training')
    await page.getByLabel('Second button goes to').selectOption('Constitution')
    await saveSettings(page, 'home opening')

    await seen(` ${MARK}`)
    await expect(button(`Explore the 12 pillars ${MARK}`)).toHaveAttribute('href', '/work?tab=training')
    await expect(button(`Join a chapter ${MARK}`)).toHaveAttribute('href', '/constitution')

    await restore()
    await seen('')
    await expect(button('Join a chapter')).toHaveAttribute('href', '/join?path=chapter')
  })

  test('the mark on the current quarter moves with the setting, on a page that is already open too', async ({ page, openAs }) => {
    const visitor = await openAs(null)
    const current = visitor.getByRole('region', { name: 'The annual rhythm' }).locator('li[aria-current=step]')
    await openSettings(page, 'rhythm')
    for (const quarter of ['Q2', 'Q4'] as const) {
      await page.getByRole('radio', { name: quarter }).check({ force: true })
      await saveSettings(page, 'annual rhythm')
      await visit(visitor, '/')
      await expect(current).toHaveCount(1)
      await expect(current).toContainText(quarter)
      await expect(current).toContainText('This quarter')
    }

    await restore()
    // Coming back to a page that was left open is enough to see what changed.
    await visitor.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(current).toHaveCount(0)
    await visit(visitor, '/')
    await expect(current).toHaveCount(0)
  })

  test('the About page: the mandate, a stage, a safeguard and a leadership role', async ({ page, openAs }) => {
    const visitor = await openAs(null)
    const part = (name: string) => visitor.getByRole('main').getByRole('region', { name, exact: true })
    const parts = ['Our mandate', 'Leadership pipeline', 'Safeguards', 'Leadership']
    await visit(visitor, '/about')
    await expect(part('Leadership pipeline').getByText(/^Stage \d$/)).toHaveCount(5)
    for (const name of parts) await expect(part(name)).not.toContainText(MARK)

    await openSettings(page, 'story')
    await markText(page.getByRole('textbox', { name: 'Introduction' }))
    const entry = (title: string) => page.locator('details').filter({ has: page.locator('summary', { hasText: title }) })
    await entry('Stage 2:').locator('summary').click()
    await mark(entry('Stage 2:').getByLabel('Name'))
    await mark(page.getByLabel('Safeguard 2'))
    await entry('Chair, Continental Council').locator('summary').click()
    // The title of the entry follows its role, so the field is found by its place from here on.
    await mark(page.locator('details[open]').getByLabel('Role'))
    await saveSettings(page, 'about page')

    await visit(visitor, '/about')
    await expect(part('Our mandate')).toContainText(`${MARK} RAU-`)
    await expect(part('Leadership pipeline').getByRole('heading', { name: `Technical & Professional Competence ${MARK}` })).toBeVisible()
    await expect(part('Safeguards').getByText(`Term limits ${MARK}`)).toBeVisible()
    await expect(part('Leadership').getByText(`Chair ${MARK}`)).toBeVisible()

    await restore()
    await visit(visitor, '/about')
    for (const name of parts) await expect(part(name)).not.toContainText(MARK)
  })

  test('the menu can link any published page', async ({ page, openAs }) => {
    const visitor = await openAs(null)
    await openSettings(page, 'navigation')
    const links = (before.navigation as { items: unknown[] }).items.length
    await page.getByRole('button', { name: 'Add a link' }).click()
    await page.getByLabel('Label', { exact: true }).nth(links).fill(MARK)
    await page.getByLabel('Goes to', { exact: true }).nth(links).selectOption('About this site')
    await saveSettings(page, 'navigation')

    await visitor.setViewportSize({ width: 375, height: 780 })
    await visit(visitor, '/')
    await visitor.getByRole('button', { name: 'Open menu' }).click()
    await visitor.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: MARK }).click()
    await expect(visitor).toHaveURL('/about-this-site')
    await restore()
    await visit(visitor, '/')
    await expect(visitor.getByRole('contentinfo').getByRole('link', { name: MARK })).toHaveCount(0)
  })
})

test('the four fields of a pillar change on the home page, on Our work and on its own page', async ({ page, call, openAs }) => {
  const stored = await (await call('admin', 'GET', '/admin/content?type=pillar&q=Food')).json()
  const { id, slug, details } = stored.items[0]
  const visitor = await openAs(null)
  const onHome = visitor.getByRole('region', { name: '12 foundational pillars' }).getByRole('link', { name: /Food & Land Systems/ })
  /** How many of the marked fields each page shows. */
  const seen = async (home: number, work: number) => {
    await visit(visitor, '/')
    await expect(onHome.getByText(MARK)).toHaveCount(home)
    await visit(visitor, '/work')
    await expect(visitor.locator(`li#${slug}`).getByText(MARK)).toHaveCount(work)
    await visit(visitor, `/work/pillars/${slug}`)
    await expect(visitor.getByRole('article').getByText(MARK)).toHaveCount(work)
  }
  await seen(0, 0)
  try {
    await page.goto('/admin/content?type=pillar')
    await page.getByRole('link', { name: 'Food & Land Systems' }).click()
    for (const label of ['Mission', 'Structure 4', 'Deployment', 'Output metric']) await mark(page.getByLabel(label, { exact: true }))
    await page.getByRole('button', { name: 'Publish changes' }).click()
    await expect(toast(page, 'Changes published')).toBeVisible()
    await seen(1, 4)
  } finally {
    expect((await call('admin', 'PUT', `/content/${id}`, { details })).status()).toBe(200)
  }
  await seen(0, 0)
})

/** One of each of the smaller kinds: the field that is changed, and the pages that show it. */
const SMALLER = [
  { kind: 'engine', title: 'Ideology production', field: 'Success metric', pages: ['/', '/work?tab=training'] },
  { kind: 'economic_layer', title: 'Venture studio', field: 'Description', pages: ['/work?tab=economy'] },
  { kind: 'decade', title: 'Food systems, digital services, leadership education', field: 'Sector 2', pages: ['/work?tab=economy'] },
  { kind: 'module', title: 'Technical & Future Skills', field: 'Line 1', pages: ['/work?tab=training'] },
  { kind: 'ritual', title: 'The Service Year', field: 'Description', pages: ['/work?tab=rituals'] },
] as const

for (const { kind, title, field, pages } of SMALLER) {
  test(`an edited ${kind.replace('_', ' ')} shows on the site`, async ({ page, call, openAs }) => {
    const { items } = await (await call('admin', 'GET', `/admin/content?type=${kind}&limit=50`)).json()
    const item = items.find((each: { title: string }) => each.title.toLowerCase() === title.toLowerCase())
    expect(item, `“${title}” among ${items.map((each: { title: string }) => each.title).join('; ')}`).toBeTruthy()
    const visitor = await openAs(null)
    // Its own marker, because some of these share a page and are tested at the same time.
    const marker = unique(MARK)
    const seen = async (count: number) => {
      for (const path of pages) {
        await visit(visitor, path)
        await expect(visitor.getByRole('main').getByText(marker)).toHaveCount(count)
      }
    }
    try {
      await page.goto(`/admin/content/${item.id}`)
      await mark(page.getByLabel(field, { exact: true }), marker)
      await page.getByRole('button', { name: 'Publish changes' }).click()
      await expect(toast(page, 'Changes published')).toBeVisible()
      await seen(1)
    } finally {
      expect((await call('admin', 'PUT', `/content/${item.id}`, { summary: item.summary, details: item.details })).status()).toBe(200)
    }
    await seen(0)
  })
}

test('an edit to the Constitution shows, and leaves the rest of the preamble word for word', async ({ page, call, openAs }) => {
  const { id, body } = await (await call(null, 'GET', '/content/constitution')).json()
  const visitor = await openAs(null)
  const words = async () => {
    await visit(visitor, '/constitution')
    // Until the renderer arrives, the page holds the words without their headings and lists.
    await expect(visitor.getByRole('main').getByRole('heading', { name: /PREAMBLE$/ })).toBeVisible()
    return (await visitor.getByRole('main').innerText()).replace(/Last updated .*/, '').replace(/\s+/g, ' ')
  }
  const original = await words()
  expect(original).toContain('PREAMBLE')
  try {
    await page.goto('/admin/content?type=page')
    await page.getByRole('link', { name: 'Constitution', exact: true }).click()
    await markText(page.getByRole('textbox', { name: 'Body' }))
    await page.getByRole('button', { name: 'Publish changes' }).click()
    await expect(toast(page, 'Changes published')).toBeVisible()
    expect(await words()).toBe(original.replace('PREAMBLE', `${MARK} PREAMBLE`))
    const edited = await (await call(null, 'GET', '/content/constitution')).json()
    expect(edited.body, 'the text as stored').toBe(body.replace('PREAMBLE', `${MARK} PREAMBLE`))
  } finally {
    expect((await call('admin', 'PUT', `/content/${id}`, { body })).status()).toBe(200)
  }
  expect(await words()).toBe(original)
})

test.describe('programmes', () => {
  test.use({ refusals: [/^GET \/api\/content\/[\w-]+ 404$/] })

  test('a programme is created under a pillar, published, filtered, unpublished and archived', async ({ page, call, openAs }) => {
    test.slow()
    const title = unique('School garden')
    const visitor = await openAs(null)
    const row = visitor.getByRole('main').getByRole('link', { name: new RegExp(title) })
    const live = async (count: number) => {
      await visit(visitor, '/programmes')
      await expect(visitor.getByRole('link', { name: /Leadership Academy/ })).toBeVisible()
      await expect(row).toHaveCount(count)
    }

    await page.goto('/admin/content?type=initiative')
    await page.getByRole('link', { name: 'New programme' }).click()
    await page.getByLabel('Title', { exact: true }).fill(title)
    await page.getByLabel('Summary').fill('A demonstration garden kept by pupils.')
    await page.getByLabel('Pillar', { exact: true }).selectOption('9. Health & Bio-Sovereignty')
    await page.getByLabel('Chapter level').selectOption('High school')
    await page.getByRole('button', { name: 'Save draft' }).click()
    await expect(toast(page, 'Draft saved')).toBeVisible()
    await expect(page).toHaveURL(/\/admin\/content\/[0-9a-f-]{36}$/)
    const id = new URL(page.url()).pathname.split('/').pop()!
    await live(0)

    await page.getByRole('button', { name: 'Publish', exact: true }).click()
    await expect(page.getByText(`“${title}” is live.`)).toBeVisible()
    await live(1)
    await expect(row).toContainText('High school')

    const filter = visitor.getByRole('navigation', { name: 'Pillar' })
    await filter.getByRole('link', { name: /Health & Bio-Sovereignty/ }).click()
    await expect(visitor).toHaveURL('/programmes?pillar=health-bio-sovereignty')
    await expect(row).toBeVisible()
    await expect(visitor.getByRole('main').getByRole('listitem').getByRole('heading')).toHaveCount(1)
    await filter.getByRole('link', { name: /Food & Land Systems/ }).click()
    await expect(visitor.getByRole('link', { name: /Campus food security brigades/ })).toBeVisible()
    await expect(row).toHaveCount(0)
    await visit(visitor, '/work/pillars/health-bio-sovereignty')
    await expect(row).toBeVisible()

    await chooseAction(page, 'Unpublish')
    await page.getByRole('dialog', { name: 'Take this off the site?' }).getByRole('button', { name: 'Unpublish' }).click()
    await expect(toast(page, /Taken off the site/)).toBeVisible()
    await live(0)
    await visit(visitor, `/programmes/${title.toLowerCase().replaceAll(' ', '-')}`)
    await expect(visitor.getByRole('heading', { level: 1 })).toHaveAccessibleName(/This page fell apart/)

    await page.goto('/admin/content?type=initiative')
    const actions = await openActions(page, title)
    await actions.getByRole('menuitem', { name: 'Archive' }).click()
    await expect(toast(page, `“${title}” archived`)).toBeVisible()
    await page.goto('/admin/content?type=initiative&status=archived')
    await expect(page.getByRole('link', { name: title })).toBeVisible()
    await live(0)
    expect((await call('admin', 'DELETE', `/content/${id}`)).status()).toBe(204)
  })
})

test('the flagship flag decides which publication stands on top', async ({ page, call, openAs }) => {
  const title = unique('Report on roads')
  const { id: report } = await (await call(null, 'GET', '/content/state-of-africa-report')).json()
  const visitor = await openAs(null)
  /** The flagship is the first title on Publications, and leads the newest on the home page. */
  const top = async (expected: string) => {
    await visit(visitor, '/publications')
    await expect(visitor.getByRole('main').getByRole('heading', { level: 2 }).first()).toHaveText(expected)
    await expect(visitor.getByRole('main').getByText('Flagship', { exact: true })).toHaveCount(1)
    await visit(visitor, '/')
    await expect(visitor.getByRole('region', { name: 'Latest publications' }).getByRole('heading', { level: 3 }).first()).toHaveText(expected)
  }
  await top('State of Africa Report')

  let id: string | undefined
  try {
    await page.goto('/admin/content/new?type=story')
    await page.getByLabel('Title', { exact: true }).fill(title)
    await page.getByLabel('Type', { exact: true }).selectOption('Policy blueprint')
    await page.getByRole('switch', { name: 'Flagship' }).click()
    await expect(page.getByText('When this is published, it takes over from “State of Africa Report”')).toBeVisible()
    await page.getByRole('button', { name: 'Save draft' }).click()
    await expect(toast(page, 'Draft saved')).toBeVisible()
    await expect(page).toHaveURL(/\/admin\/content\/[0-9a-f-]{36}$/)
    id = new URL(page.url()).pathname.split('/').pop()
    // A draft cannot take the place of what visitors see.
    await top('State of Africa Report')

    await page.getByRole('button', { name: 'Publish', exact: true }).click()
    await expect(page.getByText(`“${title}” is live.`)).toBeVisible()
    await top(title)
    await visit(visitor, '/publications?type=policy_blueprint')
    await expect(visitor.getByRole('heading', { level: 2, name: title })).toBeVisible()

    // Handed back in the CMS, the same way.
    await page.goto(`/admin/content/${report}`)
    await page.getByRole('switch', { name: 'Flagship' }).click()
    await page.getByRole('button', { name: 'Publish changes' }).click()
    await expect(toast(page, 'Changes published')).toBeVisible()
  } finally {
    if (id) await call('admin', 'DELETE', `/content/${id}`)
    await call('admin', 'PUT', `/content/${report}`, { details: { flagship: true } })
  }
  await top('State of Africa Report')
})

test('a chapter added in the CMS can be found on the join page', async ({ page, call, openAs }) => {
  const [campus, national] = [unique('Legon chapter'), unique('Kenya chapter')]
  const visitor = await openAs(null)
  const finder = visitor.getByRole('region', { name: 'Find a chapter' })
  await visit(visitor, '/join')
  await expect(finder.getByText('Chapters will be listed here as they register.')).toBeVisible()

  const made: string[] = []
  const add = async (title: string, level: string, country: string, email: string) => {
    await page.goto('/admin/content?type=chapter')
    // An empty list offers its own link as well.
    await page.getByRole('link', { name: 'New chapter' }).click()
    await page.getByLabel('Title', { exact: true }).fill(title)
    await page.getByLabel('Type', { exact: true }).selectOption(level)
    await page.getByLabel('Country').fill(country)
    await page.getByLabel('Contact email').fill(email)
    await page.getByRole('button', { name: 'Publish', exact: true }).click()
    await expect(page.getByText(`“${title}” is live.`)).toBeVisible()
    await expect(page).toHaveURL(/\/admin\/content\/[0-9a-f-]{36}$/)
    made.push(new URL(page.url()).pathname.split('/').pop()!)
  }
  try {
    await add(campus, 'Campus', 'Ghana', 'legon@example.com')
    await visit(visitor, '/join')
    await expect(finder.getByRole('heading', { level: 3, name: campus })).toBeVisible()
    await expect(finder).toContainText('Campus · Ghana')
    await expect(finder.getByRole('link', { name: /legon@example\.com/ })).toHaveAttribute('href', 'mailto:legon@example.com')

    await add(national, 'National', 'Kenya', '')
    await visit(visitor, '/join')
    await finder.getByRole('button', { name: /^National/ }).click()
    await expect(finder.getByRole('heading', { level: 3 })).toHaveText([national])
    await finder.getByLabel('Country').selectOption('Ghana')
    await expect(finder.getByText('No chapter matches these filters yet.')).toBeVisible()
    await finder.getByRole('button', { name: 'Show every chapter' }).click()
    await expect(finder.getByRole('heading', { level: 3 })).toHaveCount(2)
  } finally {
    for (const id of made) await call('admin', 'DELETE', `/content/${id}`)
  }
  await visit(visitor, '/join')
  await expect(finder.getByText('Chapters will be listed here as they register.')).toBeVisible()
})
