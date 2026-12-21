import { openSettings } from '../support/cms'
import { expect, test, unique } from '../support/test'

/** Whoever subscribes reaches the team with what they told us; somebody from the footer with an address alone. */
test.use({ role: 'admin' })

test('the Subscribers list shows what each person told us, and leads to their message', async ({ page, call }) => {
  const name = unique('Kofi Boateng')
  const email = `kofi.${Date.now().toString(36)}${test.info().workerIndex}@example.com`
  const footer = `footer.${Date.now().toString(36)}${test.info().workerIndex}@example.com`
  const sent = await call(null, 'POST', '/submissions', {
    pathway: 'academy', full_name: name, email, phone: '024 555 0101', country: 'Togo', track: 'statecraft', stage: 'Graduate', message: 'Hello.', consent: true, newsletter: true,
  })
  expect(sent.status(), await sent.text()).toBe(201)
  expect((await call(null, 'POST', '/newsletter', { email: footer, consent: true })).status()).toBe(200)

  await page.goto('/admin/subscribers')
  const search = page.getByRole('searchbox', { name: 'Search by email' })
  await search.fill(email)
  const row = page.getByRole('row').filter({ hasText: email })
  await expect(row).toContainText(`${name} · +233245550101 · Togo · Leadership Academy`)
  await search.fill(footer)
  await expect(page.getByRole('row').filter({ hasText: footer })).toContainText('Signed up in the footer')

  await search.fill(email)
  await row.getByRole('link', { name: `Their message from ${name}` }).click()
  await expect(page).toHaveURL(/\/admin\/messages\?id=/)
  await expect(page.getByRole('main')).toContainText('Hello.')

  await openSettings(page, 'notifications')
  await expect(page.getByRole('switch', { name: 'Email when somebody subscribes, with what they told us' })).toHaveAttribute('aria-checked', 'true')
})
