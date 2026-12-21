import type { Page } from '@playwright/test'
import { openSettings as open, saveSettings as save } from '../support/cms'
import { expect, test } from '../support/own'
import { visit } from '../support/pages'

/** The look of the site, turned over from the CMS and looked at as a visitor. Each worker has a server of its own. */
test.use({ role: 'admin' })

type Settings = Record<string, Record<string, unknown>>
const KEYS = ['brand', 'hero', 'sections', 'theme', 'pictures', 'features', 'seo', 'notice']

let first: Settings | undefined
test.beforeEach(async ({ call }) => {
  first ??= (await (await call('admin', 'GET', '/admin/settings')).json()) as Settings
})
test.afterEach(async ({ call }) => {
  for (const key of KEYS) expect((await call('admin', 'PUT', '/site-settings', { key, value: first![key] })).status(), key).toBe(200)
})

const SHAPES = { wide: [320, 160], square: [96, 96], tall: [160, 320] } as const

/** A small picture drawn by the browser, in a colour of its own. */
async function draw(page: Page, colour: string, shape: keyof typeof SHAPES = 'wide') {
  const [width, height] = SHAPES[shape]
  const data = await page.evaluate(
    ([colour, width, height]) => {
      const canvas = Object.assign(document.createElement('canvas'), { width, height })
      const paint = canvas.getContext('2d')!
      paint.fillStyle = colour
      paint.fillRect(width * 0.2, height * 0.2, width * 0.6, height * 0.6)
      return canvas.toDataURL('image/png').split(',')[1]!
    },
    [colour, width, height] as const,
  )
  return Buffer.from(data, 'base64')
}

const field = (page: Page, label: string) => page.getByRole('group', { name: label, exact: true })

/** Uploads a picture through a field's own picker, which uses it at once. */
async function choose(page: Page, label: string, name: string, colour = '#336699', shape: keyof typeof SHAPES = 'wide') {
  await field(page, label).getByRole('button', { name: /^(Choose|Replace)/ }).click()
  const picker = page.getByRole('dialog', { name: `Choose: ${label.toLowerCase()}` })
  await picker.getByLabel('Files to upload').setInputFiles({ name: `${name}.png`, mimeType: 'image/png', buffer: await draw(page, colour, shape) })
  await expect(picker).toHaveCount(0)
  await expect(field(page, label).getByText(name, { exact: true })).toBeVisible()
  return (await field(page, label).getByRole('img').or(field(page, label).locator('img')).first().getAttribute('src'))!
}

const useSupplied = (page: Page, label: string) => field(page, label).getByRole('button', { name: /^(Use the supplied one|Remove)/ }).click()

const loaded = (page: Page, src: string) =>
  expect.poll(() => page.evaluate((src) => [...document.images].some((image) => image.getAttribute('src') === src && image.naturalWidth > 0), src), src).toBe(true)

test.describe('brand', () => {
  test('every line of words shows where it is promised, and leaves nothing behind when it is emptied', async ({ page, openAs }) => {
    const visitor = await openAs(null)
    await open(page, 'brand')
    await page.getByLabel('Short name').fill('New Name')
    await page.getByLabel('Full name').fill('The Whole New Name')
    await page.getByLabel('Strapline').fill('A line beside it')
    await page.getByLabel('Tagline').fill('One new tagline')
    await page.getByLabel('Motto').fill('One new motto.')
    await save(page, 'brand')
    await visit(visitor, '/')
    const header = visitor.getByRole('banner')
    const footer = visitor.getByRole('contentinfo')
    await expect(header.getByRole('link', { name: 'New Name The Whole New Name home' })).toBeVisible()
    await expect(header.getByText('The Whole New Name', { exact: true }).filter({ visible: true })).toBeVisible()
    await expect(header.getByText('A line beside it').filter({ visible: true })).toBeVisible()
    await expect(footer.getByText('One new tagline').first()).toBeAttached()
    await expect(footer.getByText('One new motto.')).toBeVisible()
    await expect(footer.getByText('The Whole New Name', { exact: true })).toBeVisible()
    await expect(footer.getByText(/© \d{4} New Name/)).toBeVisible()
    await visit(visitor, '/about')
    await expect(visitor.getByRole('main').getByText('The Whole New Name', { exact: true }).first()).toBeVisible()

    for (const label of ['Strapline', 'Tagline', 'Motto']) await page.getByLabel(label).fill('')
    await save(page, 'brand')
    await visit(visitor, '/')
    for (const gone of ['A line beside it', 'One new tagline', 'One new motto.']) await expect(visitor.getByText(gone)).toHaveCount(0)
    expect(await footer.locator('p, h2').evaluateAll((all) => all.filter((each) => !each.textContent?.trim()).length)).toBe(0)
  })

  test('without a strapline, the sample of an email ends with the full name alone', async ({ page }) => {
    await page.goto('/admin/notifications')
    await expect(page.getByText(/^Real African Union – The Pan-African Mandate/).last()).toHaveText('Real African Union – The Pan-African Mandate')
  })

  test('the logo and the tab icon are chosen, replaced and put back', async ({ page, openAs }) => {
    const visitor = await openAs(null)
    const logo = visitor.getByRole('banner').getByRole('link', { name: /home$/ }).locator('img')
    await open(page, 'brand')
    for (const name of ['logo-one', 'logo-two']) {
      const url = await choose(page, 'Logo', name)
      await save(page, 'brand')
      await visit(visitor, '/')
      await expect(logo).toHaveAttribute('src', url)
      await loaded(visitor, url)
      await expect(page.getByRole('navigation', { name: 'CMS' }).or(page.locator('aside, body')).first().locator(`img[src="${url}"]`).first()).toBeVisible()
    }
    const icon = await choose(page, 'Browser tab icon', 'tab-icon', '#994422', 'square')
    await save(page, 'brand')
    await visit(visitor, '/')
    const icons = () => visitor.locator('link[rel=icon], link[rel=apple-touch-icon]').evaluateAll((all) => all.map((link) => link.getAttribute('href')))
    await expect.poll(icons).toEqual([icon, icon])

    await useSupplied(page, 'Logo')
    await useSupplied(page, 'Browser tab icon')
    await save(page, 'brand')
    // The page that was left open catches up when its reader comes back.
    await expect
      .poll(async () => {
        await visitor.evaluate(() => window.dispatchEvent(new Event('focus')))
        return icons()
      })
      .toEqual(['/favicon-32.png', '/favicon-180.png'])
    await expect(logo.first()).toHaveAttribute('src', /emblem/)
  })

  test('the theme for first-time visitors holds until they choose for themselves', async ({ page, openAs }) => {
    await open(page, 'brand')
    const choice = page.getByLabel('Theme for first-time visitors')
    for (const [theme, device, dark] of [
      ['dark', 'light', true],
      ['light', 'dark', false],
      ['system', 'dark', true],
      ['system', 'light', false],
    ] as const) {
      if ((await choice.inputValue()) !== theme) {
        await choice.selectOption(theme)
        await save(page, 'brand')
      }
      const visitor = await openAs(null)
      await visitor.emulateMedia({ colorScheme: device })
      await visit(visitor, '/privacy')
      const isDark = () => visitor.locator('html').evaluate((root) => root.classList.contains('dark'))
      expect(await isDark(), `${theme} on a ${device} device`).toBe(dark)
      await visitor.getByRole('banner').getByRole('button', { name: /^Switch to/ }).click()
      await visit(visitor, '/')
      expect(await isDark(), 'their own choice').toBe(!dark)
    }
  })
})

test('the main artwork of the opening is chosen, described, joined by a first picture, and put back', async ({ page, openAs }) => {
  const visitor = await openAs(null)
  const slider = visitor.getByRole('slider', { name: 'Chalk sketch to finished mural' })
  const alt = page.getByLabel('Artwork described in words')
  await open(page, 'hero')
  const original = await alt.inputValue()
  const own = await choose(page, 'Main artwork', 'my-artwork')
  await expect(alt).toHaveValue('')
  await page.getByRole('button', { name: 'Save home opening' }).click()
  await expect(page.getByText('Say what the picture shows')).toBeVisible()
  await expect(alt).toBeFocused()
  // Going back to the supplied picture brings its own words, so there is nothing left to mark.
  await useSupplied(page, 'Main artwork')
  await expect(alt).toHaveValue(original)
  await expect(page.getByText('Say what the picture shows')).toHaveCount(0)

  await choose(page, 'Main artwork', 'my-artwork-again')
  await alt.fill('A blue field')
  await save(page, 'home opening')
  await visit(visitor, '/')
  await expect(visitor.getByRole('img', { name: 'A blue field' })).toBeVisible()
  await expect(slider).toHaveCount(0)
  expect(own).toMatch(/^\/uploads\//)

  await open(page, 'pictures')
  const sketch = await choose(page, 'First picture in the opening slider', 'my-sketch', '#888888')
  await save(page, 'pictures')
  await visit(visitor, '/')
  await expect(slider).toBeAttached()
  await loaded(visitor, sketch)
})

test('the lines and the second button of the opening go when they are emptied', async ({ page, openAs }) => {
  const visitor = await openAs(null)
  const main = visitor.getByRole('main')
  await open(page, 'hero')
  for (const label of ['Introduction', 'Mission line', 'Second button']) await page.getByLabel(label, { exact: true }).fill('')
  await save(page, 'home opening')
  await visit(visitor, '/')
  await expect(main.getByRole('link', { name: 'Explore the 12 pillars' })).toBeVisible()
  await expect(main.getByRole('link', { name: 'Join a chapter', exact: true })).toHaveCount(0)
  await expect(main.getByText('unity as our horizon')).toHaveCount(0)
  await expect(main.getByText('working architecture of cooperation')).toHaveCount(0)
  expect(await main.locator('section').first().locator('p, a').evaluateAll((all) => all.filter((each) => !each.textContent?.trim()).length)).toBe(0)
})

test('the parts of the home page stand in the order they are given', async ({ page, openAs }) => {
  const visitor = await openAs(null)
  const order = () => visitor.locator('[data-part]').evaluateAll((all) => all.map((part) => part.getAttribute('data-part')))
  await visit(visitor, '/')
  expect(await order()).toEqual(['counts', 'engines', 'pillars', 'rhythm', 'publications', 'symbol', 'join'])
  await open(page, 'sections')
  await page.getByRole('button', { name: 'Move Call to join up' }).click()
  await page.getByRole('button', { name: 'Move Counts strip down' }).click()
  await page.getByRole('button', { name: 'Move Counts strip down' }).click()
  await expect(page.getByRole('button', { name: 'Move Three production engines up' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Move Our symbol down' })).toBeDisabled()
  await page.getByRole('switch', { name: 'Annual rhythm' }).click()
  await save(page, 'home sections')
  await visit(visitor, '/')
  await expect.poll(order).toEqual(['engines', 'pillars', 'counts', 'publications', 'join', 'symbol'])
})

test.describe('colours and fonts', () => {
  /** Label and group, with a colour nothing else on the site has. */
  const COLOURS = [
    ['Page background, Light', '#f0e8ff'],
    ['Panels, Light', '#fbfaff'],
    ['Main text, Light', '#112244'],
    ['Softer text, Light', '#334466'],
    ['Buttons and accents, Light', '#7a1f6e'],
    ['Thin lines, Light', '#c0b0d5'],
    ['Page background, Dark', '#0a1020'],
    ['Panels, Dark', '#152040'],
    ['Main text, Dark', '#e8f0ff'],
    ['Softer text, Dark', '#b0c0dd'],
    ['Accents, Dark', '#66ccee'],
    ['Thin lines, Dark', '#2a3a5c'],
    ['Yellow thread, Cloth and highlights', '#ffee22'],
    ['Green thread, Cloth and highlights', '#0d5c55'],
    ['Fine gold lines, Cloth and highlights', '#cc9911'],
  ] as const

  test('each of the fifteen colours is painted somewhere on the site, and all go back at once', async ({ page, openAs }) => {
    test.slow()
    const visitor = await openAs(null)
    await open(page, 'theme')
    await expect(page.getByRole('button', { name: 'These are the logo colours' })).toBeDisabled()
    for (const [label, colour] of COLOURS) await page.getByLabel(label, { exact: true }).fill(colour)
    await expect(page.getByText('Text in these colours is easy to read.')).toHaveCount(2)
    await save(page, 'colours and fonts')

    /** Every colour that some visible part of the page is drawn in. */
    const painted = () =>
      visitor.evaluate(() => {
        const found = new Set<string>()
        for (const element of document.querySelectorAll('body, body *')) {
          for (const pseudo of [undefined, '::before']) {
            const style = getComputedStyle(element, pseudo)
            for (const name of ['color', 'background-color', 'border-top-color', 'border-bottom-color', 'border-left-color', 'fill', 'stroke']) {
              if (name.startsWith('border') && style.getPropertyValue(name.replace('color', 'width')) === '0px') continue
              if (element.checkVisibility()) found.add(style.getPropertyValue(name))
            }
          }
        }
        return [...found]
      })
    const rgb = (hex: string) => `rgb(${[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(', ')})`
    const seen = { light: new Set<string>(), dark: new Set<string>() }
    for (const scheme of ['light', 'dark'] as const) {
      await visitor.emulateMedia({ colorScheme: scheme })
      for (const path of ['/', '/about', '/join', '/constitution', '/publications']) {
        await visit(visitor, path)
        for (const colour of await painted()) seen[scheme].add(colour)
      }
    }
    for (const [label, colour] of COLOURS) {
      const schemes = label.endsWith('Light') ? (['light'] as const) : label.endsWith('Dark') ? (['dark'] as const) : (['light', 'dark'] as const)
      for (const scheme of schemes) expect.soft(seen[scheme].has(rgb(colour)), `${label} in ${scheme}`).toBe(true)
    }

    // A second visit is in the new colours before the app has started.
    await visitor.reload({ waitUntil: 'commit' })
    await visitor.waitForFunction(() => document.body)
    expect(await visitor.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim())).toBe('#0a1020')

    await page.getByRole('button', { name: 'Back to the logo colours' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
    await expect(page.getByLabel(COLOURS[0][0], { exact: true })).toHaveValue(COLOURS[0][1])
    await page.getByRole('button', { name: 'Back to the logo colours' }).click()
    await page.getByRole('button', { name: 'Use the logo colours' }).click()
    await save(page, 'colours and fonts')
    await visit(visitor, '/')
    expect(await visitor.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--sun').trim())).toBe('#fbab05')
  })

  test('a colour is typed short, picked from the square, and refused when it is not one', async ({ page }) => {
    await open(page, 'theme')
    const code = page.getByLabel('Page background, Light', { exact: true })
    const square = page.getByLabel('Page background, Light: pick a colour')
    await code.fill('FC0')
    await code.blur()
    await expect(code).toHaveValue('#ffcc00')
    await expect(square).toHaveValue('#ffcc00')
    await square.fill('#ddeeff')
    await expect(code).toHaveValue('#ddeeff')
    await code.fill('blue')
    await page.getByRole('button', { name: 'Save colours and fonts' }).click()
    await expect(page.getByText('Use six letters or numbers after the #')).toBeVisible()
    await expect(page.getByText('Some details need another look. They are marked above.')).toBeVisible()
    await expect(code).toBeFocused()
    await page.getByRole('button', { name: 'Discard changes' }).click()
    await expect(code).toHaveValue('#f4efe6')
    await expect(page.getByText('Use six letters or numbers after the #')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Save colours and fonts' })).toBeDisabled()
  })

  test('every font on offer reaches the site', async ({ page, openAs }) => {
    test.slow()
    const visitor = await openAs(null)
    await open(page, 'theme')
    const read = (part: string) =>
      visitor.locator(part).first().evaluate(async (element) => {
        await document.fonts.ready
        const family = getComputedStyle(element).fontFamily.split(',')[0]!.replaceAll(/["']/g, '')
        return { family, here: [...document.fonts].some((face) => face.family.replaceAll(/["']/g, '') === family && face.status === 'loaded') }
      })
    const check = async (label: string, part: string, fonts: Record<string, string>) => {
      for (const [value, family] of Object.entries(fonts)) {
        const box = page.getByLabel(label, { exact: true })
        if ((await box.inputValue()) !== value) {
          await box.selectOption(value)
          await save(page, 'colours and fonts')
        }
        await visit(visitor, '/privacy')
        await expect.poll(() => read(part), `${label}: ${value}`).toEqual({ family, here: true })
        // The sample beside the choice is set in the very same face.
        const sample = page.getByText(label === 'Headings' ? 'A union starts between two people.' : /^Kente is made in narrow strips/)
        await expect(sample).toHaveCSS('font-family', new RegExp(`^["']?${family}`))
      }
    }
    await check('Headings', 'h1', { cormorant: 'Cormorant Garamond', playfair: 'Playfair Fitted', lora: 'Lora Fitted', jakarta: 'Jakarta Fitted' })
    await check('Everything else', 'header nav a', { jakarta: 'Plus Jakarta Sans Variable', inter: 'Inter Variable', source: 'Source Sans Fitted' })
  })
})

test('every picture slot takes a picture, its description and its credit, and gives the supplied one back', async ({ page, openAs }) => {
  test.slow()
  const visitor = await openAs(null)
  await open(page, 'pictures')
  const DESCRIBED = ['Portrait made of dots', 'Picture under the lamp', 'Join: chapter', 'Join: Leadership Academy', 'Join: Cooperative Fund', 'Join: policy, partnership or press']
  const JOINS = { 'Join: chapter': 'chapter', 'Join: Leadership Academy': 'academy', 'Join: Cooperative Fund': 'fund', 'Join: policy, partnership or press': 'policy' }
  const alt = (label: string) => page.getByLabel(`${label}, described in words`)
  const credit = (label: string) => page.getByLabel(`${label}, photo credit`)
  const originals = new Map<string, string>()
  for (const label of DESCRIBED) originals.set(label, await alt(label).inputValue())

  const urls: Record<string, string> = {}
  for (const [i, label] of DESCRIBED.entries()) {
    urls[label] = await choose(page, label, `slot-${i}`, `rgb(${40 * i}, 120, 90)`)
    await expect(alt(label)).toHaveValue('')
    if (label in JOINS) await expect(credit(label)).toHaveValue('')
  }
  await page.getByRole('button', { name: 'Save pictures' }).click()
  await expect(page.getByText('Say what the picture shows')).toHaveCount(DESCRIBED.length)
  for (const label of DESCRIBED) await alt(label).fill(`What ${label} shows`)
  for (const label of Object.keys(JOINS)) await credit(label).fill(`Credit of ${label}`)
  await save(page, 'pictures')

  await visit(visitor, '/about')
  await expect(visitor.getByRole('img', { name: 'What Portrait made of dots shows' })).toBeVisible()
  await expect(visitor.getByRole('img', { name: 'What Picture under the lamp shows' })).toHaveAttribute('src', urls['Picture under the lamp']!)
  for (const [label, path] of Object.entries(JOINS)) {
    await visit(visitor, `/join?path=${path}`)
    await expect(visitor.getByRole('img', { name: `What ${label} shows` })).toHaveAttribute('src', urls[label]!)
    await loaded(visitor, urls[label]!)
    await expect(visitor.getByText(`Photo: Credit of ${label}`)).toBeVisible()
  }

  // An emptied credit takes its corner with it.
  await credit('Join: chapter').fill('')
  await save(page, 'pictures')
  await visit(visitor, '/join?path=chapter')
  await expect(visitor.getByRole('img', { name: 'What Join: chapter shows' })).toBeVisible()
  await expect(visitor.locator('figcaption')).toHaveCount(0)

  for (const label of DESCRIBED) {
    await useSupplied(page, label)
    await expect(alt(label)).toHaveValue(originals.get(label)!)
  }
  await save(page, 'pictures')
  for (const [label, path] of Object.entries(JOINS)) {
    await visit(visitor, `/join?path=${path}`)
    await expect(visitor.getByRole('img', { name: originals.get(label)! })).toHaveAttribute('src', `/images/derived/join-${path}-1920.webp`)
    await expect(visitor.getByText(/^Photo: .+, Unsplash$/)).toBeVisible()
  }
})

test('the picture picker searches, brings along what the library knows, and takes a web address', async ({ page }) => {
  await open(page, 'pictures')
  await choose(page, 'Join: chapter', 'known-picture')
  await page.goto('/admin/media')
  await page.getByRole('button', { name: 'Open known-picture' }).click()
  const file = page.getByRole('dialog', { name: 'known-picture' })
  await file.getByLabel('Alt text').fill('What the library says')
  await file.getByLabel('Credit').fill('Ama Mensah')
  await file.getByRole('button', { name: 'Save details' }).click()
  await expect(file.getByText('Details saved.')).toBeVisible()

  await open(page, 'pictures')
  await field(page, 'Join: chapter').getByRole('button', { name: /^Choose/ }).click()
  const picker = page.getByRole('dialog', { name: 'Choose: join: chapter' })
  await picker.getByRole('searchbox').fill('nothing like this')
  await expect(picker.getByText('No match')).toBeVisible()
  await picker.getByRole('searchbox').fill('ama')
  await picker.getByRole('button', { name: 'Use known-picture' }).click()
  await expect(page.getByLabel('Join: chapter, described in words')).toHaveValue('What the library says')
  await expect(page.getByLabel('Join: chapter, photo credit')).toHaveValue('Ama Mensah')

  await field(page, 'Join: chapter').getByRole('button', { name: /^Replace/ }).click()
  await picker.getByLabel('Or paste a web address').fill('not an address')
  await picker.getByRole('button', { name: 'Use this address' }).click()
  await expect(picker.getByText('Paste a full address that starts with https://')).toBeVisible()
  await picker.getByRole('button', { name: 'Close' }).click()
  await expect(field(page, 'Join: chapter').getByText('known-picture')).toBeVisible()
})

test.describe('effects and features', () => {
  const canvasOnHover = async (visitor: Page) => {
    const picture = visitor.getByRole('main').locator('a img, button img').first()
    await picture.scrollIntoViewIfNeeded()
    await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
    await picture.hover()
    await visitor.mouse.move(400, 500, { steps: 4 })
    await picture.hover({ position: { x: 20, y: 20 } })
  }
  /** Where each switch shows, and what tells a visitor whether it is on. */
  const SWITCHES: [name: string, path: string, isOn: (visitor: Page) => Promise<boolean>, stays?: (visitor: Page) => Promise<void>][] = [
    ['Join form', '/join', async (visitor) => (await visitor.getByRole('link', { name: /Join a campus or high-school chapter/ }).count()) > 0, async (visitor) => expect(visitor.getByRole('heading', { level: 1 })).toBeVisible()],
    ['Join form', '/join?path=academy', async (visitor) => (await visitor.getByRole('main').getByLabel('Full name').count()) > 0],
    ['Newsletter sign-up', '/', async (visitor) => (await visitor.getByRole('contentinfo').getByRole('heading', { name: 'News by email' }).count()) > 0],
    ['Newsletter sign-up', '/join?path=academy', async (visitor) => (await visitor.getByRole('main').getByLabel(/Also email me news/).count()) > 0],
    ['Light and dark switch', '/', async (visitor) => (await visitor.getByRole('banner').getByRole('button', { name: /^Switch to/ }).count()) > 0],
    ['Sketch to mural slider', '/', async (visitor) => (await visitor.getByRole('slider', { name: 'Chalk sketch to finished mural' }).count()) > 0, async (visitor) => expect(visitor.getByRole('img', { name: /^Mural of two/ })).toBeVisible()],
    ['Emblem that comes apart', '/', async (visitor) => (await visitor.locator('#symbol input[type=range]').count()) > 0, async (visitor) => {
      await expect(visitor.locator('#symbol').getByRole('img').first()).toBeVisible()
      await expect(visitor.locator('#symbol').getByText('The two figures')).toBeVisible()
    }],
    ['Falling letters', '/no/such/page', async (visitor) => (await visitor.locator('h1 [data-letter]').count()) > 0, async (visitor) => expect(visitor.getByRole('heading', { level: 1 })).toHaveText(/The rest still holds/)],
    ['Picture made of dots', '/about', async (visitor) => (await visitor.locator('canvas[role=img]').count()) > 0, async (visitor) => expect(visitor.getByRole('img', { name: /drawn in points/ })).toBeVisible()],
    ['Lamp in the dark', '/about', async (visitor) => (await visitor.getByRole('group', { name: 'A lamp over the artwork' }).count()) > 0, async (visitor) => expect(visitor.getByRole('img', { name: /^The whole mural/ })).toBeVisible()],
    ['Departure board', '/publications', async (visitor) => (await visitor.getByRole('button', { name: 'Pause the board' }).count()) > 0],
    ['Letters that lean', '/', async (visitor) => (await visitor.locator('footer [data-letter]').count()) > 0, async (visitor) => expect(visitor.getByRole('contentinfo').getByText('Rewiring the African Mind')).toBeAttached()],
    ['Footer that draws in', '/', async (visitor) => (await visitor.locator('footer').getAttribute('data-settled')) === 'false'],
    ['Fade in on scroll', '/publications', async (visitor) => (await visitor.locator('main [style*="opacity: 0"]').count()) > 0],
    ['Pictures that ripple', '/library?tab=mural', async (visitor) => { await canvasOnHover(visitor); return visitor.locator('main canvas').first().waitFor({ state: 'attached', timeout: 1500 }).then(() => true, () => false) }],
  ]

  for (const [name, path, isOn, stays] of SWITCHES) {
    test(`${name}, on ${path}, switches both ways`, async ({ page, openAs }) => {
      const visitor = await openAs(null)
      await visit(visitor, path)
      await expect.poll(() => isOn(visitor), 'on').toBe(true)
      await open(page, 'features')
      await page.getByRole('switch', { name }).click()
      await save(page, 'effects and features')
      await visit(visitor, path)
      await stays?.(visitor)
      await expect.poll(() => isOn(visitor), 'off').toBe(false)
      await page.getByRole('switch', { name }).click()
      await save(page, 'effects and features')
      await visit(visitor, path)
      await expect.poll(() => isOn(visitor), 'on again').toBe(true)
    })
  }

  test('without the light and dark switch, everybody gets the theme chosen under Brand', async ({ page, openAs, call }) => {
    const visitor = await openAs(null)
    const isDark = () => visitor.locator('html').evaluate((root) => root.classList.contains('dark'))
    await visit(visitor, '/')
    await visitor.getByRole('banner').getByRole('button', { name: /^Switch to/ }).click()
    expect(await isDark()).toBe(true)
    await call('admin', 'PUT', '/site-settings', { key: 'brand', value: { ...first!.brand, default_theme: 'light' } })
    await open(page, 'features')
    await page.getByRole('switch', { name: 'Light and dark switch' }).click()
    await save(page, 'effects and features')
    await visit(visitor, '/')
    expect(await isDark()).toBe(false)
    await visitor.setViewportSize({ width: 390, height: 780 })
    await visitor.getByRole('button', { name: 'Open menu' }).click()
    await expect(visitor.getByRole('button', { name: /^Switch to/ })).toHaveCount(0)
  })

  test('with the dots off, the figures still stand out on a dark page', async ({ openAs, call }) => {
    await call('admin', 'PUT', '/site-settings', { key: 'features', value: { ...first!.features, particles: false } })
    const visitor = await openAs(null)
    const portrait = visitor.getByRole('img', { name: /drawn in points/ })
    await visit(visitor, '/about')
    await expect(portrait).toHaveAttribute('src', '/images/derived/emblem-960.webp')
    await visitor.emulateMedia({ colorScheme: 'dark' })
    await visit(visitor, '/about')
    await expect(portrait).toHaveAttribute('src', '/images/derived/emblem-inverse-960.webp')
    await loaded(visitor, '/images/derived/emblem-inverse-960.webp')
  })
})

test('search and sharing: the titles and descriptions reach the page', async ({ page, openAs }) => {
  const visitor = await openAs(null)
  const seen = async (path: string, title: string, description: string | RegExp) => {
    await visit(visitor, path)
    await expect(visitor).toHaveTitle(title)
    await expect(visitor.locator('meta[name=description]')).toHaveAttribute('content', description)
  }
  const entry = (name: string) => page.getByRole('listitem').filter({ has: page.getByRole('heading', { level: 3, name, exact: true }) })
  const add = page.getByRole('button', { name: 'Add a page' })
  await open(page, 'seo')
  await page.getByLabel('Title', { exact: true }).first().fill('A new home title')
  await page.getByLabel('Description', { exact: true }).first().fill('A new home description')
  await add.click()
  await entry('About').getByLabel('Title', { exact: true }).fill('A new about title')
  await entry('About').getByLabel('Description', { exact: true }).fill('A new about description')
  await expect(entry('About').getByRole('figure').getByText('A new about title')).toBeVisible()
  await expect(entry('About').getByRole('figure').getByText('A new about description')).toBeVisible()
  await add.click()
  await entry('Our work').getByLabel('Page', { exact: true }).selectOption('Join')
  await entry('Join').getByLabel('Title', { exact: true }).fill('A new join title')
  await page.getByRole('button', { name: 'Move the Join page up' }).click()
  await expect(page.getByRole('heading', { level: 3 })).toHaveText(['Join', 'About'])
  const picture = await choose(page, 'Sharing image', 'to-share')
  await expect(entry('About').locator('figure img')).toHaveAttribute('src', picture)
  await save(page, 'search and sharing')
  await seen('/', 'A new home title', 'A new home description')
  await seen('/about', 'A new about title', 'A new about description')
  // What is left empty comes from Site wording.
  await seen('/join', 'A new join title', /^Four pathways into RAU-PAM/)

  await page.getByRole('button', { name: 'Remove the About page' }).click()
  await useSupplied(page, 'Sharing image')
  await save(page, 'search and sharing')
  await seen('/about', 'About | RAU-PAM', /^The mandate, structure/)
  await seen('/join', 'A new join title', /^Four pathways into RAU-PAM/)
})

test('the sample notice changes, goes and comes back', async ({ page, openAs }) => {
  const visitor = await openAs(null)
  const notice = visitor.getByRole('complementary', { name: 'Site notice' })
  await open(page, 'notice')
  const words = page.getByRole('textbox', { name: 'Notice', exact: true })
  await words.fill('')
  await page.getByRole('button', { name: 'Save sample notice' }).click()
  await expect(page.getByText('Write the notice, or switch it off')).toBeVisible()
  await words.fill('Only a rehearsal.')
  await save(page, 'sample notice')
  await visit(visitor, '/library')
  await expect(notice).toHaveText('Only a rehearsal.')
  await page.getByRole('switch', { name: 'Show the notice' }).click()
  await words.fill('')
  await save(page, 'sample notice')
  await visit(visitor, '/library')
  await expect(notice).toHaveCount(0)
  await page.getByRole('switch', { name: 'Show the notice' }).click()
  await words.fill('Back again.')
  await save(page, 'sample notice')
  await visit(visitor, '/library')
  await expect(notice).toHaveText('Back again.')
})

test.describe('the settings page', () => {
  const nav = (page: Page) => page.getByRole('navigation', { name: 'Settings sections' })
  const question = (page: Page) => page.getByRole('dialog', { name: 'Leave without saving?' })

  test('every section opens from the list on a computer and from the box on a phone, with a link to where it shows', async ({ page }) => {
    await open(page, 'brand')
    const names = await nav(page).getByRole('button').allTextContents()
    expect(names).toHaveLength(18)
    const addresses = new Set<string>()
    for (const name of names) {
      await nav(page).getByRole('button', { name, exact: true }).click()
      await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible()
      await expect(nav(page).getByRole('button', { name, exact: true })).toHaveAttribute('aria-current', 'true')
      await expect(page.getByRole('button', { name: `Save ${name.toLowerCase()}`, exact: true })).toBeDisabled()
      addresses.add(page.url())
      const link = page.getByRole('link', { name: /^View on site/ })
      if (await link.count()) await expect(link).toHaveAttribute('target', '_blank')
    }
    expect(addresses.size).toBe(18)
    await page.setViewportSize({ width: 390, height: 780 })
    for (const name of names) {
      await page.getByLabel('Section', { exact: true }).selectOption({ label: name })
      await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${name} on a phone`).toBeLessThanOrEqual(390)
    }
  })

  test('what is changed can be discarded, section by section', async ({ page }) => {
    await open(page, 'brand')
    const switched = (name: string) => async () => page.getByRole('switch', { name, exact: true }).click()
    const typed = (label: string) => async () => page.getByLabel(label, { exact: true }).first().fill('Changed')
    for (const [section, name, change] of [
      ['Brand', 'brand', typed('Tagline')],
      ['Colours and fonts', 'colours and fonts', typed('Panels, Light')],
      ['Pictures', 'pictures', typed('Join: chapter, photo credit')],
      ['Effects and features', 'effects and features', switched('All animations')],
      ['Home opening', 'home opening', typed('Headline')],
      ['Home sections', 'home sections', async () => page.getByRole('button', { name: 'Move Our symbol up' }).click()],
      ['Search and sharing', 'search and sharing', async () => page.getByRole('button', { name: 'Add a page' }).click()],
      ['Sample notice', 'sample notice', switched('Show the notice')],
    ] as const) {
      await nav(page).getByRole('button', { name: section, exact: true }).click()
      const form = page.locator('form').filter({ has: page.getByRole('heading', { level: 2, name: section, exact: true }) })
      const state = () => form.evaluate((form) => JSON.stringify([...form.querySelectorAll<HTMLInputElement>('input, textarea, select, [role=switch], h3, li')].map((each) => (each.role === 'switch' ? each.ariaChecked : (each.value || each.textContent)))))
      const before = await state()
      await change()
      await expect(page.getByText('Not saved yet')).toBeVisible()
      expect(await state(), section).not.toBe(before)
      await page.getByRole('button', { name: 'Discard changes' }).click()
      await expect.poll(state, section).toBe(before)
      await expect(page.getByRole('button', { name: `Save ${name}`, exact: true })).toBeDisabled()
    }
  })

  test('nobody leaves with unsaved changes unasked, also after a first look elsewhere', async ({ page }) => {
    await page.goto('/admin')
    const cms = page.getByRole('navigation', { name: 'CMS' })
    await cms.getByRole('link', { name: 'Settings' }).click()
    const tagline = page.getByLabel('Tagline')
    await tagline.fill('Not saved')
    await nav(page).getByRole('button', { name: 'Pictures' }).click()
    await expect(nav(page).getByRole('button', { name: 'Brand Not saved' })).toBeVisible()

    // The link to the page that is already open loses nothing, and does not switch the question off.
    await cms.getByRole('link', { name: 'Settings' }).click()
    await expect(question(page)).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 2, name: 'Brand' })).toBeVisible()
    await expect(tagline).toHaveValue('Not saved')

    await cms.getByRole('link', { name: 'Media' }).click()
    await expect(question(page)).toContainText('Brand')
    await question(page).getByRole('button', { name: 'Cancel' }).click()
    await expect(tagline).toHaveValue('Not saved')
    await page.goBack()
    await question(page).getByRole('button', { name: 'Leave and lose changes' }).click()
    await expect(page).toHaveURL('/admin')
    await cms.getByRole('link', { name: 'Settings' }).click()
    await expect(tagline).toHaveValue('Rewiring the African Mind')
  })

  test('the link to Settings and the list of sections keep the address right', async ({ page }) => {
    await open(page, 'theme')
    await page.getByRole('navigation', { name: 'CMS' }).getByRole('link', { name: 'Settings' }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'Brand' })).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('heading', { level: 2, name: 'Colours and fonts' })).toBeVisible()
    // Saving a section opened while another was being changed keeps that section open.
    await page.getByLabel('Panels, Light', { exact: true }).fill('#fafafa')
    await nav(page).getByRole('button', { name: 'Sample notice' }).click()
    await nav(page).getByRole('button', { name: 'Colours and fonts Not saved' }).click()
    await save(page, 'colours and fonts')
    await expect(page).toHaveURL(/section=theme$/)
    await expect(page.getByRole('heading', { level: 2, name: 'Colours and fonts' })).toBeVisible()
  })

  test('words kept with a picture or a social link are found from Site wording', async ({ page, call }) => {
    await call('admin', 'PUT', '/site-settings', { key: 'social', value: { links: [{ label: 'Mastodon', url: 'https://example.org/raupam' }] } })
    await open(page, 'words')
    const search = page.getByLabel('Find a sentence')
    await search.fill('ali mkumbwa')
    await page.getByRole('button', { name: 'Open Pictures' }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'Pictures' })).toBeVisible()
    await nav(page).getByRole('button', { name: 'Site wording' }).click()
    await search.fill('mastodon')
    await expect(page.getByRole('button', { name: 'Open Social links' })).toBeVisible()
    await call('admin', 'PUT', '/site-settings', { key: 'social', value: first!.social })
  })

  test('a window that saved a setting still takes the changes of others afterwards', async ({ page, call }) => {
    await open(page, 'notice')
    await page.getByRole('textbox', { name: 'Notice', exact: true }).fill('From this window.')
    await save(page, 'sample notice')
    // On to the site without a new page load.
    await page.evaluate(() => {
      history.pushState({}, '', '/library')
      window.dispatchEvent(new PopStateEvent('popstate', { state: {} }))
    })
    const notice = page.getByRole('complementary', { name: 'Site notice' })
    await expect(notice).toHaveText('From this window.')
    await call('admin', 'PUT', '/site-settings', { key: 'notice', value: { enabled: true, text: 'From a colleague.' } })
    await expect.poll(async () => {
      await page.evaluate(() => window.dispatchEvent(new Event('focus')))
      return notice.textContent()
    }).toBe('From a colleague.')
  })
})
