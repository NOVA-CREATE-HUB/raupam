import { addContent, chooseAction, toast } from '../support/cms'
import { expect, test, unique } from '../support/test'

test.use({ role: 'admin' })

/** The smallest picture there is. */
const DOT = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

test('a year with too many digits does not cost the writer their text', async ({ page }) => {
  const title = unique('Dates with long years')
  await page.goto('/admin/content/new?type=initiative')
  await page.getByLabel('Title', { exact: true }).fill(title)

  await test.step('in the schedule', async () => {
    await chooseAction(page, 'Schedule')
    const schedule = page.getByRole('dialog', { name: 'Schedule' })
    const time = schedule.getByLabel('Goes live on')
    // The first part of the date, so that what is typed fills day, month and year.
    await time.click({ position: { x: 25, y: 22 } })
    await time.pressSequentially('010120275')
    await expect(time).toHaveValue(/^2027-01-01T/)
    await expect(schedule.getByText('Friday, 1 January 2027')).toBeVisible()
    await schedule.getByRole('button', { name: 'Cancel' }).click()
  })

  await test.step('in the date of an initiative', async () => {
    const when = page.getByLabel('When (optional)')
    // Set as a browser without a limit on years would.
    const enter = (value: string) =>
      when.evaluate((input: HTMLInputElement, text) => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }, value)
    await enter('20275-01-01T09:00')
    await page.getByRole('button', { name: 'Save draft' }).click()
    await expect(page.getByText('Check the date. Its year needs four digits')).toBeVisible()
    await expect(when).toBeFocused()
    await enter('2027-01-01T09:00')
    await page.getByRole('button', { name: 'Save draft' }).click()
    await expect(toast(page, 'Draft saved')).toBeVisible()
    await expect(page.getByLabel('Title', { exact: true })).toHaveValue(title)
    await expect(when).toHaveValue('2027-01-01T09:00')
  })
})

test('a picture that arrives after its picker was closed leaves newer edits alone', async ({ page, call }) => {
  const section = { kind: 'text_image', heading: 'Before', body: '', image_url: '', image_alt: '', image_side: 'right' }
  const item = await addContent(call, { type: 'page', title: unique('Slow picture'), sections: [section] })
  let arrive = () => {}
  const held = new Promise<void>((resolve) => (arrive = resolve))
  await page.route('**/api/media', async (route) => {
    if (route.request().method() === 'POST') await held
    await route.continue()
  })

  await page.goto(`/admin/content/${item.id}`)
  const sections = page.getByRole('region', { name: 'Sections' })
  await sections.getByRole('button', { name: /^Choose a file/ }).click()
  const picker = page.getByRole('dialog', { name: 'Choose: image' })
  await picker.getByLabel('Files to upload').setInputFiles({ name: 'slow.png', mimeType: 'image/png', buffer: DOT })
  await expect(picker.getByText('Uploading')).toBeVisible()
  await picker.getByRole('button', { name: 'Close' }).click()
  await sections.getByLabel('Heading').fill('After')

  const arrived = page.waitForResponse((response) => response.url().endsWith('/api/media') && response.request().method() === 'POST')
  arrive()
  await arrived
  await page.getByRole('button', { name: 'Save draft' }).click()
  await expect(toast(page, 'Saved')).toBeVisible()
  await expect(sections.getByLabel('Heading')).toHaveValue('After')
  const saved = await (await call('admin', 'GET', `/admin/content/${item.id}`)).json()
  expect(saved.sections).toEqual([{ ...section, heading: 'After' }])
})

test('a written message is not lost without a question', async ({ page }) => {
  const words = 'The first gathering is on Saturday.'
  await page.goto('/admin/notifications')
  const message = page.getByLabel('Message')
  await message.fill(words)

  // The delivery log is part of the same page, so looking at it needs no question.
  await page.getByRole('button', { name: 'Delivery log' }).click()
  await expect(page).toHaveURL(/view=log/)
  await expect(message).toBeHidden()
  await page.getByRole('button', { name: 'Send a message' }).click()
  await expect(message).toHaveValue(words)

  const question = page.getByRole('dialog', { name: 'Leave without sending?' })
  const elsewhere = page.getByRole('navigation', { name: 'CMS' }).getByRole('link', { name: 'Subscribers' })
  await elsewhere.click()
  await question.getByRole('button', { name: 'Cancel' }).click()
  await expect(page).toHaveURL(/\/admin\/notifications/)
  await expect(message).toHaveValue(words)

  await elsewhere.click()
  await question.getByRole('button', { name: 'Leave and lose the message' }).click()
  await expect(page).toHaveURL('/admin/subscribers')
  // Nothing written, nothing to ask.
  await page.goto('/admin/notifications')
  await elsewhere.click()
  await expect(page).toHaveURL('/admin/subscribers')
})

test('a scheduled item that goes live while it is open keeps what was typed', async ({ page, call }) => {
  const item = await addContent(call, { title: unique('Goes live soon'), status: 'scheduled', scheduled_for: new Date(Date.now() + 3_600_000).toISOString() })
  const now = new Date()
  // The server looks for due items every 30 seconds. Its answers are set here, so the test need not wait.
  await page.route(`**/api/admin/content/${item.id}`, async (route) => {
    const response = await route.fetch()
    const stored = await response.json()
    const due = Date.now() - now.getTime() > 2_000
    const change = due ? { status: 'published', scheduled_for: null, updated_at: now.toISOString() } : { scheduled_for: now.toISOString() }
    await route.fulfill({ response, json: { ...stored, ...change } })
  })

  await page.goto(`/admin/content/${item.id}`)
  await expect(page.getByText('Goes live on')).toBeVisible()
  await page.getByLabel('Summary').fill('Written while it waited.')
  await expect(toast(page, /^This went live at \d\d:\d\d\. Your changes are kept, and not live yet\.$/)).toBeVisible({ timeout: 15_000 })
  await expect(page.getByLabel('Summary')).toHaveValue('Written while it waited.')
  await expect(page.getByRole('button', { name: 'Publish changes' })).toBeVisible()
  await expect(page.getByText('Goes live on')).toHaveCount(0)
})
