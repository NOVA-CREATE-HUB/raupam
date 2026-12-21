import { fileURLToPath } from 'node:url'
import { addContent, toast } from '../support/cms'
import { visit } from '../support/pages'
import { expect, test, unique } from '../support/test'

/** The page builder, the rich text editor, categories and tags, and links to films, as staff use them and visitors see them. */
test.use({ role: 'admin', refusals: [/^GET \/api\/content\/[\w-]+ 404$/] })

const PICTURE = '/images/derived/detail-hands.webp'
const FILE = fileURLToPath(new URL(`../../frontend/public${PICTURE}`, import.meta.url))

test.describe(() => {
  // Publishing with an empty section is refused, as it should be.
  test.use({ refusals: [/^(GET \/api\/content\/[\w-]+ 404|PUT \/api\/content\/[\w-]+ 400)$/] })

  test('every kind of section is added, filled in, moved, removed and brought back, and shows on the page in that order', async ({ page, call, openAs }) => {
    test.slow()
    const title = unique('Sections at work')
    const item = await addContent(call, { type: 'page', title, status: 'published', image_alt: '' })
    try {
      await page.goto(`/admin/content/${item.id}`)
      const sections = page.getByRole('region', { name: 'Sections' }).or(page.locator('section[aria-labelledby=sections-title]'))
      const add = async (name: string) => {
        await sections.getByRole('button', { name: 'Add a section' }).click()
        await sections.getByRole('button', { name: new RegExp(`^${name}`) }).click()
        return sections.getByRole('listitem').filter({ has: page.getByRole('heading', { level: 3, name, exact: true }) }).last()
      }
      const opening = await add('Opening')
      await opening.getByLabel('Heading').fill('Opening heading')
      await opening.getByRole('textbox', { name: 'Text' }).fill('Opening text')
      const pair = await add('Text and image')
      await pair.getByLabel('Heading').fill('Pair heading')
      await pair.getByRole('textbox', { name: 'Text' }).fill('Pair text')
      await pair.getByRole('button', { name: /^Choose a file/ }).click()
      const library = page.getByRole('dialog', { name: 'Choose: image' })
      await library.getByLabel('Or paste a web address').fill(`https://example.org${PICTURE}`)
      await page.route('https://example.org/**', (route) => route.fulfill({ path: FILE, contentType: 'image/webp' }))
      await library.getByRole('button', { name: 'Use this address' }).click()
      await pair.getByLabel('What the image shows').fill('Pair picture')
      await pair.getByLabel('Image side').selectOption('left')
      const points = await add('Points')
      await points.getByLabel('Heading').fill('Points heading')
      await points.getByLabel('Title').fill('First point')
      await points.getByLabel('Text').fill('First point text')
      await points.getByRole('button', { name: 'Add a point' }).click()
      await points.getByLabel('Title').last().fill('Second point')
      const quotes = await add('Quotes')
      await quotes.getByRole('textbox', { name: 'Quote' }).fill('A quote with a role and no name')
      await quotes.getByLabel('Role (optional)').fill('Farmer')
      const invitation = await add('Invitation')
      await invitation.getByLabel('Heading').fill('Invitation heading')
      await invitation.getByLabel('Words on the button').fill('Come along')
      await invitation.getByLabel('Where the button goes').selectOption('/join')
      // A section left empty cannot go public.
      await add('Pictures')
      await page.getByRole('button', { name: 'Publish changes' }).click()
      await expect(sections.getByText('Pictures: choose an image, or remove this one')).toBeVisible()
      await sections.getByRole('button', { name: 'Remove Pictures' }).click()

      await sections.getByRole('button', { name: 'Move Invitation up' }).click()
      await sections.getByRole('button', { name: 'Remove Opening' }).click()
      await expect(sections.getByText('Opening section removed.')).toBeVisible()
      await sections.getByRole('button', { name: 'Remove Points' }).click()
      await sections.getByRole('status').getByRole('button', { name: 'Undo' }).click()
      await page.getByRole('button', { name: 'Publish changes' }).click()
      await expect(toast(page, 'Changes published')).toBeVisible()

      const visitor = await openAs(null)
      await visitor.route('https://example.org/**', (route) => route.fulfill({ path: FILE, contentType: 'image/webp' }))
      await visit(visitor, `/${item.slug}`)
      const main = visitor.getByRole('main')
      await expect(main.getByText('Opening heading')).toHaveCount(0)
      await expect(main.getByRole('heading', { level: 2 })).toHaveText(['Pair heading', 'Points heading', 'Invitation heading'])
      await expect(main.getByRole('img', { name: 'Pair picture' })).toBeVisible()
      await expect(main.getByText('First point text')).toBeVisible()
      await expect(main.getByText('Second point')).toBeVisible()
      const caption = main.locator('figcaption')
      await expect(caption).toHaveText('Farmer')
      await expect(main.getByRole('link', { name: 'Come along' })).toHaveAttribute('href', '/join')
      // The invitation was moved above the quote.
      const text = (await main.innerText()).replace(/\s+/g, ' ')
      expect(text.indexOf('Invitation heading')).toBeLessThan(text.indexOf('A quote with a role'))
      // A blank heading leaves no empty heading behind.
      expect(await main.locator('h2:empty, h3:empty, dt:empty, figcaption:empty').count()).toBe(0)
    } finally {
      await call('admin', 'DELETE', `/content/${item.id}`)
    }
  })
})

test('each button and shortcut of the text editor shows as it should on the site', async ({ page, call, openAs }) => {
  test.slow()
  const title = unique('Words at work')
  const item = await addContent(call, { type: 'story', title, status: 'published', summary: 'Kept short.' })
  try {
    await page.goto(`/admin/content/${item.id}`)
    const box = page.getByRole('textbox', { name: 'Body' })
    const bar = page.getByRole('toolbar', { name: 'Formatting for body' })
    const tool = (name: string) => bar.getByRole('button', { name, exact: true })
    await box.click()
    const line = async (text: string) => {
      await page.keyboard.type(text)
      await page.keyboard.press('Enter')
    }
    await tool('Heading').click()
    await line('A heading')
    await tool('Smaller heading').click()
    await line('A smaller heading')
    await tool('Bold').click()
    await page.keyboard.type('bold words')
    await tool('Bold').click()
    await page.keyboard.type(' then ')
    await page.keyboard.press('ControlOrMeta+i')
    await page.keyboard.type('slanted words')
    await page.keyboard.press('ControlOrMeta+i')
    await page.keyboard.type(' and ')
    await page.keyboard.press('ControlOrMeta+b')
    await page.keyboard.type('strong by key')
    await page.keyboard.press('ControlOrMeta+b')
    await page.keyboard.press('Enter')
    await tool('Link').click()
    const linkDialog = page.getByRole('dialog', { name: 'Add a link' })
    await linkDialog.getByLabel('Address').fill('/join')
    await linkDialog.getByLabel('Words to show').fill('the join page')
    await linkDialog.getByRole('button', { name: 'Add link' }).click()
    await page.keyboard.press('Enter')
    await tool('Bulleted list').click()
    await line('first bullet')
    await line('second bullet')
    await page.keyboard.press('Enter')
    await tool('Numbered list').click()
    await line('first number')
    await page.keyboard.press('Enter')
    await tool('Quote').click()
    await line('a quoted line')
    await page.keyboard.press('Enter')
    await page.keyboard.type('A typed mistake')
    await tool('Undo').click()
    await expect(box.getByText('A typed mistake')).toHaveCount(0)
    await tool('Redo').click()
    await expect(box.getByText('A typed mistake')).toBeVisible()
    await page.keyboard.press('Enter')
    await page.keyboard.type('Stars * and_under_scores in my_file_name, and see https://example.org/a_b_c')
    await page.keyboard.press('Shift+Enter')
    await page.keyboard.type('after a line break')
    await page.keyboard.press('Enter')
    await tool('Image').click()
    const imageDialog = page.getByRole('dialog', { name: 'Add an image' })
    await imageDialog.getByRole('button', { name: /^Choose a file/ }).click()
    const library = page.getByRole('dialog', { name: 'Choose: image' })
    await library.getByLabel('Or paste a web address').fill(`https://example.org${PICTURE}`)
    await page.route('https://example.org/**', (route) => route.fulfill({ path: FILE, contentType: 'image/webp' }))
    await library.getByRole('button', { name: 'Use this address' }).click()
    await imageDialog.getByLabel('What the image shows').fill('Hands at work')
    await imageDialog.getByRole('button', { name: 'Add image' }).click()
    // An address typed last, with nothing after it, stays plain text in the editor.
    await page.keyboard.press('ControlOrMeta+End')
    await page.keyboard.type('Last: https://example.org/x_y')
    await page.getByRole('button', { name: 'Publish changes' }).click()
    await expect(toast(page, 'Changes published')).toBeVisible()

    // Opened again and saved again, nothing creeps in.
    await page.reload()
    await page.getByRole('textbox', { name: 'Summary' }).fill('Kept shorter.')
    await page.getByRole('textbox', { name: 'Body' }).getByText('A heading', { exact: true }).click()
    await page.keyboard.press('End')
    await page.keyboard.type(' again')
    await page.getByRole('button', { name: 'Publish changes' }).click()
    await expect(toast(page, 'Changes published')).toBeVisible()

    const visitor = await openAs(null)
    await visitor.route('https://example.org/**', (route) => route.fulfill({ path: FILE, contentType: 'image/webp' }))
    await visit(visitor, `/publications/${item.slug}`)
    const text = visitor.locator('main .prose-raupam').filter({ hasText: 'bold words' })
    await expect(text.getByRole('heading', { level: 2, name: 'A heading again' })).toBeVisible()
    await expect(text.getByRole('heading', { level: 3, name: 'A smaller heading' })).toBeVisible()
    await expect(text.locator('strong')).toHaveText(['bold words', 'strong by key'])
    await expect(text.locator('em')).toHaveText('slanted words')
    await expect(text.getByRole('link', { name: 'the join page' })).toHaveAttribute('href', '/join')
    await expect(text.locator('ul > li')).toHaveText(['first bullet', 'second bullet'])
    await expect(text.locator('ol > li')).toHaveText('first number')
    await expect(text.locator('blockquote')).toHaveText('a quoted line')
    const typed = text.locator('p').filter({ hasText: 'Stars' })
    await expect(typed).toHaveText(/^Stars \* and_under_scores in my_file_name, and see https:\/\/example\.org\/a_b_c\s*after a line break$/)
    await expect(typed.getByRole('link')).toHaveAttribute('href', 'https://example.org/a_b_c')
    await expect(typed.locator('br')).toHaveCount(1)
    await expect(text.getByRole('img', { name: 'Hands at work' })).toBeVisible()
    await expect(text.getByText(/^Last: https:\/\/example\.org\/x_y$/)).toBeVisible()
    expect(await text.innerText()).not.toContain('\\')
  } finally {
    await call('admin', 'DELETE', `/content/${item.id}`)
  }
})

test('a category is added, renamed and deleted with its items moved, and the filters follow', async ({ page, call, openAs }) => {
  test.slow()
  const [first, renamed, other] = [unique('Soil'), unique('Soils'), unique('Water')]
  const item = await addContent(call, { type: 'story', title: unique('Filed under soil'), status: 'published' })
  const visitor = await openAs(null)
  const filter = visitor.getByRole('navigation', { name: 'Category' })
  try {
    await page.goto('/admin/terms')
    const categories = page.getByRole('main')
    for (const name of [first, other]) {
      await categories.getByRole('button', { name: 'Add a category' }).click()
      const form = page.getByRole('form', { name: 'New category' })
      await form.getByLabel('Name').fill(name)
      await form.getByRole('button', { name: 'Add category' }).click()
      await expect(toast(page, `“${name}” added`)).toBeVisible()
    }
    const { items } = await (await call('admin', 'GET', '/categories')).json()
    const id = (name: string) => items.find((term: { name: string }) => term.name === name).id
    await call('admin', 'PUT', `/content/${item.id}`, { category_ids: [id(first)] })
    await visit(visitor, '/publications')
    await expect(filter.getByRole('link', { name: new RegExp(`^${first}`) })).toBeVisible()

    await categories.getByRole('button', { name: `Edit ${first}` }).click()
    const form = page.getByRole('form', { name: `Edit ${first}` })
    await form.getByLabel('Name').fill(renamed)
    await form.getByRole('button', { name: 'Save' }).click()
    await expect(toast(page, `“${renamed}” saved`)).toBeVisible()
    await expect(categories.getByRole('listitem').filter({ hasText: renamed }).getByText('Used by 1 item')).toBeVisible()
    await visit(visitor, '/publications')
    await expect(filter.getByRole('link', { name: new RegExp(`^${renamed}`) })).toBeVisible()

    await categories.getByRole('button', { name: `Delete ${renamed}` }).click()
    const ask = page.getByRole('dialog', { name: `Delete “${renamed}”?` })
    await ask.getByLabel('Move it to').selectOption({ label: other })
    await ask.getByRole('button', { name: 'Move and delete' }).click()
    await expect(toast(page, `“${renamed}” deleted. 1 item moved to “${other}”.`)).toBeVisible()
    await visit(visitor, '/publications')
    await expect(filter.getByRole('link', { name: new RegExp(`^${other}`) })).toBeVisible()
    await expect(filter.getByRole('link', { name: new RegExp(`^${renamed}`) })).toHaveCount(0)
    await visit(visitor, `/publications/${item.slug}`)
    await expect(visitor.getByRole('main').getByRole('link', { name: other })).toBeVisible()
  } finally {
    await call('admin', 'DELETE', `/content/${item.id}`)
    const { items } = await (await call('admin', 'GET', '/categories')).json()
    for (const term of items.filter((term: { name: string }) => [first, renamed, other].includes(term.name))) await call('admin', 'DELETE', `/categories/${term.id}`)
  }
})

for (const [form, link, embed] of [
  ['a YouTube Short', 'https://youtube.com/shorts/dQw4w9WgXcQ?feature=share', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'],
  ['a YouTube link from a phone', 'https://m.youtube.com/watch?app=desktop&v=dQw4w9WgXcQ', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'],
  ['an unlisted Vimeo film', 'https://vimeo.com/76979871/abcdef1234', 'https://player.vimeo.com/video/76979871?h=abcdef1234'],
] as const) {
  test(`${form} plays on the page of a programme`, async ({ call, openAs }) => {
    const item = await addContent(call, { type: 'initiative', title: unique('Film night'), media_url: link, status: 'published' })
    try {
      const visitor = await openAs(null)
      await visitor.route(/youtube-nocookie\.com|player\.vimeo\.com/, (route) => route.fulfill({ body: '<!doctype html><title>film</title>', contentType: 'text/html' }))
      await visit(visitor, `/programmes/${item.slug}`)
      await expect(visitor.locator('main iframe')).toHaveAttribute('src', embed)
    } finally {
      await call('admin', 'DELETE', `/content/${item.id}`)
    }
  })
}

test.describe('the media library', () => {
  // A file that only claims to be a picture is refused by the server, as it should be.
  test.use({ refusals: [/^POST \/api\/media 400$/] })

  test('takes pictures and PDFs, refuses what it cannot use, and finds, describes, files and copies them', async ({ page, call, context }) => {
    test.slow()
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    const name = unique('Field notes').replaceAll(' ', '-')
    const picture = { name: `${name}.webp`, mimeType: 'image/webp', buffer: (await import('node:fs')).readFileSync(FILE) }
    const pdf = { name: `${name}.pdf`, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n') }
    await page.goto('/admin/media')
    const upload = page.getByLabel('Files to upload')
    await upload.setInputFiles([picture, pdf])
    await expect(page.getByRole('button', { name: `Open ${name}` })).toHaveCount(2)

    // Too large, or not what it says it is.
    await upload.setInputFiles({ name: 'huge.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(26 * 1024 * 1024) })
    await expect(page.getByText('This file is 26.0 MB. The limit is 25 MB.')).toBeVisible()
    await upload.setInputFiles({ name: 'fake.png', mimeType: 'image/png', buffer: Buffer.from('not a picture at all') })
    const fake = page.getByRole('listitem').filter({ hasText: 'fake.png' })
    await expect(fake.getByRole('button', { name: 'Clear fake.png from this list' })).toBeVisible()
    await expect(fake.getByText(/^Uploaded/)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Open fake' })).toHaveCount(0)

    const search = page.getByRole('searchbox', { name: 'Search the library' })
    await search.fill(name)
    await expect(page.getByText('2 files')).toBeVisible()
    await page.getByLabel('Kind of file').selectOption('document')
    await expect(page.getByText('1 file', { exact: true })).toBeVisible()
    await page.getByLabel('Kind of file').selectOption('')

    await page.getByRole('button', { name: `Open ${name}` }).first().click()
    const panel = page.getByRole('dialog').first()
    const kind = await panel.getByText(/^(Image|PDF)$/).first().textContent()
    if (kind === 'Image') await panel.getByLabel('Alt text').fill('Notes pinned to a board')
    await panel.getByLabel('Credit').fill('A member')
    await panel.getByLabel('Folder').fill(`Folder ${name}`)
    await panel.getByRole('button', { name: 'Save details' }).click()
    await expect(panel.getByText('Details saved.')).toBeVisible()
    await panel.getByRole('button', { name: 'Copy public address' }).click()
    await expect(panel.getByRole('button', { name: 'Copied' })).toBeVisible()
    const copied = await page.evaluate(() => navigator.clipboard.readText())
    expect(copied).toMatch(new RegExp(`^http://[^/]+/uploads/.+\\.(webp|pdf)$`))
    expect((await page.request.get(copied)).status()).toBe(200)
    await panel.getByRole('button', { name: 'Close' }).click()

    await search.fill('')
    await page.getByLabel('Folder').selectOption(`Folder ${name}`)
    await expect(page.getByRole('button', { name: /^Open / })).toHaveCount(1)
    await page.getByLabel('Folder').selectOption('')
    await search.fill('no file is called this')
    await expect(page.getByRole('heading', { name: 'No match' })).toBeVisible()
    await page.getByRole('button', { name: 'Clear filters' }).click()
    await expect(search).toHaveValue('')

    const { items } = await (await call('admin', 'GET', '/media')).json()
    for (const { id } of items.filter((item: { path: string; title: string }) => `${item.path} ${item.title}`.includes(name))) expect((await call('admin', 'DELETE', `/media/${id}`)).status()).toBe(204)
  })
})
