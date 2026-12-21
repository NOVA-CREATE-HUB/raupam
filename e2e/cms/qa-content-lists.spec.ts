import type { Page } from '@playwright/test'
import { addContent, chooseAction, openActions, toast } from '../support/cms'
import { visit } from '../support/pages'
import { expect, test } from '../support/own'
import { unique } from '../support/test'

/**
 * The content lists and the life of an item, worked through the CMS as staff use it. Every test has its own server,
 * because moving items and acting on many at once changes the whole of a list.
 */
test.use({ role: 'admin', refusals: [/^GET \/api\/content\/[\w-]+ 404$/] })

/** Each kind, what has to be filled in before it can be published, and where a visitor finds it. */
const KINDS: { kind: string; list: string; fill?: (page: Page) => Promise<void>; site: (slug: string) => string }[] = [
  { kind: 'page', list: 'Pages', site: (slug) => `/${slug}` },
  { kind: 'initiative', list: 'Programmes', site: (slug) => `/programmes/${slug}` },
  { kind: 'story', list: 'Publications', site: (slug) => `/publications/${slug}` },
  { kind: 'gallery', list: 'Library', site: (slug) => `/library/${slug}` },
  { kind: 'canon', list: 'Canon Library', site: () => '/library?tab=canon' },
  { kind: 'chapter', list: 'Chapters', site: () => '/join' },
  { kind: 'pillar', list: 'Pillars', fill: (page) => page.getByRole('spinbutton', { name: 'Number' }).fill('12'), site: (slug) => `/work/pillars/${slug}` },
  { kind: 'engine', list: 'Production engines', site: () => '/work?tab=training' },
  { kind: 'economic_layer', list: 'Economic engine', site: () => '/work?tab=economy' },
  { kind: 'decade', list: 'Sector priorities', site: () => '/work?tab=economy' },
  { kind: 'module', list: 'Training modules', site: () => '/work?tab=training' },
  { kind: 'ritual', list: 'Rituals and culture', site: () => '/work?tab=rituals' },
]

for (const { kind, list, fill, site } of KINDS) {
  test(`${/^[aei]/.test(kind) ? 'an' : 'a'} ${kind.replace('_', ' ')} is written, published, scheduled, taken down, archived, copied and deleted`, async ({ page, openAs, call }) => {
    test.slow()
    const title = unique('Quiet harvest')
    const visitor = await openAs(null)
    const onSite = async (shown: boolean, why: string) => {
      const slug = new URL(page.url()).pathname.includes('/content/') ? (await page.getByLabel('Address on the site').inputValue()) : ''
      await visit(visitor, site(slug))
      const found = visitor.locator('main').getByText(title, { exact: true })
      await (shown ? expect(found.first(), why).toBeVisible() : expect(found, why).toHaveCount(0))
    }

    await page.goto(`/admin/content?type=${kind}`)
    await expect(page.getByRole('heading', { level: 1, name: list })).toBeVisible()
    await page.getByRole('link', { name: /^New / }).click()
    await page.getByRole('textbox', { name: 'Title', exact: true }).fill(title)
    await fill?.(page)
    await page.getByRole('button', { name: 'Save draft' }).click()
    await expect(toast(page, 'Draft saved')).toBeVisible()
    await onSite(false, 'a draft')

    await chooseAction(page, 'Schedule')
    await page.getByRole('dialog', { name: 'Schedule' }).getByRole('button', { name: 'Schedule' }).click()
    await expect(toast(page, /^Scheduled for/)).toBeVisible()
    await expect(page.getByText(/^Goes live on/)).toBeVisible()
    await onSite(false, 'scheduled')
    await chooseAction(page, 'Publish now')
    await expect(page.getByText(`“${title}” is live.`)).toBeVisible()
    await onSite(true, 'published')

    // The rest is done from the list.
    await page.getByRole('link', { name: list, exact: true }).first().click()
    const menu = () => openActions(page, title)
    await (await menu()).getByRole('menuitem', { name: 'Unpublish' }).click()
    await page.getByRole('dialog', { name: 'Take this off the site?' }).getByRole('button', { name: 'Unpublish' }).click()
    await expect(toast(page, `“${title}” taken off the site`)).toBeVisible()
    await (await menu()).getByRole('menuitem', { name: 'Publish now' }).click()
    await expect(page.getByText(`“${title}” is live.`)).toBeVisible()
    await (await menu()).getByRole('menuitem', { name: 'Archive' }).click()
    await page.getByRole('dialog', { name: 'Archive this?' }).getByRole('button', { name: 'Archive' }).click()
    await expect(toast(page, `“${title}” archived`)).toBeVisible()
    const row = page.getByRole('row').filter({ has: page.getByRole('link', { name: title, exact: true }) })
    await expect(row.getByText('Archived')).toBeVisible()
    const { items } = await (await call('admin', 'GET', `/admin/content?type=${kind}&q=${encodeURIComponent(title)}`)).json()
    await visit(visitor, site(items[0].slug))
    await expect(visitor.locator('main').getByText(title, { exact: true }), 'archived').toHaveCount(0)
    await (await menu()).getByRole('menuitem', { name: 'Move to draft' }).click()
    await expect(toast(page, `“${title}” moved to draft`)).toBeVisible()
    await expect(row.getByText('Draft')).toBeVisible()

    await (await menu()).getByRole('menuitem', { name: 'Duplicate' }).click()
    await expect(toast(page, 'Copy made. It is a draft until you publish it.')).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue(`${title} (copy)`)
    await chooseAction(page, 'Delete')
    await page.getByRole('dialog', { name: 'Delete this for good?' }).getByRole('button', { name: 'Delete' }).click()
    await expect(toast(page, `“${title} (copy)” deleted`)).toBeVisible()

    await page.goto(`/admin/content?type=${kind}`)
    await (await menu()).getByRole('menuitem', { name: 'Delete' }).click()
    await page.getByRole('dialog', { name: 'Delete this for good?' }).getByRole('button', { name: 'Delete' }).click()
    await expect(toast(page, `“${title}” deleted`)).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Nothing matches' })).toBeVisible()
  })
}

/** Titles in the order the API gives visitors. */
const siteOrder = async (call: Parameters<Parameters<typeof test>[2]>[0]['call'], type: string) =>
  ((await (await call(null, 'GET', `/content?type=${type}&limit=200`)).json()).items as { title: string }[]).map(({ title }) => title)

test('the order on site in the CMS is the order on the site, featured first, and its arrows keep to it', async ({ page, call }) => {
  const [first, second] = [unique('Ember'), unique('Flint')]
  await addContent(call, { type: 'initiative', title: first, sort_order: 900, is_featured: true, status: 'published' })
  await addContent(call, { type: 'initiative', title: second, sort_order: -900, status: 'published' })
  await page.goto('/admin/content?type=initiative&sort=order')
  const titles = page.getByRole('table').getByRole('row').getByRole('link')
  await expect(titles.first()).toBeVisible()
  const shown = (await titles.allTextContents()).filter((title) => !/ \(copy\)$/.test(title))
  const live = await siteOrder(call, 'initiative')
  expect(shown.filter((title) => live.includes(title))).toEqual(live)
  // The first item that is not featured cannot go above the featured ones.
  await expect(page.getByRole('button', { name: `Move ${second} up` })).toBeDisabled()
  await expect(page.getByRole('button', { name: `Move ${first} down` })).toBeDisabled()
})

test('with a search on, the arrows move items among those found and leave the rest where they are', async ({ page, call }) => {
  const word = unique('Ridge').replace(' ', '')
  const made: Awaited<ReturnType<typeof addContent>>[] = []
  for (const [title, sort_order] of [['Before one', 10], ['Before two', 20], [`${word} A`, 30], [`${word} B`, 40], [`${word} C`, 50]] as const)
    made.push(await addContent(call, { type: 'chapter', title: title.startsWith('Before') ? `${title} ${word.slice(5)}` : title, sort_order, status: 'published' }))
  const before = (await siteOrder(call, 'chapter')).filter((title) => made.some((item) => item.title === title))
  await page.goto(`/admin/content?type=chapter&sort=order&q=${word}`)
  await expect(page.getByRole('table').getByRole('link')).toHaveText([`${word} A`, `${word} B`, `${word} C`])
  await page.getByRole('button', { name: `Move ${word} C up` }).click()
  await expect(page.getByRole('table').getByRole('link')).toHaveText([`${word} A`, `${word} C`, `${word} B`])
  await page.getByRole('button', { name: `Move ${word} C up` }).click()
  await expect(page.getByRole('table').getByRole('link')).toHaveText([`${word} C`, `${word} A`, `${word} B`])
  await expect
    .poll(async () => (await siteOrder(call, 'chapter')).filter((title) => made.some((item) => item.title === title)))
    .toEqual([before[0], before[1], `${word} C`, `${word} A`, `${word} B`])
})

test('publications go by date: no order to set, in the list or the editor, and an old address with ?sort=order still opens', async ({ page }) => {
  await page.goto('/admin/content?type=story&sort=order')
  await expect(page.getByRole('table')).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Order on site' })).toHaveCount(0)
  await page.getByRole('table').getByRole('link').first().click()
  await expect(page.getByText('Publications are listed by date, the newest first. The flagship stands on top.')).toBeVisible()
  await expect(page.getByRole('spinbutton', { name: 'Order' })).toHaveCount(0)
  await page.goto('/admin/content?type=page')
  await page.getByRole('table').getByRole('link').first().click()
  await expect(page.getByRole('textbox', { name: 'Title', exact: true })).toBeVisible()
  await expect(page.getByRole('spinbutton', { name: 'Order' })).toHaveCount(0)
  await page.goto('/admin/content?sort=order')
  await expect(page.getByRole('table')).toBeVisible()
})

test('more than a hundred items are archived at once', async ({ page, call }) => {
  test.slow()
  const word = unique('Bulk').replace(' ', '')
  const made = await Promise.all(Array.from({ length: 101 }, (_, i) => addContent(call, { type: 'ritual', title: `${word} ${i}`, status: 'published' })))
  await page.goto(`/admin/content?type=ritual&sort=order&q=${word}`)
  await expect(page.getByRole('table').getByRole('link')).toHaveCount(101)
  await page.getByRole('checkbox', { name: 'Select every item on this page' }).check()
  await page.getByRole('region', { name: 'Actions for the selected items' }).getByRole('button', { name: 'Archive' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Archive (101)' }).click()
  await expect(toast(page, '101 items archived')).toBeVisible()
  expect((await siteOrder(call, 'ritual')).filter((title) => title.startsWith(word))).toEqual([])
  for (const { id } of made) await call('admin', 'DELETE', `/content/${id}`)
})

test('the list is searched, filtered, sorted and paged, and acts on what is ticked', async ({ page, call }) => {
  test.slow()
  const word = unique('Loom').replace(' ', '')
  const { id: category } = await (await call('admin', 'POST', '/categories', { name: `Kept ${word}` })).json()
  const made = await Promise.all(
    Array.from({ length: 22 }, (_, i) =>
      addContent(call, { type: 'story', title: `${word} ${String.fromCharCode(65 + i)}`, summary: i === 0 ? `Only here: needle${word}` : 'Plain.', category_ids: i < 2 ? [category] : [] }),
    ),
  )
  const titles = page.getByRole('table').getByRole('row').getByRole('link')
  await page.goto('/admin/content?type=story')

  const search = page.getByRole('searchbox', { name: 'Search titles and summaries' })
  await search.fill(`needle${word}`)
  await expect(titles).toHaveText([`${word} A`])
  await search.fill(word)
  await expect(page.getByRole('table').getByRole('caption')).toHaveText('Content, 22 items')
  await expect(titles).toHaveCount(20)

  await page.getByRole('columnheader', { name: 'Title' }).getByRole('button').click()
  await expect(titles.first()).toHaveText(`${word} A`)
  await page.getByRole('columnheader', { name: 'Title' }).getByRole('button').click()
  await expect(titles.first()).toHaveText(`${word} V`)
  await page.getByRole('navigation', { name: 'Pages' }).getByRole('button', { name: 'Next page' }).click()
  await expect(titles).toHaveText([`${word} B`, `${word} A`])
  await page.getByRole('navigation', { name: 'Pages' }).getByRole('button', { name: 'Previous page' }).click()
  await expect(titles).toHaveCount(20)

  await page.getByLabel('Category').selectOption({ label: `Kept ${word}` })
  await expect(titles).toHaveText([`${word} B`, `${word} A`])
  await page.getByRole('checkbox', { name: 'Select every item on this page' }).check()
  const bar = page.getByRole('region', { name: 'Actions for the selected items' })
  await expect(bar.getByText('2 selected')).toBeVisible()
  await bar.getByRole('button', { name: 'Publish' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Publish (2)' }).click()
  await expect(toast(page, '2 items published')).toBeVisible()
  await page.getByLabel('Status').selectOption('published')
  await expect(titles).toHaveText([`${word} B`, `${word} A`])
  expect((await call(null, 'GET', `/content/${made[0]!.slug}`)).status()).toBe(200)
  await page.getByRole('checkbox', { name: `Select ${word} A` }).check()
  await bar.getByRole('button', { name: 'Move to draft' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Move to draft (1)' }).click()
  await expect(toast(page, '1 item moved to draft')).toBeVisible()
  await expect(titles).toHaveText([`${word} B`])
  expect((await call(null, 'GET', `/content/${made[0]!.slug}`)).status()).toBe(404)

  await page.getByLabel('Status').selectOption('')
  await page.getByLabel('Category').selectOption('')
  await page.getByRole('checkbox', { name: 'Select every item on this page' }).check()
  await bar.getByRole('button', { name: 'Clear' }).click()
  await expect(bar).toHaveCount(0)
  await page.getByRole('checkbox', { name: 'Select every item on this page' }).check()
  await bar.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete (20)' }).click()
  await expect(toast(page, '20 items deleted')).toBeVisible()
  await expect(titles).toHaveCount(2)
  await page.getByRole('checkbox', { name: 'Select every item on this page' }).check()
  await bar.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete (2)' }).click()
  await expect(page.getByRole('heading', { name: 'Nothing matches' })).toBeVisible()
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(search).toHaveValue('')
  await expect(titles.first()).toBeVisible()
  await call('admin', 'DELETE', `/categories/${category}`)
})
