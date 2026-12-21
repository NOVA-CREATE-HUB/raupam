import type { Locator, Page } from '@playwright/test'
import { MESSAGE_GROUPS, MESSAGES, type Word, WORDS } from '../../backend/src/shared/words'
import { openSettings, saveSettings } from '../support/cms'
import { expect, test } from '../support/own'
import { visit } from '../support/pages'

/**
 * Every field of the sections of Settings that hold words, changed in the CMS and looked for on the site.
 * These have a server of their own, so they may leave the settings of the whole site as they like.
 */
test.use({ role: 'admin', refusals: [/^PUT \/api\/site-settings 400$/] })
test.describe.configure({ mode: 'default' })

const KEYS = ['brand', 'story', 'symbol', 'rhythm', 'navigation', 'join', 'contact', 'social', 'words', 'messages'] as const
let before: Record<string, any>
let store: (key: string, value: unknown) => Promise<void>
test.beforeEach(async ({ call }) => {
  before = await (await call('admin', 'GET', '/admin/settings')).json()
  store = async (key, value) => {
    const answer = await call('admin', 'PUT', '/site-settings', { key, value })
    expect(answer.status(), await answer.text()).toBe(200)
  }
})
test.afterEach(async () => {
  for (const key of KEYS) await store(key, before[key])
})

const part = (page: Page, name: string) => page.getByRole('main').getByRole('region', { name, exact: true })
const group = (page: Page, name: string) => page.getByRole('group', { name, exact: true })
async function write(editor: Locator, text: string) {
  await editor.press('ControlOrMeta+a')
  await editor.press('Backspace')
  if (text) await editor.pressSequentially(text)
}

test('About page: every field shows, and its lists grow, shrink and change places', async ({ page, openAs }) => {
  test.slow()
  const visitor = await openAs(null)
  await openSettings(page, 'story')
  await page.getByLabel('Heading', { exact: true }).fill('Who we are')
  await write(page.getByRole('textbox', { name: 'Introduction' }), 'One plain line.')

  const mandate = group(page, 'Our mandate')
  const roles = before.story.roles as string[]
  // From the keyboard: Enter starts the next line, Alt with an arrow moves it.
  await mandate.getByLabel('Role 1', { exact: true }).press('Enter')
  await expect(mandate.getByLabel('Role 2', { exact: true })).toBeFocused()
  await page.keyboard.type('A role added')
  await page.keyboard.press('Alt+ArrowUp')
  await expect(mandate.getByLabel('Role 1', { exact: true })).toHaveValue('A role added')
  await mandate.getByRole('button', { name: `Remove ${roles[1]}`, exact: true }).click()

  const shift = group(page, 'The shift we make')
  await shift.getByRole('button', { name: `Remove ${before.story.shift[0].from} line` }).click()
  await shift.getByRole('button', { name: 'Add a line' }).click()
  await shift.getByLabel('From').last().fill('Old habit')
  await shift.getByLabel('To', { exact: true }).last().fill('New habit')
  await shift.getByRole('button', { name: 'Move Old habit line up' }).click()

  const structure = group(page, 'Structure')
  await structure.getByRole('button', { name: 'Add a layer' }).click()
  const layer = structure.locator('details').last()
  await layer.getByLabel('Plans ahead').fill('One season')
  await layer.getByLabel('Role', { exact: true }).fill('Keeps the doors open')
  await layer.getByRole('button', { name: 'Add organ' }).click()
  await layer.getByRole('textbox', { name: 'Organ 1' }).fill('Door keepers')
  await layer.getByLabel('Name', { exact: true }).fill('Village circles')
  await structure.getByRole('button', { name: 'Move Village circles up' }).click()

  const pipeline = group(page, 'Leadership pipeline')
  const stages = before.story.pipeline.length
  await pipeline.getByRole('button', { name: `Remove stage ${stages}` }).click()
  await pipeline.getByRole('button', { name: 'Add a stage' }).click()
  const stage = pipeline.locator('details').last()
  await stage.getByLabel('Ages').fill('8–11')
  await stage.getByLabel('What happens at this stage').fill('Songs and stories.')
  await stage.getByLabel('Name', { exact: true }).fill('First steps')
  for (let at = stages; at > 1; at--) await pipeline.getByRole('button', { name: `Move stage ${at} up` }).click()
  await pipeline.getByRole('button', { name: 'Add mechanism' }).click()
  await pipeline.getByRole('textbox', { name: /^Mechanism/ }).last().fill('A shared meal')

  const safeguards = group(page, 'Safeguards')
  await safeguards.getByRole('button', { name: 'Add safeguard' }).click()
  await safeguards.getByRole('textbox', { name: /^Safeguard/ }).last().fill('Open books')

  const people = group(page, 'Leadership')
  await people.getByRole('button', { name: 'Add a person' }).click()
  const person = people.locator('details').last()
  await person.locator('summary').click()
  await person.getByLabel('Team').fill('Elders')
  await person.getByLabel('About them').fill('Listens first.')
  await person.getByLabel('Name', { exact: true }).fill('Ama Mensah')
  await person.getByLabel('Role', { exact: true }).fill('Convener')
  await saveSettings(page, 'about page')

  await visit(visitor, '/about')
  await expect(visitor.getByRole('heading', { level: 1 })).toHaveText('Who we are')
  await expect(part(visitor, 'Our mandate').getByRole('listitem')).toHaveText(['A role added', roles[0]!, ...roles.slice(2)])
  await expect(part(visitor, 'Our mandate')).toContainText('One plain line.')
  const shifts = part(visitor, 'The shift we make').getByRole('listitem')
  await expect(shifts).toHaveCount(before.story.shift.length)
  await expect(shifts.nth(-2)).toContainText(/Old habit.*New habit/)
  await expect(part(visitor, 'The shift we make')).not.toContainText(before.story.shift[0].from)
  const layers = visitor.locator('#structure ol > li')
  await expect(layers).toHaveCount(before.story.structure.length + 1)
  for (const text of ['Village circles', 'Keeps the doors open', 'One season', 'Door keepers']) await expect(layers.nth(-2)).toContainText(text)
  const steps = visitor.locator('#pipeline ol > li')
  await expect(steps).toHaveCount(stages)
  for (const text of ['Stage 1', 'First steps', '8–11', 'Songs and stories.']) await expect(steps.first()).toContainText(text)
  await expect(visitor.locator('#pipeline').getByText('A shared meal')).toBeVisible()
  await expect(part(visitor, 'Safeguards').getByRole('listitem').last()).toHaveText('Open books')
  const elders = part(visitor, 'Leadership').getByRole('region', { name: 'Elders' })
  for (const text of ['Ama Mensah', 'Convener', 'Listens first.']) await expect(elders).toContainText(text)
})

test('About page: what is optional leaves no label, and empty lists leave no empty parts', async ({ page, openAs }) => {
  test.slow()
  const visitor = await openAs(null)
  const main = visitor.getByRole('main')
  const { structure, pipeline } = before.story
  await store('story', {
    ...before.story,
    structure: [{ ...structure[0], role: '', horizon: '', organs: [] }],
    pipeline: [{ ...pipeline[0], ages: '', body: '' }],
    supports: [],
    leadership: [{ name: 'Ama Mensah', role: '', team: '', bio: '', image_url: '' }],
    roles: ['Same words', 'Same words'],
    safeguards: ['Same words', 'Same words'],
  })
  await visit(visitor, '/about')
  await expect(main.getByText('Same words')).toHaveCount(4)
  await expect(main.getByText('Ama Mensah')).toBeVisible()
  for (const key of ['about.horizon_label', 'about.organs_label', 'about.supports_heading']) await expect(main.getByText(before.words[key], { exact: true })).toHaveCount(0)

  await openSettings(page, 'story')
  await write(page.getByRole('textbox', { name: 'Introduction' }), '')
  // Taken away one by one, as a person would.
  const buttons = page.getByRole('main').getByRole('button', { name: /^Remove / })
  for (let left = await buttons.count(); left > 0; left--) {
    await expect(buttons).toHaveCount(left)
    await buttons.first().click()
  }
  await saveSettings(page, 'about page')
  await store('words', { ...before.words, 'about.constitution_link': '' })
  await visit(visitor, '/about')
  await expect(main.getByRole('heading', { level: 1 })).toHaveText(before.story.heading)
  await expect(main.getByRole('heading', { level: 2 })).toHaveText([before.words['about.closing_heading']])
  await expect(main.getByRole('navigation')).toHaveCount(0)
})

test('our symbol and the annual rhythm', async ({ page, openAs }) => {
  const visitor = await openAs(null)
  const seasons = ['Rains', 'Planting', 'Weeding', 'Harvest']
  await openSettings(page, 'symbol')
  await page.getByLabel('Heading', { exact: true }).fill('The clasped hands')
  await write(page.getByRole('textbox', { name: 'Text' }), 'Two hands, one grip.')
  await saveSettings(page, 'our symbol')
  await openSettings(page, 'rhythm')
  await page.getByLabel('Heading', { exact: true }).fill('Our year')
  await page.getByLabel('Introduction').fill('Four seasons of work.')
  for (const [i, name] of seasons.entries()) {
    await page.getByLabel('Label', { exact: true }).nth(i).fill(name)
    await page.getByLabel('Title', { exact: true }).nth(i).fill(`${name} title`)
    await page.getByLabel('More about it (optional)').nth(i).fill(`${name} text`)
  }
  await page.getByRole('radio', { name: 'Harvest' }).check({ force: true })
  await saveSettings(page, 'annual rhythm')

  await visit(visitor, '/')
  const year = part(visitor, 'Our year')
  const symbol = part(visitor, 'The clasped hands')
  await expect(symbol).toContainText('Two hands, one grip.')
  await expect(year).toContainText('Four seasons of work.')
  for (const name of seasons) await expect(year.getByRole('listitem').filter({ hasText: `${name} title` })).toContainText(`${name} text`)
  await expect(year.locator('li[aria-current=step]')).toContainText('Harvest')

  // Everything optional taken away again.
  await page.getByLabel('Introduction').fill('')
  for (let i = 0; i < 4; i++) await page.getByLabel('More about it (optional)').nth(i).fill('')
  await saveSettings(page, 'annual rhythm')
  await openSettings(page, 'symbol')
  await write(page.getByRole('textbox', { name: 'Text' }), '')
  await saveSettings(page, 'our symbol')
  await visit(visitor, '/')
  await expect(year.getByText('Harvest title')).toBeVisible()
  await expect(year).not.toContainText(/seasons|text/)
  await expect(symbol).not.toContainText('Two hands')
  for (const where of [year, symbol]) expect(await where.locator('p').evaluateAll((all) => all.filter((p) => !p.textContent?.trim()).length)).toBe(0)
})

test('navigation: links are added, moved, removed and chosen, and the button changes', async ({ page, openAs }) => {
  test.slow()
  const visitor = await openAs(null)
  await visitor.setViewportSize({ width: 390, height: 844 })
  const menu = visitor.getByRole('dialog', { name: 'Menu' })
  const links = before.navigation.items as { label: string; href: string }[]
  const labels = page.getByLabel('Label', { exact: true })
  const last = links.length
  await openSettings(page, 'navigation')
  for (let count = last; count < 8; count++) await page.getByRole('button', { name: 'Add a link' }).click()
  await expect(page.getByText('Eight links is the most the menu holds.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add a link' })).toHaveCount(0)
  // A link without a name is not taken.
  await page.getByRole('button', { name: 'Save navigation' }).click()
  await expect(labels.nth(last)).toHaveAttribute('aria-invalid', 'true')
  for (let count = 8; count > last + 1; count--) await page.getByRole('button', { name: 'Remove new link' }).last().click()

  await labels.nth(last).fill('Radio')
  await page.getByLabel('Goes to', { exact: true }).nth(last).selectOption('Another address')
  await page.getByLabel('Address: goes to').fill('https://example.com/radio')
  await page.getByRole('button', { name: 'Move Radio link up' }).click()
  await page.getByRole('button', { name: `Remove ${links[0]!.label} link` }).click()
  await group(page, 'Menu button').getByLabel('Label').fill('Take part')
  await group(page, 'Menu button').getByLabel('Goes to').selectOption('Join: the Cooperative Fund')
  await saveSettings(page, 'navigation')

  await visit(visitor, '/')
  await visitor.getByRole('button', { name: 'Open menu' }).click()
  const names = links.slice(1).map(({ label }) => label)
  names.splice(-1, 0, 'Radio')
  await expect(menu.getByRole('listitem').getByRole('link').filter({ hasText: new RegExp(names.join('|')) })).toHaveText(names)
  await expect(menu.getByRole('link', { name: 'Radio' })).toHaveAttribute('href', 'https://example.com/radio')
  await expect(menu.getByRole('link', { name: 'Take part' })).toHaveAttribute('href', '/join?path=fund')
  await visitor.setViewportSize({ width: 1440, height: 900 })
  await visit(visitor, '/')
  await expect(visitor.getByRole('banner').getByRole('link', { name: 'Take part' })).toBeVisible()
  await expect(visitor.getByRole('contentinfo').getByRole('link', { name: 'Radio' })).toBeVisible()

  // The button always has a name.
  await group(page, 'Menu button').getByLabel('Label').fill('')
  await page.getByRole('button', { name: 'Save navigation' }).click()
  await expect(page.getByText('Name the button')).toBeVisible()
})

test('navigation: the open tab is marked, and the note about the “More” menu says what the site does', async ({ page, openAs }) => {
  const visitor = await openAs(null)
  const more = visitor.getByRole('banner').getByRole('button', { name: before.words['header.more'] })
  await store('navigation', { ...before.navigation, items: [{ label: 'Economy', href: '/work?tab=economy' }, { label: 'Rituals', href: '/work?tab=rituals' }] })
  await visit(visitor, '/work?tab=economy')
  await expect(visitor.getByRole('banner').locator('nav a[aria-current=page]')).toHaveText(['Economy'])

  const long = ['pillars', 'economy', 'training', 'rituals'].map((tab) => ({ label: `A rather long name for ${tab}`, href: `/work?tab=${tab}` }))
  for (const [items, laptop, wide] of [[before.navigation.items.slice(0, 3), false, false], [before.navigation.items, true, false], [long, true, true]] as const) {
    await store('navigation', { ...before.navigation, items })
    await openSettings(page, 'navigation')
    await expect(page.getByLabel('Label', { exact: true })).toHaveCount(items.length + 1)
    await expect(page.getByText(/some links move into the “More” menu/)).toHaveCount(laptop ? 1 : 0)
    await expect(page.getByText(/on every screen/)).toHaveCount(wide ? 1 : 0)
    await visit(visitor, '/')
    for (const [width, folded] of [[1050, laptop], [1440, wide]] as const) {
      await visitor.setViewportSize({ width, height: 900 })
      await expect(more.filter({ visible: true })).toHaveCount(folded ? 1 : 0)
    }
  }
})

test('join page: heading, introduction, the four pathways and both notices', async ({ page, openAs }) => {
  const visitor = await openAs(null)
  const main = visitor.getByRole('main')
  await openSettings(page, 'join')
  await page.getByLabel('Heading', { exact: true }).fill('Come in')
  await page.getByLabel('Introduction').fill('The door is open.')
  const [names, texts] = [page.getByLabel('Name', { exact: true }), page.getByLabel('Description', { exact: true })]
  await expect(names).toHaveCount(4)
  for (let i = 0; i < 4; i++) {
    await names.nth(i).fill(`Way ${i + 1}`)
    await texts.nth(i).fill(`About way ${i + 1}`)
  }
  await page.getByLabel('Cooperative Fund notice').fill('No money changes hands on this site.')
  await page.getByLabel('When no chapter is listed').fill('The first chapter could be yours.')
  await saveSettings(page, 'join page')

  await visit(visitor, '/join')
  await expect(main.getByRole('heading', { level: 1 })).toHaveText('Come in')
  await expect(main.getByText('The door is open.')).toBeVisible()
  await expect(main.getByText('The first chapter could be yours.')).toBeVisible()
  for (let i = 1; i <= 4; i++) await expect(main.getByRole('link', { name: `Way ${i} About way ${i}` })).toBeVisible()
  await main.getByRole('link', { name: 'Way 3' }).click()
  await expect(visitor).toHaveURL('/join?path=fund')
  await expect(main.getByText('No money changes hands on this site.')).toBeVisible()
  await expect(main.getByText('Way 3').first()).toBeVisible()

  await page.getByLabel('Introduction').fill('')
  for (let i = 0; i < 4; i++) await texts.nth(i).fill('')
  await saveSettings(page, 'join page')
  await visit(visitor, '/join')
  await expect(main.getByRole('link', { name: 'Way 4', exact: true })).toBeVisible()
  await expect(main).not.toContainText(/About way|door is open/)
})

test('contact details and social links: together, one by one and not at all', async ({ page, openAs }) => {
  test.slow()
  const visitor = await openAs(null)
  const foot = visitor.getByRole('contentinfo')
  const contact = part(visitor, before.words['join.contact_heading'])
  const fields = { Email: 'office@example.com', Phone: '+233 24 123 4567', Address: 'Unity Road 1' }

  await store('contact', { email: '', phone: '', address: '' })
  await store('social', { links: [] })
  await visit(visitor, '/join')
  await expect(foot.getByRole('link', { name: 'About', exact: true })).toBeVisible()
  await expect(contact).toHaveCount(0)
  await expect(foot.locator('address')).toHaveCount(0)

  await openSettings(page, 'contact')
  for (const [label, value] of Object.entries(fields)) {
    for (const each of Object.keys(fields)) await page.getByLabel(each, { exact: true }).fill(each === label ? value : '')
    await saveSettings(page, 'contact details')
    await visit(visitor, '/join')
    await expect(contact.locator('dt')).toHaveCount(1)
    for (const where of [contact, foot]) await expect(where.getByText(value)).toBeVisible()
  }
  await page.getByLabel('Email', { exact: true }).fill('not an address')
  await page.getByRole('button', { name: 'Save contact details' }).click()
  await expect(page.getByLabel('Email', { exact: true })).toHaveAttribute('aria-invalid', 'true')
  for (const [label, value] of Object.entries(fields)) await page.getByLabel(label, { exact: true }).fill(value)
  await saveSettings(page, 'contact details')

  await openSettings(page, 'social')
  for (const name of ['YouTube', 'X']) {
    await page.getByRole('button', { name: 'Add a link' }).click()
    await page.getByLabel('Network').last().fill(name)
    await page.getByLabel('Address', { exact: true }).last().fill(`https://example.com/${name.toLowerCase()}`)
  }
  await page.getByRole('button', { name: 'Move X link up' }).click()
  await saveSettings(page, 'social links')
  await visit(visitor, '/join')
  for (const where of [contact, foot]) {
    await expect(where.getByRole('link', { name: 'office@example.com' })).toHaveAttribute('href', 'mailto:office@example.com')
    await expect(where.getByRole('link', { name: '+233 24 123 4567' })).toHaveAttribute('href', 'tel:+233241234567')
    await expect(where.locator('a[href^="https://example.com"]')).toHaveText(['X', 'YouTube'])
  }
  await page.getByRole('button', { name: 'Remove X link' }).click()
  await saveSettings(page, 'social links')
  await visit(visitor, '/join')
  for (const where of [contact, foot]) await expect(where.locator('a[href^="https://example.com"]')).toHaveText(['YouTube'])
})

test('site wording: optional sentences left empty leave nothing behind', async ({ openAs }) => {
  test.slow()
  const optional = Object.entries<Word>(WORDS).flatMap(([key, word]) => (word.optional ? [[key, '']] : []))
  await store('words', { ...before.words, ...Object.fromEntries(optional) })
  const visitor = await openAs(null)
  const pages = ['/', '/about', '/work', '/work?tab=economy', '/work?tab=training', '/work?tab=rituals', '/programmes', '/publications', '/library', '/library?tab=film', '/library?tab=mural', '/join', '/join?path=chapter', '/constitution', '/no/such/page']
  for (const path of pages) {
    await visit(visitor, path)
    const left = await visitor.evaluate(() =>
      [...document.querySelectorAll('h1, h2, h3, h4, p, a, button, dt, figcaption, label, legend')]
        .filter((element) => !element.textContent?.trim() && element.getClientRects().length > 0 && !element.matches('[aria-label], [aria-labelledby], [role=status], [role=alert]') && !element.closest('[aria-hidden=true]') && !element.querySelector('img, svg, input, canvas, [aria-label]'))
        .map((element) => element.outerHTML.slice(0, 160)),
    )
    expect(left, `empty elements on ${path}`).toEqual([])
  }
})

test('site wording: the page about privacy is chosen from a list, and an address must be one', async ({ page, openAs }) => {
  const visitor = await openAs(null)
  const link = visitor.getByRole('contentinfo').getByRole('link', { name: before.words['footer.privacy_link'] })
  await openSettings(page, 'words')
  await page.getByLabel('Find a sentence').fill('Page about privacy')
  const choice = page.getByLabel('Page about privacy', { exact: true })
  await choice.selectOption('About this site')
  await saveSettings(page, 'site wording')
  await visit(visitor, '/')
  await expect(link).toHaveAttribute('href', '/about-this-site')

  await choice.selectOption('Another address')
  const address = page.getByLabel('Address: page about privacy')
  await address.fill('/not-written-yet')
  await expect(page.getByText('No published page has this address, so visitors do not see this link.')).toBeVisible()
  await saveSettings(page, 'site wording')
  await visit(visitor, '/')
  await expect(visitor.getByRole('contentinfo').getByRole('link', { name: 'About', exact: true })).toBeVisible()
  await expect(link).toHaveCount(0)
  await address.fill('privacy')
  await expect(page.getByText('Use a page such as /privacy, or a full https:// address')).toBeVisible()
})

test('the strapline shows small in the footer without making it taller, and leaves no gap when empty', async ({ page, openAs }) => {
  const visitor = await openAs(null)
  const foot = visitor.getByRole('contentinfo')
  const height = async () => {
    await visit(visitor, '/')
    return foot.evaluate((element) => element.getBoundingClientRect().height)
  }
  const plain = await height()
  await openSettings(page, 'brand')
  await page.getByLabel('Strapline').fill('One people, one purpose')
  await saveSettings(page, 'brand')
  expect(await height()).toBe(plain)
  await expect(foot.getByText('One people, one purpose')).toBeVisible()
  await page.getByLabel('Strapline').fill('')
  await saveSettings(page, 'brand')
  await visit(visitor, '/')
  await expect(foot.getByText('One people, one purpose')).toHaveCount(0)
})

test('automatic messages: the sample beside each message shows every sentence as it is typed', async ({ page, call }) => {
  test.slow()
  await openSettings(page, 'messages')
  const samples = page.getByRole('main').getByRole('figure')
  for (const [name, { title }] of Object.entries(MESSAGE_GROUPS)) {
    await page.getByLabel('Message', { exact: true }).selectOption({ label: title })
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
    const texts: string[] = []
    for (const [key, { label, vars }] of Object.entries<Word>(MESSAGES).filter(([key]) => key.startsWith(`${name}.`))) {
      await page.getByRole('textbox', { name: label, exact: true }).fill([`New ${key}`, ...(vars ?? []).map((each) => `{${each}}`)].join(' '))
      // Used only for somebody whose first name is not known, and the sample has one.
      if (key !== 'confirm.no_name') texts.push(`New ${key}`)
    }
    for (const text of texts) await expect(samples.getByText(text).first(), text).toBeVisible()
    await expect(samples.filter({ hasText: /\{\w+\}/ }), 'names left in braces').toHaveCount(0)
  }
  await saveSettings(page, 'automatic messages')
  const { messages } = await (await call('admin', 'GET', '/admin/settings')).json()
  for (const [key, { vars }] of Object.entries<Word>(MESSAGES)) expect(messages[key]).toBe([`New ${key}`, ...(vars ?? []).map((each) => `{${each}}`)].join(' '))
})
