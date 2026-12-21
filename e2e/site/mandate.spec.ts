import type { Page } from '@playwright/test'
import { API } from '../support/env'
import { PUBLIC_PAGES, readThrough, visit } from '../support/pages'
import { expect, test } from '../support/test'

/** Every string in an answer of the API, whatever holds it. */
const textsIn = (value: unknown): string[] =>
  typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(textsIn) : []

/** Words of the strategy document that the owner keeps out of public copy. */
const INTERNAL = /pre-state power|distributed ruling class|shadow integrative force|irreversible power|\bcontrol(s|led|ling)?\b|\bweapon\w*/gi
const internalWords = (text: string) => [...text.replace(/[\u2060\u00ad]/g, '').matchAll(INTERNAL)].map((match) => `“${text.slice(Math.max(0, match.index - 40), match.index + 40).replace(/\s+/g, ' ')}”`)

/** What a visitor reads, sees described or has read out, hidden parts included, and what search engines show. */
const wordsOf = (page: Page) =>
  page.evaluate(() => {
    const described = ['alt', 'aria-label', 'aria-valuetext', 'title', 'placeholder'].flatMap((name) => [...document.querySelectorAll(`[${name}]`)].map((element) => element.getAttribute(name)!))
    const metas = [...document.querySelectorAll('meta[content]')].map((meta) => meta.getAttribute('content')!)
    return [document.title, document.body.innerText, document.body.textContent!, ...described, ...metas].join('\n')
  })

for (const [name, path] of PUBLIC_PAGES) {
  test(`no internal words on: ${name}`, async ({ page }) => {
    await visit(page, path)
    await readThrough(page)
    const words = await wordsOf(page)
    expect(words.length).toBeGreaterThan(500)
    expect(internalWords(words)).toEqual([])
  })
}

for (const path of ['chapter', 'academy', 'fund', 'policy']) {
  test(`no internal words in the ${path} pathway`, async ({ page }) => {
    await visit(page, `/join?path=${path}`)
    if (path === 'chapter') await page.getByLabel('I am under 18').check()
    expect(internalWords(await wordsOf(page))).toEqual([])
  })
}

test('no internal words in the settings, the wording or any published content', async ({ call, request }) => {
  const settings = await (await call(null, 'GET', '/site-settings')).json()
  expect(Object.keys(settings.words).length).toBeGreaterThan(100)
  const found = internalWords(textsIn(settings).join('\n'))
  let seen = 0
  for (;;) {
    const { items, count } = await (await request.get(`${API}/content?limit=100&offset=${seen}`)).json()
    for (const item of items) found.push(...internalWords(textsIn(item).join('\n')).map((words) => `${item.type} ${item.slug}: ${words}`))
    seen += items.length
    if (!items.length || seen >= count) break
  }
  expect(seen).toBeGreaterThan(40)
  expect(found).toEqual([])
})

/** Every page of the old site, and where it lives now. Filters and anchors come along. */
const MOVED = [
  ['/story', '/about', 'A permanent institution for the long work.'],
  ['/story#pipeline', '/about#pipeline', 'A permanent institution for the long work.'],
  ['/initiatives', '/programmes', 'Programmes'],
  ['/initiatives?pillar=food-land-systems', '/programmes?pillar=food-land-systems', 'Programmes'],
  ['/initiatives/leadership-academy', '/programmes/leadership-academy', 'Leadership Academy'],
  ['/updates', '/publications', 'Publications'],
  ['/updates/reading-the-emblem', '/publications/reading-the-emblem', 'Reading the emblem'],
  ['/gallery', '/library?tab=mural', 'Library'],
  ['/gallery/one-grip', '/library/one-grip', 'Library'],
] as const

for (const [from, to, heading] of MOVED) {
  test(`${from} leads to ${to}`, async ({ page }) => {
    await visit(page, from)
    await expect(page).toHaveURL(to)
    await expect(page.locator('h1')).toHaveText(heading)
  })
}

for (const [from, to] of [['/story', '/about'], ['/initiatives/two-chairs?a=b', '/programmes/two-chairs?a=b'], ['/updates', '/publications'], ['/gallery', '/library?tab=mural'], ['/gallery/one-grip', '/library/one-grip']] as const) {
  test(`the server sends ${from} on for good`, async ({ request }) => {
    const answer = await request.get(API.replace(/\/api$/, from), { maxRedirects: 0 })
    expect(answer.status()).toBe(301)
    expect(answer.headers().location).toBe(to)
  })
}

test('the Constitution carries the preamble, and the menu and the footer lead to it', async ({ page }) => {
  await visit(page, '/')
  await page.getByRole('banner').getByRole('navigation').getByRole('link', { name: 'Constitution' }).click()
  await expect(page).toHaveURL('/constitution')
  const main = page.getByRole('main')
  await expect(page.getByRole('heading', { level: 1, name: 'Constitution' })).toBeVisible()
  await expect(main).toContainText('IN THE NAME OF THE ALMIGHTY GOD, We, the members of the Real African Union – The Pan African Mandate')
  await expect(main.getByRole('listitem').filter({ hasText: 'a laboratory for governance and institutional innovation' })).toBeVisible()
  await expect(main).toContainText('we commit this institution to the service of present and future generations.')
  await expect(main).toContainText('Full Constitution: to be published.')

  await visit(page, '/join')
  await page.getByRole('contentinfo').getByRole('link', { name: 'Constitution' }).click()
  await expect(page).toHaveURL('/constitution')
})

test('the tabs of Our work and the Library follow the arrow keys, and each has an address', async ({ page }) => {
  await visit(page, '/work')
  const tabs = page.getByRole('tablist', { name: 'Parts of our work' })
  await tabs.getByRole('tab', { name: 'The 12 pillars' }).focus()
  for (const [name, address] of [['Economic engine', 'economy'], ['Training', 'training'], ['Rituals and culture', 'rituals']] as const) {
    await page.keyboard.press('ArrowRight')
    await expect(tabs.getByRole('tab', { name })).toBeFocused()
    await expect(tabs.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true')
    await expect(page).toHaveURL(`/work?tab=${address}`)
    await expect(page.getByRole('tabpanel', { name })).toBeVisible()
  }

  await visit(page, '/library')
  await expect(page.getByRole('tabpanel', { name: 'Canon Library' }).getByRole('heading', { level: 2 })).toHaveCount(6)
  await page.getByRole('tab', { name: 'The mural' }).click()
  await expect(page).toHaveURL('/library?tab=mural')
  await expect(page.getByRole('link', { name: /^Open / })).toHaveCount(7)
})
