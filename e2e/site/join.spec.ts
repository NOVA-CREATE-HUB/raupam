import { visit } from '../support/pages'
import { expect, test, unique } from '../support/test'

test('the join form says what is missing and sends nothing', async ({ page }) => {
  let sent = 0
  page.on('request', (request) => {
    if (request.method() === 'POST') sent++
  })
  await visit(page, '/join')
  const form = page.getByRole('main').locator('form')
  const send = form.getByRole('button', { name: 'Add your thread' })

  await send.click()
  await expect(form.getByText('Choose what this is about')).toBeVisible()
  await expect(form.getByLabel('Full name')).toHaveAccessibleDescription('Tell us your name')
  await expect(form.getByLabel('Email')).toHaveAccessibleDescription('Enter your email address, so that we can reply')
  await expect(form.getByLabel('Your message')).toHaveAccessibleDescription('Write a short message')
  await expect(form.getByRole('radio').first()).toBeFocused()

  await form.getByText('Volunteer', { exact: true }).click()
  await form.getByLabel('Full name').fill('Ama Mensah')
  await form.getByLabel('Email').fill('ama@')
  await form.getByLabel('Phone (optional)').fill('12345')
  await form.getByLabel('Your message').fill('I can help on Saturdays.')
  await send.click()
  await expect(form.getByLabel('Email')).toBeFocused()
  await expect(form.getByLabel('Email')).toHaveAccessibleDescription('Enter an email address like name@example.com')
  await expect(form.getByLabel('Phone (optional)')).toHaveAccessibleDescription('Enter a number like +233 24 123 4567 or 024 123 4567')
  await expect(form.getByLabel('Full name')).toHaveAttribute('aria-invalid', 'false')
  expect(sent).toBe(0)
})

test('a message adds a strip to the cloth and arrives in the CMS', async ({ page, openAs }) => {
  const name = unique('Ama Mensah')
  const message = unique('I can teach weaving on Saturdays')
  const email = `${name.split(' ').pop()}@example.com`

  await visit(page, '/join')
  const cloth = page.getByRole('img', { name: /loom|woven cloth/ })
  const strips = async () => Number((await cloth.getAttribute('aria-label'))?.match(/([\d,]+) strips?/)?.[1]?.replace(',', '') ?? 0)
  await expect(page.getByText(/so far\. Every message adds one|nothing is woven yet/)).toBeVisible()
  const before = await strips()

  await page.getByText('Volunteer', { exact: true }).click()
  await page.getByLabel('Full name').fill(name)
  await page.getByRole('main').getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Phone (optional)').fill('024 123 4567')
  await page.getByLabel('Yes, confirm to this number by SMS').check()
  await page.getByLabel('Your message').fill(message)
  await page.getByRole('main').getByRole('button', { name: 'Add your thread' }).click()

  await expect(page.getByRole('heading', { name: /^Thank you, Ama\./ })).toBeFocused()
  await expect.poll(strips).toBe(before + 1)
  await page.reload()
  await expect(page.getByText(/so far\. Every message adds one/)).toBeVisible()
  expect(await strips()).toBeGreaterThan(before)

  const admin = await openAs('admin')
  await admin.goto('/admin/messages')
  await admin.getByRole('button', { name: new RegExp(`Unread, ${name}`) }).click()
  const opened = admin.getByRole('article', { name: `Message from ${name}` })
  await expect(opened).toContainText(message)
  await expect(opened).toContainText('Volunteer')
  await expect(opened.getByRole('link', { name: email })).toBeVisible()
  await expect(opened.getByRole('link', { name: '+233241234567' })).toBeVisible()
  await expect(opened).toContainText('Yes, they agreed to texts')
  // Opening it is what marks it read.
  await expect(opened.getByText('Read', { exact: true })).toBeVisible()
})
