import { PEOPLE } from '../support/env'
import { chooseAction, toast } from '../support/cms'
import { visit } from '../support/pages'
import { expect, test, unique } from '../support/test'

test.describe('the live demo', () => {
  test.use({ refusals: [/^GET \/api\/content\/[\w-]+ 404$/] })

  test('sign in, write an initiative, preview, publish, edit and unpublish it', async ({ page, openAs }) => {
    test.slow()
    const title = unique('Shared Kitchen')
    const renamed = title.replace('Kitchen', 'Table')
    const slug = title.toLowerCase().replaceAll(' ', '-')
    const visitor = await openAs(null)

    await test.step('sign in', async () => {
      await page.goto('/admin')
      await expect(page).toHaveURL(/\/admin\/login/)
      await page.getByLabel('Email').fill(PEOPLE.super_admin.email)
      await page.getByLabel('Password', { exact: true }).fill(PEOPLE.super_admin.password)
      await page.getByRole('button', { name: 'Sign in' }).click()
      await expect(page).toHaveURL('/admin')
      await expect(page.getByRole('heading', { level: 1, name: /, Local admin$/ })).toBeVisible()
    })

    await test.step('write', async () => {
      await page.getByRole('navigation', { name: 'CMS' }).getByRole('link', { name: 'Content' }).click()
      await page.getByRole('navigation', { name: 'Kinds of content' }).getByRole('button', { name: 'Initiatives' }).click()
      await page.getByRole('link', { name: 'New initiative' }).click()
      await page.getByLabel('Title', { exact: true }).fill(title)
      await page.getByLabel('Summary').fill('Cook one dish from a country you have never visited.')
      await page.getByRole('textbox', { name: 'Body' }).fill('Everyone brings one ingredient.')
      await expect(page.getByLabel('Address on the site')).toHaveValue(slug)
    })

    await test.step('preview before saving', async () => {
      await page.getByRole('button', { name: 'Preview' }).click()
      const preview = page.frameLocator('iframe[title="How this will look on the site"]')
      await expect(preview.getByRole('heading', { level: 1, name: title })).toBeVisible()
      await expect(preview.getByText('Everyone brings one ingredient.')).toBeVisible()
      await page.getByRole('button', { name: 'Preview' }).click()
    })

    await test.step('save a draft, which visitors cannot see', async () => {
      await page.getByRole('button', { name: 'Save draft' }).click()
      await expect(toast(page, 'Draft saved')).toBeVisible()
      await expect(page).toHaveURL(/\/admin\/content\/[0-9a-f-]{36}$/)
      await visit(visitor, `/initiatives/${slug}`)
      await expect(visitor.getByRole('heading', { level: 1 })).toHaveAccessibleName(/This page fell apart/)
    })

    await test.step('open the saved preview', async () => {
      const preview = await page.context().newPage()
      await preview.goto(new URL(page.url()).pathname.replace('/admin/content', '/preview'))
      await expect(preview.getByRole('heading', { level: 1, name: title })).toBeVisible()
      await expect(preview.getByRole('complementary', { name: 'Preview' })).toContainText('This is a draft')
      await preview.close()
    })

    await test.step('publish, and follow the link to the live page', async () => {
      await page.getByRole('button', { name: 'Publish', exact: true }).click()
      await expect(page.getByText(`“${title}” is live.`)).toBeVisible()
      const [live] = await Promise.all([page.waitForEvent('popup'), page.getByRole('link', { name: 'View on site' }).click()])
      await expect(live.getByRole('heading', { level: 1, name: title })).toBeVisible()
      await live.close()
      await visit(visitor, '/initiatives')
      await visitor.getByRole('link', { name: new RegExp(title) }).click()
      await expect(visitor).toHaveURL(`/initiatives/${slug}`)
      await expect(visitor.getByText('Everyone brings one ingredient.')).toBeVisible()
    })

    await test.step('edit the title', async () => {
      await page.getByLabel('Title', { exact: true }).fill(renamed)
      await page.getByRole('button', { name: 'Publish changes' }).click()
      await expect(toast(page, 'Changes published')).toBeVisible()
      await visitor.reload()
      await expect(visitor.getByRole('heading', { level: 1, name: renamed })).toBeVisible()
      await visit(visitor, '/initiatives')
      await expect(visitor.getByRole('heading', { name: renamed })).toBeVisible()
      await expect(visitor.getByRole('heading', { name: title })).toHaveCount(0)
    })

    await test.step('unpublish', async () => {
      await chooseAction(page, 'Unpublish')
      const question = page.getByRole('dialog', { name: 'Take this off the site?' })
      await question.getByRole('button', { name: 'Unpublish' }).click()
      await expect(toast(page, /Taken off the site/)).toBeVisible()
      await visit(visitor, '/initiatives')
      await expect(visitor.getByRole('heading', { name: 'Two Chairs' })).toBeVisible()
      await expect(visitor.getByRole('heading', { name: renamed })).toHaveCount(0)
      await visit(visitor, `/initiatives/${slug}`)
      await expect(visitor.getByRole('heading', { level: 1 })).toHaveAccessibleName(/This page fell apart/)
    })
  })
})

test.describe('settings', () => {
  test.use({ role: 'super_admin' })

  test('a new home headline shows on the site, and can be put back', async ({ page, openAs }) => {
    const visitor = await openAs(null)
    await page.goto('/admin')
    await page.getByRole('navigation', { name: 'CMS' }).getByRole('link', { name: 'Settings' }).click()
    await page.getByRole('navigation', { name: 'Settings sections' }).getByRole('button', { name: 'Home opening' }).click()
    const headline = page.getByLabel('Headline')
    const original = await headline.inputValue()

    const change = async (words: string) => {
      await headline.fill(words)
      await page.getByRole('button', { name: 'Save home opening' }).click()
      await expect(page.getByText('Saved. The site shows it now.')).toBeVisible()
      await visit(visitor, '/')
      await expect(visitor.getByRole('heading', { level: 1, name: words })).toBeVisible()
    }

    await headline.fill('')
    await page.getByRole('button', { name: 'Save home opening' }).click()
    await expect(headline).toHaveAttribute('aria-invalid', 'true')
    try {
      await change('One continent, one cloth.')
    } finally {
      await change(original)
    }
  })
})
