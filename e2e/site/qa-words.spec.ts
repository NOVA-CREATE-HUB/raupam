import type { Page, Route } from '@playwright/test'
import { WORDS } from '../../backend/src/shared/words'
import { expect, test } from '../support/own'
import { visit } from '../support/pages'

/**
 * Every sentence of Settings, Site wording, is on the site. Each is given a mark of its own, and the
 * pages are read in every state they have. The marks are laid over the answer the page gets, and the
 * content comes from a server of its own, so what other tests write is not seen here.
 */
const KEYS = Object.keys(WORDS) as (keyof typeof WORDS)[]
const markOf = (key: string) => `Mk${String(KEYS.indexOf(key as never)).padStart(3, '0')}k`
/** Addresses, so they cannot carry a mark. They have a test of their own. */
const ADDRESSES = ['footer.privacy_path', 'footer.constitution_path']

const marked = Object.fromEntries(
  Object.entries<{ value: string; vars?: readonly string[] }>(WORDS).map(([key, { value, vars = [] }]) => [
    key,
    ADDRESSES.includes(key) ? value : [markOf(key), ...vars.map((name) => `{${name}}`)].join(' '),
  ]),
)

type Item = Record<string, unknown> & { type: string; details: Record<string, unknown> }

test.use({ cookies: null })

test('every sentence of the site wording shows somewhere on the site', async ({ openAs, own }) => {
  test.setTimeout(150_000)
  const seen = new Set<string>()

  /** Everything a visitor can read or hear, and the tab's title and description. */
  const read = async (page: Page) => {
    const text = await page.evaluate(() => {
      const named = [...document.querySelectorAll('[aria-label], [alt], [title], [placeholder]')].flatMap((element) =>
        ['aria-label', 'alt', 'title', 'placeholder'].map((name) => element.getAttribute(name) ?? ''),
      )
      const description = document.querySelector('meta[name="description"]')?.getAttribute('content') ?? ''
      return [document.title, description, document.body.textContent, ...named].join('\n')
    })
    for (const [mark] of text.matchAll(/Mk\d{3}k/g)) seen.add(KEYS[Number(mark.slice(2, 5))]!)
    // The real values take the place of every name in braces.
    expect(text.match(/Mk\d{3}k[^\n]*?\{\w+\}/g) ?? [], `names left in braces at ${page.url()}`).toEqual([])
  }

  const settings = { change: (_: Record<string, any>) => {} }
  const content = { change: (items: Item[], _type: string) => items, fail: false }
  const page = await openAs(null)
  /** What the server of this test answers. */
  const answerTo = async (route: Route) => {
    const { pathname, search } = new URL(route.request().url())
    return (await route.fetch({ url: own.origin + pathname + search })).json()
  }
  await page.route('**/api/site-settings', async (route) => {
    const answer = await answerTo(route)
    answer.words = marked
    answer.contact = { email: 'office@example.com', phone: '+233 24 123 4567', address: 'Accra' }
    answer.social = { links: [{ label: 'YouTube', url: 'https://youtube.com/@raupam' }] }
    settings.change(answer)
    await route.fulfill({ json: answer })
  })
  await page.route(/\/api\/content\?/, async (route) => {
    // An answer the site cannot read is a failure without an error in the console.
    if (content.fail) return route.fulfill({ body: 'not an answer' })
    const answer = await answerTo(route)
    const items = content.change(answer.items, new URL(route.request().url()).searchParams.get('type')!)
    await route.fulfill({ json: { items, count: items.length } })
  })
  const go = async (path: string) => {
    await visit(page, path)
    await expect(page.locator('main [role=status][aria-label=Loading]')).toHaveCount(0)
    await read(page)
  }

  // The cookie banner of a first visit, answered, and the footer link left to change it.
  await go('/')
  await page.getByRole('region', { name: marked['cookies.label'] }).getByRole('button', { name: marked['cookies.essential'] }).click()
  await expect(page.getByRole('region', { name: marked['cookies.label'] })).toHaveCount(0)

  // Header, home and theme.
  await go('/')
  await expect(page.getByRole('slider', { name: marked['emblem.slider'] })).toBeVisible()
  await read(page)
  await page.getByRole('banner').getByRole('button', { name: marked['header.theme_dark'] }).click()
  await read(page)
  await page.setViewportSize({ width: 1050, height: 900 })
  await read(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: marked['header.open_menu'] }).click()
  await read(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  settings.change = (all) => (all.rhythm.current = 2)
  await go('/')
  content.fail = true
  await go('/')
  content.fail = false

  await go('/about')
  await page.getByRole('button', { name: marked['about.lamp_on'] }).click()
  await read(page)
  await go('/constitution')

  // Our work: each tab, then each tab with nothing in it.
  const empty = () => []
  for (const tab of ['pillars', 'economy', 'training', 'rituals']) {
    await go(`/work?tab=${tab}`)
    content.change = empty
    await go(`/work?tab=${tab}`)
    content.change = (items) => items
  }
  await go('/work/pillars/food-land-systems')
  content.change = (items, type) => (type === 'initiative' || type === 'story' ? [] : items)
  await go('/work/pillars/food-land-systems')

  // Programmes, with one of each level and one without a pillar.
  const levels = ['continental', 'national', 'campus', 'high_school']
  content.change = (items, type) => (type === 'initiative' ? items.map((item, i) => ({ ...item, details: { level: levels[i % 4] }, pillar_id: i ? item.pillar_id : null })) : items)
  await go('/programmes')
  content.change = (items, type) => (type === 'initiative' ? items.map((item) => ({ ...item, details: { level: 'campus' } })) : items)
  await go('/programmes?level=national')
  content.change = empty
  await go('/programmes')
  content.change = (items) => items
  await go('/programmes/leadership-academy')

  const kinds = ['position_paper', 'annual_report', 'policy_blueprint', 'congress_news', 'note']
  content.change = (items, type) => (type === 'story' ? Array.from({ length: 6 }, (_, i) => ({ ...items[i % items.length]!, id: `made-${i}`, details: { kind: kinds[i % 5], flagship: i === 0 } })) : items)
  await go('/publications')
  await expect(page.getByRole('button', { name: marked['publications.board_pause'] })).toBeVisible()
  await read(page)
  await page.getByRole('button', { name: marked['publications.board_pause'] }).click()
  await read(page)
  settings.change = (all) => (all.features.motion = false)
  await go('/publications')
  await expect(page.getByRole('button', { name: marked['publications.board_next'] })).toBeVisible()
  await read(page)
  settings.change = () => {}
  content.change = (items, type) => (type === 'story' ? items.map((item) => ({ ...item, details: { kind: 'note', flagship: false } })) : items)
  await go('/publications?type=congress_news')
  const [first, second] = ['Schools', 'Roads'].map((name) => ({ id: name, slug: name.toLowerCase(), name }))
  content.change = (items) => items.map((item, i) => ({ ...item, categories: [i % 2 ? first : second], details: { ...item.details, kind: 'note', flagship: false } }))
  await go('/publications?type=congress_news&category=roads')
  content.change = (items) => items.map((item, i) => ({ ...item, categories: [i % 2 ? first : second], details: { collection: 'mural' } }))
  await go('/library?tab=mural')
  content.change = empty
  await go('/publications')
  content.change = (items) => items
  await go('/publications/reading-the-emblem')

  content.change = (items, type) => (type === 'canon' ? items.map((item, i) => ({ ...item, media_url: i ? '' : '/uploads/a.pdf' })) : items)
  await go('/library')
  for (const tab of ['film', 'field', 'mural']) {
    const media = ['https://youtu.be/abcdefghijk', '/uploads/a.pdf']
    content.change = (items, type) => (type === 'gallery' ? items.map((item, i) => ({ ...item, details: { collection: tab }, media_url: media[i] ?? '' })) : items)
    await go(`/library?tab=${tab}`)
    content.change = empty
    await go(`/library?tab=${tab}`)
  }
  content.change = empty
  await go('/library')
  content.change = (items) => items
  await go('/library/one-grip')

  // One work of each kind, by itself.
  const asItem = (path: string, change: Record<string, unknown>) =>
    page.route(`**/api/content/${path}`, async (route) => route.fulfill({ json: { ...(await answerTo(route)), ...change } }))
  await asItem('leadership-academy', { event_date: '2027-01-05T10:00:00Z', location: 'Accra', media_url: 'https://example.com/a.pdf', details: { level: 'campus' } })
  await go('/programmes/leadership-academy')
  const pillars = await (await page.request.get(`${own.origin}/api/content?type=pillar&limit=1`)).json()
  await asItem('reading-the-emblem', { pillar_id: pillars.items[0].id })
  await go('/publications/reading-the-emblem')
  await asItem('constitution', { categories: [first], tags: [second] })
  await go('/constitution')
  await asItem('leadership-academy', { media_url: 'https://example.com/' })
  await go('/programmes/leadership-academy')
  // A video waiting for the visitor's word.
  await asItem('leadership-academy', { media_url: 'https://youtu.be/abcdefghijk' })
  await go('/programmes/leadership-academy')
  await expect(page.locator('main iframe')).toHaveCount(0)

  // Join: the list, the chapters, each form, the thanks and the cloth.
  await go('/join')
  const chapter = (n: number, level: string, country: string) =>
    ({ id: `c${n}`, slug: `c${n}`, type: 'chapter', title: `Chapter ${n}`, summary: '', details: { level, country, contact_email: 'a@example.com' }, categories: [], tags: [] }) as Item
  content.change = (items, type) => (type === 'chapter' ? [chapter(1, 'campus', 'Ghana'), chapter(2, 'national', 'Kenya')] : items)
  await go('/join')
  await page.getByRole('region', { name: marked['join.chapters_heading'] }).getByRole('button', { name: /^(High school|Mk)/ }).last().click()
  await read(page)
  for (const path of ['academy', 'fund', 'policy', 'chapter']) await go(`/join?path=${path}`)
  const form = page.getByRole('main').locator('form')
  await form.getByText('High school', { exact: true }).click()
  await read(page)
  await form.getByText('Undergraduate', { exact: true }).click()
  await read(page)
  await form.getByLabel(marked['join.under_18_label']!).check()
  await read(page)
  await form.getByLabel(marked['join.under_18_label']!).uncheck()
  await form.getByLabel(marked['join.phone_label']!).fill('024 123 4567')
  await read(page)

  let total = 0
  let cloth: 'ok' | 'slow' | 'broken' = 'ok'
  let release = () => {}
  await page.route('**/api/cloth', async (route) => {
    if (cloth === 'broken') return route.fulfill({ body: 'not an answer' })
    if (cloth === 'slow') await new Promise<void>((done) => (release = done))
    await route.fulfill({ json: { total, threads: [] } })
  })
  let sent = false
  await page.route('**/api/submissions', (route) => route.fulfill(sent ? { status: 201, json: { thread: { seed: 7, category: 1 } } } : { body: 'not an answer' }))
  for (const [state, count] of [['ok', 0], ['slow', 4], ['broken', 0]] as const) {
    total = count
    cloth = state
    await visit(page, '/join?path=policy')
    await form.getByText('Partnership', { exact: true }).click()
    for (const [key, value] of [['organisation', 'Forum'], ['name', 'Ama Mensah'], ['country', 'Ghana'], ['message', 'We would like to help.']] as const)
      await form.getByLabel(marked[`join.${key}_label`]!, { exact: true }).fill(value)
    await form.getByLabel(marked['join.email_label']!, { exact: true }).fill('ama@example.com')
    await form.getByLabel(marked['join.consent_label']!).check()
    if (!sent) {
      await form.getByRole('button', { name: marked['join.button'] }).click()
      await expect(form.getByRole('alert').filter({ hasText: marked['join.kept'] })).toBeVisible()
      await read(page)
      sent = true
    }
    await form.getByRole('button', { name: marked['join.button'] }).click()
    await expect(page.getByRole('button', { name: marked['join.again'] })).toBeVisible()
    await read(page)
    if (state === 'slow') {
      release()
      await expect(page.getByText(markOf('join.count_loading'))).toHaveCount(0)
      await read(page)
    }
  }

  // The newsletter, leaving it, and an address that is not there.
  await page.route('**/api/newsletter**', (route) => route.fulfill({ json: {} }))
  await go('/unsubscribe')
  await go('/unsubscribe?token=00000000-0000-4000-8000-000000000000')
  await page.getByRole('main').getByRole('button').click()
  await expect(page.getByRole('main').getByRole('button')).toHaveCount(0)
  await read(page)
  const news = page.getByRole('contentinfo').locator('form')
  await news.getByRole('textbox', { name: marked['footer.news_field'] }).fill('ama@example.com')
  await news.getByRole('checkbox').check()
  await news.getByRole('button').click()
  await expect(news).toHaveCount(0)
  await read(page)
  await go('/no/such/page')
  await expect(page.getByRole('button', { name: marked['missing.replay'] })).toBeVisible({ timeout: 15_000 })
  await read(page)

  expect(KEYS.filter((key) => !seen.has(key) && !ADDRESSES.includes(key))).toEqual([])
})
