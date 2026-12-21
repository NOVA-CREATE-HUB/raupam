import type { Page } from '@playwright/test'
import { withItems, withSettings } from '../support/made'
import { readThrough, sidewaysProblems, visit } from '../support/pages'
import { expect, test } from '../support/test'

const LONG = 'A very long title about the governance of continental infrastructure, energy corridors and shared river basins across fifty-five member states until 2063'
const UNBROKEN = 'Supercalifragilisticexpialidocious'.repeat(3)
const PICTURE = '/images/derived/mural-640.webp'
const BODY = `First paragraph with a [link](/about) and an [outside link](https://example.org/).\n\n## A heading\n\n- one\n- two\n\n> A quotation\n\n![The wall](${PICTURE})\n\n${UNBROKEN}`

const WIDTHS = [390, 820, 1440]
async function fits(page: Page) {
  await readThrough(page)
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 850 })
    await expect.poll(() => sidewaysProblems(page), `parts outside the window at ${width}px`).toEqual([])
  }
}

test.use({ viewport: { width: 390, height: 850 } })

const odd = [
  { title: LONG, summary: `${LONG}. ${LONG}.`, image_url: PICTURE, image_alt: 'The wall', body: BODY, is_sample: true, location: 'Accra', event_date: '2027-03-01T10:00:00.000Z' },
  { title: UNBROKEN, summary: UNBROKEN },
  { title: 'No' },
  { title: 'Broken picture', image_url: '/images/derived/../nothing-here.webp', image_alt: 'A picture that is gone' },
  { title: 'اتحاد إفريقيا الحقيقي', summary: 'نص تجريبي للتأكد من الاتجاه' },
]
const details: Record<string, object> = {
  story: { kind: 'note', flagship: false },
  initiative: { level: 'campus' },
  gallery: { collection: 'mural' },
  pillar: { number: 1, mission: '', structures: [], deployment: '', metric: '' },
  chapter: { level: 'campus', country: 'Ghana', contact_email: `${'long.address.'.repeat(5)}@example.org` },
  engine: { purpose: LONG, institutions: [UNBROKEN], outputs: [], metric: '' },
  canon: {}, ritual: {}, economic_layer: {}, module: { purpose: '', contents: [UNBROKEN] }, decade: { decade: '', sectors: [] },
}
const made = (type: string) => odd.map((item, i) => ({ ...item, details: { ...details[type], ...(type === 'pillar' ? { number: i + 1 } : {}) } }))

for (const [path, ...types] of [
  ['/', 'story', 'pillar', 'engine'],
  ['/publications', 'story'],
  ['/programmes', 'initiative'],
  ['/library?tab=mural', 'gallery'],
  ['/library', 'canon'],
  ['/join', 'chapter'],
  ['/work', 'pillar'],
  ['/work?tab=economy', 'engine', 'economic_layer', 'decade'],
  ['/work?tab=training', 'module', 'engine'],
  ['/work?tab=rituals', 'ritual'],
] as const) {
  test(`long, bare and right-to-left entries fit on ${path}`, async ({ page }) => {
    for (const type of types) await withItems(page, type, made(type))
    await visit(page, path)
    await expect(page.getByRole('main').getByText(LONG).first()).toBeAttached()
    await fits(page)
  })

  test(`nothing published yet reads well on ${path}`, async ({ page }) => {
    for (const type of types) await withItems(page, type, [])
    await visit(page, path)
    await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0)
    await expect(page.locator('main')).not.toContainText(/undefined|null|NaN|\{\w+\}/)
    if (path !== '/') await expect(page.locator('main p').filter({ hasText: /will be|to come|soon|will/ }).first()).toBeVisible()
    await fits(page)
  })
}

for (const [kind, type] of [['programmes', 'initiative'], ['publications', 'story'], ['work/pillars', 'pillar']] as const) {
  for (const [name, i] of [['long', 0], ['unbroken', 1], ['bare', 2], ['broken picture', 3]] as const) {
    test(`the page of one of ${kind} holds a ${name} entry`, async ({ page }) => {
      await page.route('**/api/content/made', async (route) => {
        const real = await (await page.request.get(`/api/content?type=${type}&limit=1`)).json()
        await route.fulfill({ json: { ...real.items[0], summary: '', body: '', image_url: '', image_alt: '', media_url: '', location: '', event_date: null, is_sample: false, pillar_id: null, sections: [], tags: [], categories: [], ...odd[i], details: details[type], slug: 'made' } })
      })
      await visit(page, `/${kind}/made`)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(odd[i]!.title)
      await expect(page.locator('main')).not.toContainText(/undefined|null|NaN|\{\w+\}/)
      await fits(page)
    })
  }
}

test('the footer and the menu hold long details and every kind of contact', async ({ page }) => {
  await withSettings(page, (settings) => {
    settings.brand.tagline = 'Rewiring the African Mind, one chapter and one generation at a time'
    settings.brand.full_name = LONG.slice(0, 120)
    settings.story.roles = settings.story.roles.slice(0, 3)
    settings.contact = { email: `${'long.address.'.repeat(4)}@example.org`, phone: '+233 24 123 4567', address: 'Independence Avenue\nAccra' }
    settings.social.links = [{ label: 'Instagram', url: 'https://instagram.com/raupam' }, { label: 'LinkedIn', url: 'https://linkedin.com/company/raupam' }]
  })
  await visit(page, '/privacy')
  const footer = page.getByRole('contentinfo')
  await expect(footer.getByRole('link', { name: '+233 24 123 4567' })).toHaveAttribute('href', 'tel:+233241234567')
  await expect(footer.getByRole('link', { name: 'Instagram' })).toHaveAttribute('target', '_blank')
  await fits(page)
  const header = page.getByRole('banner')
  const { y, height } = (await header.boundingBox())!
  const name = (await header.getByText('A very long title').filter({ visible: true }).boundingBox())!
  expect(name.y).toBeGreaterThanOrEqual(y)
  expect(name.y + name.height).toBeLessThanOrEqual(y + height)
  await page.setViewportSize({ width: 390, height: 780 })
  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect.poll(() => sidewaysProblems(page)).toEqual([])
  await page.getByRole('button', { name: 'Close menu' }).click()
})

test('a last row of pillars or roles that is not full leaves no block of colour', async ({ page }) => {
  await withItems(page, 'pillar', made('pillar'))
  await visit(page, '/')
  const list = page.getByRole('region', { name: '5 foundational pillars' }).getByRole('list')
  await expect(list).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
})

test('a long text reads in paragraphs while its renderer is on the way', async ({ page }) => {
  let arrive = () => {}
  const waiting = new Promise<void>((resolve) => (arrive = resolve))
  await page.route('**/assets/MarkdownText-*.js', async (route) => {
    await waiting
    await route.continue()
  })
  await visit(page, '/publications/reading-the-emblem')
  await expect(page.locator('.prose-raupam p').getByText('The faces', { exact: true })).toBeVisible()
  arrive()
  await expect(page.getByRole('heading', { level: 2, name: 'The faces' })).toBeVisible()
})

test('the ways to join are readable after the window has grown', async ({ page }) => {
  await visit(page, '/join')
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(page.getByRole('link', { name: /^Join a campus/ })).toHaveCSS('color', 'rgb(244, 239, 230)')
})

test('the flagship comes first on the home page however many came after it', async ({ page }) => {
  // The list is answered as the server answers it: newest first, no longer than asked for.
  await page.route('**/api/content?type=story&*', async (route) => {
    const response = await route.fetch()
    const { items: [first] } = await response.json()
    const limit = Number(new URL(route.request().url()).searchParams.get('limit'))
    const items = Array.from({ length: 30 }, (_, i) => ({
      ...first, id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, slug: `made-${i}`, title: i === 29 ? 'The flagship report' : `Note ${i}`,
      published_at: new Date(Date.UTC(2026, 10, 30 - i)).toISOString(), details: { kind: 'note', flagship: i === 29 },
    }))
    await route.fulfill({ response, json: { items: items.slice(0, limit), count: items.length } })
  })
  await visit(page, '/')
  const part = page.getByRole('region', { name: 'Latest publications' })
  await expect(part.getByRole('heading', { level: 3 }).first()).toHaveText('The flagship report')
})

test.describe('what is attached to a publication', () => {
  const attached = async (page: Page, media_url: string) => {
    await page.route('**/api/content/reading-the-emblem', async (route) => {
      const response = await route.fetch()
      await route.fulfill({ response, json: { ...(await response.json()), media_url } })
    })
    await visit(page, '/publications/reading-the-emblem')
  }

  for (const [address, embed] of [
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'],
    ['https://youtu.be/dQw4w9WgXcQ?si=abc', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'],
    ['https://m.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'],
    ['https://www.youtube.com/watch?si=abc&v=dQw4w9WgXcQ', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'],
    ['https://youtube.com/shorts/dQw4w9WgXcQ', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'],
    ['https://www.youtube.com/embed/dQw4w9WgXcQ', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'],
    ['https://vimeo.com/76979871', 'https://player.vimeo.com/video/76979871'],
    ['https://player.vimeo.com/video/76979871', 'https://player.vimeo.com/video/76979871'],
  ] as const) {
    test(`a video at ${address} plays in the page`, async ({ page }) => {
      // The player itself is not loaded: nothing is asked of an outside service.
      await page.route(/youtube-nocookie\.com|player\.vimeo\.com/, (route) => route.fulfill({ contentType: 'text/html', body: '<p>player</p>' }))
      await attached(page, address)
      await expect(page.locator('main iframe')).toHaveAttribute('src', embed)
    })
  }

  test('a document is offered for download under its own name, and a link names its site', async ({ page }) => {
    await attached(page, '/uploads/State%20of%20Africa.pdf')
    const document = page.getByRole('link', { name: /Download the document/ })
    await expect(document).toHaveAttribute('download', '')
    await expect(document).toContainText('State of Africa.pdf')
    await page.unrouteAll({ behavior: 'wait' })
    await attached(page, 'https://example.org/report')
    await expect(page.getByRole('link', { name: /example\.org/ })).toHaveAttribute('href', 'https://example.org/report')
  })
})

test('the quarter marked as now is the one chosen, when a quarter before it is left blank', async ({ page }) => {
  await withSettings(page, (settings) => {
    settings.rhythm.quarters[0] = { label: '', title: '', body: '' }
    settings.rhythm.current = 3
  })
  await visit(page, '/')
  const now = page.locator('#rhythm li[aria-current=step]')
  await expect(now).toHaveCount(1)
  const third = await page.request.get('/api/site-settings').then(async (answer) => (await answer.json()).rhythm.quarters[2].label)
  await expect(now).toContainText(third)
})
