import type { FrameLocator, Locator, Page } from '@playwright/test'
import { addContent } from '../support/cms'
import { visit } from '../support/pages'
import { expect, test, unique } from '../support/test'

/** One of each kind with every field filled in, and where each piece of it has to be read on the site. */
interface Case {
  kind: string
  /** Every text ends in the mark, so nothing else on the page can be taken for it. */
  fields: (mark: string) => Record<string, unknown>
  /** What each page shows of it. `{slug}` is the item's address. */
  shows: Record<string, string[]>
}

const picture = { image_url: '/images/derived/detail-hands.webp' }
const media_url = 'https://example.org/film.html'

const CASES: Case[] = [
  {
    kind: 'pillar',
    fields: (m) => ({ summary: `Summary${m}`, body: `Body${m}`, ...picture, image_alt: `Picture${m}`, details: { number: 12, mission: `Mission${m}`, structures: [`Structure${m}`], deployment: `Deployment${m}`, metric: `Metric${m}` } }),
    shows: {
      '/': ['Summary'],
      '/work?tab=pillars': ['Mission', 'Structure', 'Deployment', 'Metric', '=Sample'],
      '/work/pillars/{slug}': ['Mission', 'Structure', 'Deployment', 'Metric', 'Body', 'Picture', '=Sample'],
    },
  },
  {
    kind: 'engine',
    fields: (m) => ({ summary: `Summary${m}`, details: { purpose: `Purpose${m}`, institutions: [`Institution${m}`], outputs: [`Output${m}`], metric: `Metric${m}` } }),
    shows: { '/work?tab=training': ['Purpose', 'Summary', 'Institution', 'Output', 'Metric', '=Sample'] },
  },
  { kind: 'economic_layer', fields: (m) => ({ summary: `Summary${m}` }), shows: { '/work?tab=economy': ['Summary', '=Sample'] } },
  {
    kind: 'decade',
    fields: (m) => ({ summary: `Summary${m}`, details: { decade: `Decade${m}`, sectors: [`Sector${m}`] } }),
    shows: { '/work?tab=economy': ['Summary', 'Decade', 'Sector', '=Sample'] },
  },
  {
    kind: 'module',
    fields: (m) => ({ summary: `Summary${m}`, details: { purpose: `Purpose${m}`, contents: [`Line${m}`] } }),
    shows: { '/work?tab=training': ['Summary', 'Purpose', 'Line', '=Sample'] },
  },
  { kind: 'ritual', fields: (m) => ({ summary: `Summary${m}` }), shows: { '/work?tab=rituals': ['Summary', '=Sample'] } },
  { kind: 'canon', fields: (m) => ({ summary: `Summary${m}`, media_url: '/uploads/a.pdf' }), shows: { '/library?tab=canon': ['Summary', '=Read the PDF', '=Sample'] } },
  {
    kind: 'chapter',
    fields: (m) => ({ summary: `Summary${m}`, details: { level: 'campus', country: `Country${m}`, contact_email: 'legon@example.com' } }),
    shows: { '/join': ['Summary', 'Country', '=Campus', '=legon@example.com', '=Sample'] },
  },
  {
    kind: 'initiative',
    fields: (m) => ({ summary: `Summary${m}`, body: `Body${m}`, location: `Place${m}`, event_date: '2027-03-04T15:30:00Z', ...picture, image_alt: `Picture${m}`, media_url, details: { level: 'campus' } }),
    shows: {
      '/programmes': ['Summary', 'Place', '=15:30', 'Picture', '=Campus', '=Sample'],
      '/programmes/{slug}': ['Summary', 'Body', 'Place', '=15:30', 'Picture', '=example.org', '=Campus', '=Sample'],
    },
  },
  {
    kind: 'story',
    fields: (m) => ({ summary: `Summary${m}`, body: `Body${m}`, ...picture, image_alt: `Picture${m}`, media_url, details: { kind: 'position_paper' } }),
    shows: {
      '/publications': ['Summary', 'Picture', '=Position paper', '=Sample'],
      '/publications/{slug}': ['Summary', 'Body', 'Picture', '=example.org', '=Position paper', 'Category', 'Tag', '=Sample'],
    },
  },
  {
    kind: 'gallery',
    fields: (m) => ({ summary: `Summary${m}`, body: `Body${m}`, ...picture, image_alt: `Picture${m}`, media_url, details: { collection: 'field' } }),
    shows: {
      '/library?tab=field': ['Picture', 'Category', '=Sample'],
      '/library/{slug}': ['Summary', 'Body', 'Picture', '=example.org', 'Category', 'Tag', '=Sample'],
    },
  },
  {
    kind: 'page',
    fields: (m) => ({ summary: `Summary${m}`, body: `Body${m}`, ...picture, image_alt: `Picture${m}`, media_url }),
    shows: { '/{slug}': ['Summary', 'Body', 'Picture', '=example.org', 'Category', 'Tag', '=Sample'] },
  },
]
const WITH_TERMS = ['story', 'gallery', 'page']

/** Which of the words are not in this part of the page. `=` stands before words that carry no mark. */
async function missingFrom(scope: Locator, words: string[], mark: string) {
  const missing: string[] = []
  for (const word of words) {
    const text = word.startsWith('=') ? word.slice(1) : word + mark
    const found = word === 'Picture' ? scope.getByRole('img', { name: text }) : scope.getByText(text)
    const there = await found.first().waitFor({ state: 'attached', timeout: 2500 }).then(() => true, () => false)
    if (!there) missing.push(word)
  }
  return missing
}

/** An item's own entry on a page that lists several. */
const entryIn = (page: Page | FrameLocator, slug: string) => page.locator(`li[id="${slug}"], section[id="${slug}"], li:has(> div > a[href$="/${slug}"])`)

test.use({ role: 'admin', refusals: [/^GET \/api\/content\/[\w-]+ 404$/] })

for (const { kind, fields, shows } of CASES) {
  test(`every field of a ${kind.replace('_', ' ')} shows on the site, and leaves with it`, async ({ call, openAs }) => {
    test.slow()
    const mark = unique('Q').replace(' ', '')
    const title = `Title ${mark}`
    const terms: string[] = []
    if (WITH_TERMS.includes(kind))
      for (const [path, name] of [['/categories', `Category${mark}`], ['/tags', `Tag${mark}`]] as const) {
        const reply = await call('admin', 'POST', path, { name })
        expect(reply.status()).toBe(201)
        terms.push(`${path}/${(await reply.json()).id}`)
      }
    const ids = terms.map((path) => path.split('/').pop())
    const item = await addContent(call, { type: kind, title, is_sample: true, ...fields(mark), ...(ids.length && { category_ids: [ids[0]], tag_ids: [ids[1]] }) })
    const set = async (status: string) => expect((await call('admin', 'PUT', `/content/${item.id}`, { status })).status()).toBe(200)
    try {
      const visitor = await openAs(null)
      const main = visitor.locator('main')
      const missing: string[] = []
      await set('published')
      for (const [address, words] of Object.entries(shows)) {
        await visit(visitor, address.replace('{slug}', item.slug))
        await expect(main.getByText(title).or(visitor.getByRole('dialog', { name: title })).first(), address).toBeVisible()
        // In a list only its own entry counts, because others may be samples too.
        const own = entryIn(visitor, item.slug)
        const scope = !address.includes('{slug}') && (await own.count()) ? own.first() : main
        // Pictures in lists are only fetched as they come near the window.
        if (scope !== main) await scope.scrollIntoViewIfNeeded()
        const gone = await missingFrom(scope, words, mark)
        if (gone.length) missing.push(`${address}: ${gone.join(', ')}`)
      }
      for (const status of ['draft', 'archived']) {
        await set(status)
        for (const address of Object.keys(shows)) {
          await visit(visitor, address.replace('{slug}', item.slug))
          await expect(main.getByText(mark), `${address} while ${status}`).toHaveCount(0)
        }
      }
      expect(missing, 'saved in the CMS, but not on the page').toEqual([])
    } finally {
      await call('admin', 'DELETE', `/content/${item.id}`)
      for (const path of terms) await call('admin', 'DELETE', path)
    }
  })
}

for (const { kind, fields, shows } of CASES) {
  test(`the preview of ${/^[aei]/.test(kind) ? 'an' : 'a'} ${kind.replace('_', ' ')} is what visitors get`, async ({ page, call, openAs }) => {
    test.slow()
    const mark = unique('P').replace(' ', '')
    const item = await addContent(call, { type: kind, title: `Title ${mark}`, is_sample: true, sort_order: 15, ...fields(mark) })
    const [address, all] = Object.entries(shows).at(-1)!
    const words = all.filter((word) => !['Category', 'Tag'].includes(word))
    const place = async (at: Page | FrameLocator) => {
      const own = entryIn(at, item.slug)
      return !address.includes('{slug}') ? own.first() : at.getByRole('dialog').or(at.locator('main')).last()
    }
    const read = async (at: Page | FrameLocator) => (await (await place(at)).innerText()).replace(/\s+/g, ' ')
    try {
      await page.goto(`/admin/content/${item.id}`)
      await page.getByRole('button', { name: 'Preview' }).click()
      const frame = page.frameLocator('iframe[title="How this will look on the site"]')
      for (const device of ['Phone', 'Desktop']) {
        await page.getByRole('button', { name: device, exact: true }).click()
        await expect(frame.locator('main').getByText(`Title ${mark}`).first()).toBeInViewport()
        expect(await missingFrom(await place(frame), words, mark), `${device} preview`).toEqual([])
      }
      const typed = await read(frame)
      const saved = await page.context().newPage()
      await saved.goto(`/preview/${item.id}`)
      await expect(saved.locator('main').getByText(`Title ${mark}`).first()).toBeInViewport()
      await expect(saved.getByRole('complementary', { name: 'Preview' })).toContainText('This is a draft')
      await expect.poll(() => read(saved)).toBe(typed)

      expect((await call('admin', 'PUT', `/content/${item.id}`, { status: 'published' })).status()).toBe(200)
      const visitor = await openAs(null)
      await visit(visitor, address.replace('{slug}', item.slug))
      await expect(await place(visitor)).toContainText(mark)
      // A library item opens in a window on the site, with its own buttons around the same work.
      if (kind === 'gallery') expect(await missingFrom(await place(visitor), words, mark)).toEqual([])
      else await expect.poll(() => read(visitor)).toBe(typed)
    } finally {
      await call('admin', 'DELETE', `/content/${item.id}`)
    }
  })
}

test('the engines stay on the Training tab when no module is published', async ({ openAs }) => {
  const visitor = await openAs(null)
  await visitor.route(/\/api\/content\?type=module/, (route) => route.fulfill({ json: { items: [], count: 0 } }))
  await visit(visitor, '/work?tab=training')
  await expect(visitor.getByRole('heading', { name: 'Ideology production' })).toBeVisible()
  await expect(visitor.getByRole('heading', { name: 'Four training modules' })).toHaveCount(0)
})

for (const { type, list, details } of [
  { type: 'story', list: '/publications', details: { kind: 'policy_blueprint' } },
  { type: 'gallery', list: '/library?tab=field', details: { collection: 'field' } },
]) {
  test(`visitors can filter ${list} by category`, async ({ call, openAs }) => {
    const names = [unique('Rivers'), unique('Roads')]
    const [rivers, roads] = await Promise.all(names.map(async (name) => (await call('admin', 'POST', '/categories', { name })).json()))
    const items = await Promise.all(
      [rivers, roads].map(({ id, name }) => addContent(call, { type, details, title: `About ${name}`, category_ids: [id], ...picture, image_alt: `About ${name}`, status: 'published' })),
    )
    const visitor = await openAs(null)
    const entry = (name: string) => visitor.locator(`main a[href*="${items[names.indexOf(name)]!.slug}"]`)
    const filter = visitor.getByRole('navigation', { name: 'Category' })
    try {
      await visit(visitor, list)
      for (const name of names) await expect(entry(name).first()).toBeAttached()
      await filter.getByRole('link', { name: new RegExp(`^${names[0]}`) }).click()
      await expect(visitor).toHaveURL(new RegExp(`category=${rivers.slug}`))
      await expect(entry(names[0]!).first()).toBeAttached()
      await expect(entry(names[1]!)).toHaveCount(0)
      await filter.getByRole('link', { name: /^All/ }).click()
      await expect(entry(names[1]!).first()).toBeAttached()
      // Taken off the item, or gone with it, a category is no longer offered.
      await call('admin', 'PUT', `/content/${items[0]!.id}`, { status: 'draft' })
      await visit(visitor, list)
      await expect(entry(names[1]!).first()).toBeAttached()
      await expect(filter.getByRole('link', { name: new RegExp(names[0]!) })).toHaveCount(0)
    } finally {
      for (const { id } of items) await call('admin', 'DELETE', `/content/${id}`)
      for (const { id } of [rivers, roads]) await call('admin', 'DELETE', `/categories/${id}`)
    }
  })
}
