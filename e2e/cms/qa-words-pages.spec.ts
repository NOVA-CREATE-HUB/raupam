import { expect, test } from '../support/own'
import { chooseAction, openSettings, toast } from '../support/cms'
import { visit } from '../support/pages'

/** The Constitution and other pages: every part of the editor, the preview, and every link that leads to them. */
test.use({ role: 'admin', refusals: [/^GET \/api\/content\/[\w-]+ 404$/] })
test.describe.configure({ mode: 'default' })

test('a page shows everything its editor holds, and the preview shows the same', async ({ page, call, openAs }) => {
  const term = async (kind: string, name: string) => (await (await call('admin', 'POST', `/${kind}`, { name })).json()).id as string
  const { id } = await (await call('admin', 'GET', '/content/constitution')).json()
  const made = await call('admin', 'PUT', `/content/${id}`, {
    media_url: 'https://example.com/constitution.pdf',
    category_ids: [await term('categories', 'Founding texts')],
    tag_ids: [await term('tags', 'Preamble')],
    image_url: '/images/derived/mural-640.webp',
    image_alt: 'The mural',
    sections: [{ kind: 'text_image', heading: 'Article one', body: 'The name.', image_url: '', image_alt: '', image_side: 'left' }],
  })
  expect(made.status(), await made.text()).toBe(200)

  const visitor = await openAs(null)
  await visit(visitor, '/constitution')
  const main = visitor.getByRole('main')
  await expect(main.getByRole('link', { name: /Download the document/ })).toHaveAttribute('href', 'https://example.com/constitution.pdf')
  await expect(main.getByRole('img', { name: 'The mural' })).toBeVisible()
  await expect(main.getByText('Category: Founding texts')).toBeVisible()
  await expect(main.getByText('Tagged Preamble')).toBeVisible()
  await expect(main.getByRole('heading', { name: 'PREAMBLE', exact: false })).toBeVisible()
  const text = (await main.innerText()).replace(/\s+/g, ' ')
  expect(text, 'the filing details stand under the title, the sections come last').toMatch(/Constitution Category: Founding texts Tagged Preamble Last updated \d+ \w+ \d{4} The preamble .* Article one The name\.$/)

  await page.goto(`/admin/content/${id}`)
  await page.getByRole('button', { name: 'Preview' }).click()
  const preview = page.frameLocator('iframe[title="How this will look on the site"]').getByRole('main')
  await expect.poll(async () => (await preview.innerText()).replace(/\s+/g, ' ')).toBe(text)

  // Emptied again, nothing is left behind.
  await call('admin', 'PUT', `/content/${id}`, { media_url: '', category_ids: [], tag_ids: [], image_url: '', image_alt: '', sections: [] })
  await visit(visitor, '/constitution')
  await expect(main.getByText(/Last updated/)).toBeVisible()
  await expect(main.getByText(/Category|Tagged|Article one/)).toHaveCount(0)
  await expect(main.getByRole('link', { name: /Download/ })).toHaveCount(0)
})

test.describe('the Constitution', () => {
  const NAME = 'How we are governed'

  test('every link to it opens it, is hidden while it is not public, and follows a new address', async ({ page, call, openAs }) => {
    test.slow()
    const { id } = await (await call('admin', 'GET', '/content/constitution')).json()
    const { navigation, hero } = await (await call('admin', 'GET', '/admin/settings')).json()
    // The menu links to it under its own name, and the home opening can as well.
    const save = async (key: string, value: unknown) => expect((await call('admin', 'PUT', '/site-settings', { key, value })).status()).toBe(200)
    await save('navigation', { ...navigation, items: navigation.items.map((item: { label: string; href: string }) => (item.href === '/constitution' ? { ...item, label: NAME } : item)) })
    await save('hero', { ...hero, secondary_label: 'Read the rules', secondary_href: '/constitution' })

    const place = navigation.items.findIndex(({ href }: { href: string }) => href === '/constitution')
    expect(place).toBeGreaterThan(-1)

    const visitor = await openAs(null)
    const phone = await openAs(null)
    await phone.setViewportSize({ width: 390, height: 844 })
    const routes = [
      ['/', () => visitor.getByRole('main').getByRole('link', { name: 'Read the rules' })],
      ['/', () => visitor.getByRole('contentinfo').getByRole('link', { name: 'Constitution', exact: true })],
      ['/about', () => visitor.getByRole('main').getByRole('link', { name: 'Read the Constitution' })],
    ] as const
    const inMenu = phone.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: NAME })
    const openMenu = async () => {
      await visit(phone, '/')
      await phone.getByRole('button', { name: 'Open menu' }).click()
      await expect(phone.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'About', exact: true })).toBeVisible()
    }
    const lead = async (address: string) => {
      for (const [from, link] of routes) {
        await visit(visitor, from)
        await link().click()
        await expect(visitor).toHaveURL(address)
        await expect(visitor.getByRole('main').getByRole('heading', { name: /PREAMBLE$/ })).toBeVisible()
      }
      await openMenu()
      await inMenu.click()
      await expect(phone).toHaveURL(address)
      await expect(phone.getByRole('main').getByRole('heading', { name: /PREAMBLE$/ })).toBeVisible()
    }
    await lead('/constitution')

    await page.goto(`/admin/content/${id}`)
    await chooseAction(page, 'Unpublish')
    const question = page.getByRole('dialog', { name: 'Take this off the site?' })
    await question.getByRole('button', { name: 'Unpublish' }).click()
    await expect(toast(page, /Taken off the site/)).toBeVisible()
    for (const [from, link] of routes) {
      await visit(visitor, from)
      await expect(visitor.getByRole('contentinfo').getByRole('link', { name: 'About', exact: true })).toBeVisible()
      await expect(link()).toHaveCount(0)
    }
    await openMenu()
    await expect(inMenu).toHaveCount(0)
    await visit(visitor, '/constitution')
    await expect(visitor.getByRole('heading', { level: 1 })).toHaveAccessibleName(/This page fell apart/)

    // The administrator is told why, and the link is still there to be seen.
    await openSettings(page, 'navigation')
    await expect(page.getByLabel('Label', { exact: true }).nth(place)).toHaveValue(NAME)
    await expect(page.getByText('No published page has this address, so visitors do not see this link.')).toHaveCount(1)

    await page.goto(`/admin/content/${id}`)
    await page.getByRole('button', { name: 'Publish', exact: true }).click()
    await expect(page.getByText('“Constitution” is live.')).toBeVisible()
    await lead('/constitution')

    await page.goto(`/admin/content/${id}`)
    await page.getByLabel('Address on the site').fill('the-constitution')
    await expect(page.getByText('This page is live. The menu and the foot of the site follow it')).toBeVisible()
    await page.getByRole('button', { name: 'Publish changes' }).click()
    await expect(toast(page, 'Changes published')).toBeVisible()
    await lead('/the-constitution')
    await openSettings(page, 'navigation')
    await expect(page.getByLabel('Goes to', { exact: true }).nth(place)).toHaveValue('/the-constitution')

    await call('admin', 'PUT', `/content/${id}`, { slug: 'constitution' })
    await lead('/constitution')
    await save('navigation', navigation)
    await save('hero', hero)
  })

  test('each part of its editor changes the page, and an emptied part leaves no gap', async ({ page, call, openAs }) => {
    const before = await (await call('admin', 'GET', '/content/constitution')).json()
    const visitor = await openAs(null)
    const main = visitor.getByRole('main')
    await page.goto(`/admin/content/${before.id}`)
    const publish = async () => {
      const saved = page.waitForResponse((answer) => answer.request().method() === 'PUT' && answer.url().includes('/content/'))
      await page.getByRole('button', { name: 'Publish changes' }).click()
      expect((await saved).status()).toBe(200)
      await visit(visitor, '/constitution')
    }
    await page.getByLabel('Title', { exact: true }).fill('Constitution of the Union')
    await page.getByLabel('Summary').fill('What we have agreed.')
    const body = page.getByRole('textbox', { name: 'Body' })
    await body.press('ControlOrMeta+a')
    await body.pressSequentially('We agree on this much.')
    await publish()
    await expect(main.getByRole('heading', { level: 1 })).toHaveText('Constitution of the Union')
    await expect(visitor).toHaveTitle('Constitution of the Union | RAU-PAM')
    await expect(main.getByText('What we have agreed.')).toBeVisible()
    await expect(main.getByText('We agree on this much.')).toBeVisible()
    await expect(main.getByText('PREAMBLE')).toHaveCount(0)

    await page.getByLabel('Summary').fill('')
    await publish()
    await expect(main.getByText('We agree on this much.')).toBeVisible()
    await expect(main.getByText('What we have agreed.')).toHaveCount(0)
    expect(await main.locator('p:empty, h2:empty').count()).toBe(0)

    const { title, summary, body: text } = before
    await call('admin', 'PUT', `/content/${before.id}`, { title, summary, body: text })
    await visit(visitor, '/constitution')
    await expect(main.getByRole('heading', { name: /PREAMBLE$/ })).toBeVisible()
  })
})
