import { expect, test } from '../support/own'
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
