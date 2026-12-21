import { toast } from '../support/cms'
import { visit } from '../support/pages'
import { expect, test, unique } from '../support/test'

/** A small picture drawn by the browser, so that no file has to be kept beside the tests. */
const PICTURE = `
  const canvas = Object.assign(document.createElement('canvas'), { width: 240, height: 160 })
  const paint = canvas.getContext('2d')
  paint.fillStyle = '#b5533c'
  paint.fillRect(0, 0, 240, 160)
  paint.fillStyle = '#d9a441'
  paint.fillRect(40, 0, 30, 160)
  canvas.toDataURL('image/png').split(',')[1]
`

test.describe('media', () => {
  test.use({ role: 'admin', refusals: [/^DELETE \/api\/media\/[0-9a-f-]+ 409$/] })

  test('a picture is uploaded, described, used and kept from being deleted while in use', async ({ page, openAs, call }) => {
    const name = unique('Woven strip')
    const alt = 'A terracotta strip with one gold thread.'
    const title = unique('The strip arrives')

    await page.goto('/admin/media')
    const buffer = Buffer.from(await page.evaluate<string>(PICTURE), 'base64')
    await page.getByLabel('Files to upload').setInputFiles({ name: `${name}.png`, mimeType: 'image/png', buffer })
    await expect(page.getByText('Uploaded', { exact: false }).first()).toBeVisible()
    await page.getByRole('button', { name: `Open ${name}` }).click()

    const file = page.getByRole('dialog', { name })
    await file.getByLabel('Alt text').fill(alt)
    await file.getByRole('button', { name: 'Save details' }).click()
    await expect(file.getByText('Details saved.')).toBeVisible()

    await page.goto('/admin/content/new?type=story')
    await page.getByLabel('Title', { exact: true }).fill(title)
    await page.getByRole('group', { name: 'Image', exact: true }).getByRole('button', { name: /^Choose/ }).click()
    const library = page.getByRole('dialog', { name: 'Choose: image' })
    await library.getByRole('searchbox', { name: 'Search the library' }).fill(name)
    await library.getByRole('button', { name: `Use ${name}` }).click()
    await expect(library).toHaveCount(0)
    await expect(page.getByLabel('What the image shows')).toHaveValue(alt)
    await page.getByRole('button', { name: 'Publish', exact: true }).click()
    await expect(page.getByText(`“${title}” is live.`)).toBeVisible()
    const id = new URL(page.url()).pathname.split('/').pop()

    const visitor = await openAs(null)
    await visit(visitor, `/publications/${title.toLowerCase().replaceAll(' ', '-')}`)
    const picture = visitor.getByRole('img', { name: alt })
    await expect(picture).toBeVisible()
    await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(240)

    await page.goto('/admin/media')
    const remove = async () => {
      await page.getByRole('button', { name: `Open ${name}` }).click()
      await file.getByRole('button', { name: 'Delete this file' }).click()
      await page.getByRole('dialog', { name: 'Delete this file?' }).getByRole('button', { name: 'Delete file' }).click()
    }
    await remove()
    const question = page.getByRole('dialog', { name: 'Delete this file?' })
    await expect(question.getByText(`This file is used in “${title}”. Replace it there first.`)).toBeVisible()
    await question.getByRole('button', { name: 'Cancel' }).click()
    await file.getByRole('button', { name: 'Close' }).click()
    await expect(page.getByRole('button', { name: `Open ${name}` })).toBeVisible()

    expect((await call('admin', 'DELETE', `/content/${id}`)).status()).toBe(204)
    await remove()
    await expect(toast(page, `Deleted “${name}”.`)).toBeVisible()
    await expect(page.getByRole('button', { name: `Open ${name}` })).toHaveCount(0)
  })

  test('a file of the wrong kind is turned down before it is sent', async ({ page }) => {
    await page.goto('/admin/media')
    await page.getByLabel('Files to upload').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('words') })
    await expect(page.getByText(/This type of file is not accepted/)).toBeVisible()
  })
})
