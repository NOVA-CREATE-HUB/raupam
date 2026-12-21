import type { Locator, Page } from '@playwright/test'
import { withItems } from '../support/made'
import { visit } from '../support/pages'
import { expect, test } from '../support/test'

const pressed = (control: Locator, yes: boolean) => expect(control).toHaveAttribute('aria-pressed', String(yes))

test.describe('the header', () => {
  test('“More” holds the links there is no room for', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 })
    await visit(page, '/')
    const banner = page.getByRole('banner')
    const more = banner.getByRole('button', { name: 'More' })
    await more.click()
    await expect(more).toHaveAttribute('aria-expanded', 'true')
    const last = banner.getByRole('link', { name: 'Constitution' })
    await expect(last).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(last).toBeHidden()
    await expect(more).toBeFocused()
    await more.click()
    await page.getByRole('heading', { level: 1 }).click()
    await expect(last).toBeHidden()
    await more.click()
    await last.click()
    await expect(page).toHaveURL('/constitution')
    await expect(last).toBeHidden()
  })

  test('on a phone the menu closes on its button, on the page it is on, and switches the theme', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 780 })
    await visit(page, '/about')
    const open = page.getByRole('button', { name: 'Open menu' })
    const menu = page.getByRole('dialog', { name: 'Menu' })
    await open.click()
    await menu.getByRole('button', { name: 'Switch to dark theme' }).click()
    await expect(page.locator('html')).toHaveClass(/\bdark\b/)
    await menu.getByRole('button', { name: 'Close menu' }).click()
    await expect(menu).toHaveCount(0)
    await open.click()
    await menu.getByRole('link', { name: 'About' }).click()
    await expect(menu).toHaveCount(0)
    await expect(page).toHaveURL('/about')
    await open.click()
    await menu.getByRole('link', { name: 'Join', exact: true }).click()
    await expect(page).toHaveURL('/join')
    // The page can scroll again once the menu is gone. A new page starts at its top, so it is waited for first.
    await expect(page.getByRole('link', { name: /^Join a campus/ })).toBeVisible()
    await page.mouse.wheel(0, 400)
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100)
  })

  test('the logo leads home from anywhere', async ({ page }) => {
    await visit(page, '/no/such/page')
    await page.getByRole('banner').getByRole('link', { name: /RAU-PAM.* home/ }).click()
    await expect(page).toHaveURL('/')
  })
})

test.describe('the home page', () => {
  test('the picture slider moves with its two words and by dragging', async ({ page }) => {
    await visit(page, '/')
    const slider = page.getByRole('slider', { name: 'Chalk sketch to finished mural' })
    await page.getByRole('button', { name: 'Chalk sketch' }).click()
    await expect(slider).toHaveValue('0')
    await page.getByRole('button', { name: 'Finished mural' }).click()
    await expect(slider).toHaveValue('100')
    const box = (await slider.boundingBox())!
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2, { steps: 5 })
    await page.mouse.up()
    await expect(slider).toHaveValue(/^2[3-6]$/)
  })

  test('each engine opens beside the loop, by mouse and by keyboard', async ({ page }) => {
    await visit(page, '/')
    const engines = page.getByRole('region', { name: 'Three production engines' })
    const tabs = engines.getByRole('tab')
    await expect(tabs).toHaveCount(3)
    for (let i = 2; i >= 0; i--) {
      await tabs.nth(i).click()
      await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true')
      const name = (await tabs.nth(i).textContent())!
      await expect(engines.getByRole('tabpanel', { name }).getByRole('heading', { level: 3 })).toHaveText(name)
    }
    for (const [key, at] of [['ArrowRight', 1], ['End', 2], ['ArrowRight', 0], ['ArrowLeft', 2], ['Home', 0]] as const) {
      await page.keyboard.press(key)
      await expect(tabs.nth(at)).toBeFocused()
      await expect(tabs.nth(at)).toHaveAttribute('aria-selected', 'true')
    }
    await engines.getByRole('link', { name: 'See all our work' }).click()
    await expect(page).toHaveURL('/work')
  })

  test('the emblem comes apart and together, and each part can be singled out', async ({ page }) => {
    await visit(page, '/')
    const symbol = page.locator('#symbol')
    await symbol.scrollIntoViewIfNeeded()
    const slider = symbol.getByRole('slider', { name: 'Take the emblem apart' })
    await symbol.getByRole('button', { name: 'Apart' }).click()
    await expect(slider).toHaveValue('100')
    await expect(slider).toHaveAttribute('aria-valuetext', 'Apart')
    await symbol.getByRole('button', { name: 'Together' }).click()
    await expect(slider).toHaveValue('0')
    await expect(slider).toHaveAttribute('aria-valuetext', 'Together')
    await slider.focus()
    await page.keyboard.press('ArrowRight')
    await expect(slider).toHaveValue('4')
    const parts = symbol.locator('button[aria-pressed]')
    await expect(parts).toHaveCount(4)
    for (const part of await parts.all()) {
      await part.click()
      await pressed(part, true)
      await expect(symbol.locator('button[aria-pressed=true]')).toHaveCount(1)
    }
    await parts.last().click()
    await pressed(parts.last(), false)
    await symbol.getByRole('link', { name: 'See the mural' }).click()
    await expect(page).toHaveURL('/library?tab=mural')
  })

  test('every pillar, publication and pathway opens its own page', async ({ page }) => {
    test.setTimeout(60_000)
    await visit(page, '/')
    const pillars = page.getByRole('region', { name: '12 foundational pillars' })
    await expect(pillars.getByRole('listitem')).toHaveCount(12)
    await pillars.getByRole('listitem').nth(6).getByRole('link').click()
    await expect(page).toHaveURL(/\/work\/pillars\/./)
    await page.goBack()
    const latest = page.getByRole('region', { name: 'Latest publications' })
    await expect(latest.getByRole('heading', { level: 3 })).toHaveCount(3)
    const title = await latest.getByRole('heading', { level: 3 }).first().textContent()
    await latest.getByRole('heading', { level: 3 }).first().click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title!)
    for (const path of ['chapter', 'academy', 'fund', 'policy']) {
      await visit(page, '/')
      await page.locator(`[data-part=join] a[href$="path=${path}"]`).click()
      await expect(page).toHaveURL(`/join?path=${path}`)
      await expect(page.getByRole('main').locator('form')).toBeVisible()
    }
  })
})

test('the board on Publications pauses, plays and leads to the title it shows', async ({ page }) => {
  await page.clock.install()
  await visit(page, '/publications')
  const board = page.getByRole('region', { name: 'Latest publications' })
  const read = board.getByRole('link')
  const first = (await read.getAttribute('href'))!
  await expect(async () => {
    await page.clock.runFor(1000)
    expect(await read.getAttribute('href')).not.toBe(first)
  }).toPass({ timeout: 15_000 })
  await board.getByRole('button', { name: 'Pause the board' }).click()
  const held = (await read.getAttribute('href'))!
  await page.clock.runFor(20_000)
  await expect(read).toHaveAttribute('href', held)
  await board.getByRole('button', { name: 'Play the board' }).click()
  await page.clock.runFor(7000)
  await expect(read).not.toHaveAttribute('href', held)
  const now = (await read.getAttribute('href'))!
  await read.click()
  await expect(page).toHaveURL(now)
})

test.describe('with less motion', () => {
  test.use({ reducedMotion: 'reduce' })
  test('the board turns to the next title at a press, and round to the first', async ({ page }) => {
    await visit(page, '/publications')
    const board = page.getByRole('region', { name: 'Latest publications' })
    const titles = await board.getByRole('listitem').allTextContents()
    for (let i = 1; i <= titles.length; i++) {
      await board.getByRole('button', { name: 'Next title' }).click()
      await expect(board.getByRole('link')).toContainText(titles[i % titles.length]!)
    }
  })
})

test('Publications: each type shows its own, and the page of one leads on and back', async ({ page }) => {
  await visit(page, '/publications')
  const types = page.getByRole('navigation', { name: 'Type' })
  const rows = page.locator('main ol > li')
  const all = await types.getByRole('link').count()
  expect(all).toBeGreaterThan(3)
  for (let i = 1; i < all; i++) {
    const choice = types.getByRole('link').nth(i)
    await choice.click()
    await expect(choice).toHaveAttribute('aria-current', 'true')
    await expect(page).toHaveURL(/\?type=/)
    await expect(rows).toHaveCount(Number((await choice.textContent())!.match(/(\d+)$/)![1]))
  }
  await rows.first().getByRole('link').click()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page).toHaveURL(/\/publications\/./)
  const next = page.getByRole('navigation', { name: 'Next publication' }).getByRole('link')
  const to = await next.getAttribute('href')
  await next.click()
  await expect(page).toHaveURL(to!)
  await page.getByRole('link', { name: 'All publications' }).click()
  await expect(page).toHaveURL('/publications')
})

test('Programmes: both filters work together, and an empty choice offers a way back', async ({ page }) => {
  const pillars = await (await page.request.get('/api/content?type=pillar&limit=200')).json()
  const [one, two] = pillars.items
  await withItems(page, 'initiative', [
    { title: 'Campus one', pillar_id: one.id, details: { level: 'campus' } },
    { title: 'National one', pillar_id: one.id, details: { level: 'national' } },
    { title: 'Campus two', pillar_id: two.id, details: { level: 'campus' } },
    { title: 'Everywhere', pillar_id: null, details: { level: '' } },
  ])
  await visit(page, '/programmes')
  const level = page.getByRole('navigation', { name: 'Chapter level' })
  const pillar = page.getByRole('navigation', { name: 'Pillar', exact: true })
  const shown = (...titles: string[]) => expect(page.locator('main ol > li').locator('h2, h3')).toHaveText(titles)
  await expect(page.getByRole('heading', { level: 2, name: 'Across the pillars' })).toBeVisible()
  await level.getByRole('link', { name: /^National/ }).click()
  await shown('National one')
  await expect(page.getByText('Showing 1 of 4')).toBeVisible()
  await pillar.getByRole('link', { name: new RegExp(two.title) }).click()
  await expect(page).toHaveURL(`/programmes?level=national&pillar=${two.slug}`)
  await expect(page.getByText('No programmes match this choice yet.')).toBeVisible()
  await page.reload()
  await expect(page.getByText('No programmes match this choice yet.')).toBeVisible()
  await page.getByRole('link', { name: 'Show all programmes' }).click()
  await expect(page.getByText('Showing 4 of 4')).toBeVisible()
  await expect(page).toHaveURL('/programmes')
})

test('Our work: a pillar leads to the ones beside it, round the end, and back to its place in the list', async ({ page }) => {
  const { items } = await (await page.request.get('/api/content?type=pillar&limit=200')).json()
  items.sort((a: { details: { number: number } }, b: { details: { number: number } }) => a.details.number - b.details.number)
  await visit(page, `/work/pillars/${items[0].slug}`)
  const beside = page.getByRole('navigation', { name: 'All 12 pillars' })
  await beside.getByRole('link', { name: /^Previous pillar/ }).click()
  await expect(page).toHaveURL(`/work/pillars/${items.at(-1).slug}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(items.at(-1).title)
  await beside.getByRole('link', { name: /^Next pillar/ }).click()
  await beside.getByRole('link', { name: /^Next pillar/ }).click()
  await expect(page).toHaveURL(`/work/pillars/${items[1].slug}`)
  await page.getByRole('main').getByRole('link', { name: 'All 12 pillars' }).click()
  await expect(page).toHaveURL(`/work?tab=pillars#${items[1].slug}`)
  await expect(page.locator(`#${items[1].slug}`)).toBeInViewport()
})

test.describe('the Library', () => {
  const viewer = (page: Page) => page.getByRole('dialog')
  const position = (page: Page) => viewer(page).getByText(/^\D*, ?\d+ of \d+$|\d+ of \d+$/)

  test('a work opens, turns both ways round, and closes in every way there is', async ({ page }) => {
    test.setTimeout(60_000)
    await visit(page, '/library?tab=mural')
    const works = page.getByRole('link', { name: /^Open / })
    const open = () => works.nth(1).click()
    await open()
    await expect(position(page)).toContainText('2 of 7')
    await viewer(page).getByRole('button', { name: /^Previous: / }).click()
    await viewer(page).getByRole('button', { name: /^Previous: / }).click()
    await expect(position(page)).toContainText('7 of 7')
    await viewer(page).getByRole('button', { name: /^Next: / }).click()
    await expect(position(page)).toContainText('1 of 7')
    // However many works were turned, one step back is the wall.
    await page.goBack()
    await expect(viewer(page)).toHaveCount(0)
    await expect(page).toHaveURL('/library?tab=mural')

    const ways: (() => Promise<unknown>)[] = [
      () => viewer(page).getByRole('button', { name: 'Close' }).click(),
      () => page.keyboard.press('Escape'),
      () => page.mouse.click(4, 450),
    ]
    for (const close of ways) {
      await open()
      await expect(viewer(page)).toBeVisible()
      await close()
      await expect(viewer(page)).toHaveCount(0)
      await expect(page).toHaveURL('/library?tab=mural')
      await expect(works.nth(1)).toBeFocused()
      await expect(works.nth(1)).toBeInViewport()
    }
    await page.goForward()
    await expect(viewer(page)).toBeVisible()
    await page.reload()
    await expect(viewer(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL('/library?tab=mural')
  })

  test('a shared link opens the work over its wall, and closing it stays in the Library', async ({ page }) => {
    await visit(page, '/library/paint-and-brick')
    await expect(viewer(page)).toBeVisible()
    await viewer(page).getByRole('button', { name: 'Close' }).click()
    await expect(page).toHaveURL('/library?tab=mural')
    await expect(page.getByRole('tab', { name: 'The mural' })).toHaveAttribute('aria-selected', 'true')
  })
})

test('the lamp on the About page follows the keyboard and the pointer, and the lights go on and off', async ({ page }) => {
  await visit(page, '/about')
  const lamp = page.getByRole('group', { name: 'A lamp over the artwork' })
  await lamp.scrollIntoViewIfNeeded()
  const lit = lamp.locator('img').nth(1)
  const beam = async () => (await lit.evaluate((image: HTMLElement) => image.style.clipPath)).match(/[\d.]+/g)!.map(Number)
  const width = (await lamp.boundingBox())!.width
  await expect.poll(async () => (await beam())[0]).toBeGreaterThan(80)
  await page.getByRole('button', { name: 'Lights on' }).click()
  await expect.poll(async () => (await beam())[0]).toBeGreaterThan(width * 0.5)
  await page.getByRole('button', { name: 'Lights off' }).click()
  await expect.poll(async () => (await beam())[0]).toBeLessThan(width * 0.3)
  await lamp.focus()
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight')
  await expect.poll(async () => (await beam())[1]).toBeGreaterThan(width * 0.85)
})

test('the headline of the 404 page plays again', async ({ page }) => {
  await visit(page, '/no/such/page')
  const again = page.getByRole('button', { name: 'Play again' })
  await expect(again).toBeVisible({ timeout: 15_000 })
  const letter = page.locator('h1 [data-line=risen] [data-letter]').first()
  const place = () => letter.evaluate((element) => element.getBoundingClientRect().top)
  const rest = await place()
  await again.click()
  await expect.poll(place).not.toBeCloseTo(rest, 0)
  await expect.poll(place, { timeout: 15_000 }).toBeCloseTo(rest, 0)
  for (const name of ['About', 'Library']) await expect(page.getByRole('navigation', { name: 'Other pages' }).getByRole('link', { name })).toBeVisible()
})

test('the chapter finder narrows by level and country, and says so when nothing is left', async ({ page }) => {
  await withItems(page, 'chapter', [
    { title: 'Legon Chapter', summary: 'Meets weekly.', details: { level: 'campus', country: 'Ghana', contact_email: 'legon@example.com' } },
    { title: 'Accra High Chapter', details: { level: 'high_school', country: 'Ghana', contact_email: '' } },
    { title: 'Nairobi Chapter', details: { level: 'campus', country: ' Kenya ', contact_email: 'nairobi@example.com' } },
    { title: 'Ghana National Chapter', details: { level: 'national', country: 'Ghana', contact_email: '' } },
  ])
  await visit(page, '/join')
  const finder = page.getByRole('region', { name: 'Find a chapter' })
  const names = finder.getByRole('heading', { level: 3 })
  await expect(names).toHaveCount(4)
  await expect(finder.getByRole('link', { name: 'legon@example.com' })).toHaveAttribute('href', 'mailto:legon@example.com')
  const campus = finder.getByRole('button', { name: /^Campus/ })
  await campus.click()
  await pressed(campus, true)
  await expect(names).toHaveText(['Legon Chapter', 'Nairobi Chapter'])
  await finder.getByLabel('Country').selectOption('Kenya')
  await expect(names).toHaveText(['Nairobi Chapter'])
  await expect(finder.getByRole('status')).toHaveText('1 chapter')
  await finder.getByRole('button', { name: /^National/ }).click()
  await expect(finder.getByText('No chapter matches these filters yet.')).toBeVisible()
  await finder.getByRole('button', { name: 'Show every chapter' }).click()
  await expect(names).toHaveCount(4)
  await expect(finder.getByLabel('Country')).toHaveValue('')
})
