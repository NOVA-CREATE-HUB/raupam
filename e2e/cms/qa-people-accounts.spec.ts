import { readFileSync } from 'node:fs'
import type { APIResponse, Page } from '@playwright/test'
import { toast } from '../support/cms'
import { API_LOG, PEOPLE, type Role } from '../support/env'
import { expect, test, unique } from '../support/test'

type Call = (role: Role | null, method: string, path: string, data?: unknown) => Promise<APIResponse>

/** Somebody who exists only for one test, so that a change to them disturbs nobody. */
async function hire(call: Call, role: Role) {
  const full_name = unique('Yaa Boateng')
  const person = { full_name, email: `${full_name.split(' ').pop()}@e2e.test`, password: 'first-password-1', role }
  const made = await call('super_admin', 'POST', '/team', person)
  expect(made.status(), await made.text()).toBe(201)
  return person
}

async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

/** The last link that would have been emailed: the server prints it when no email service is set. */
function resetLink(email: string): string | undefined {
  const messages = readFileSync(API_LOG, 'utf8').split('[email simulated] to: ').filter((part) => part.startsWith(`${email}\n`))
  return messages.at(-1)?.match(/(\/admin\/reset\?token=\S+)/)?.[1]
}

test('signing in leads to the page that was asked for, filters and all, and never to another site', async ({ page }) => {
  const { email, password } = PEOPLE.admin
  await page.goto('/admin/messages?status=archived')
  await expect(page).toHaveURL(/\/admin\/login\?next=/)
  await signIn(page, email, password)
  await expect(page).toHaveURL('/admin/messages?status=archived')
  // Already signed in: the sign-in page moves on by itself.
  for (const [next, to] of [
    ['/admin/subscribers?status=subscribed', '/admin/subscribers?status=subscribed'],
    ['https://example.com/admin', '/admin'],
    ['//example.com/admin', '/admin'],
    ['/admin/login', '/admin'],
    ['/join', '/admin'],
  ] as const) {
    await page.goto(`/admin/login?next=${encodeURIComponent(next)}`)
    await expect(page, next).toHaveURL(to)
  }
})

test('the sign-in form: what is missing, showing the password, remembering the address, Caps Lock', async ({ page }) => {
  await page.goto('/admin/login')
  const email = page.getByLabel('Email')
  const password = page.getByLabel('Password', { exact: true })
  await password.evaluate((field) => field.dispatchEvent(new KeyboardEvent('keydown', { key: 'A', bubbles: true, modifierCapsLock: true })))
  await expect(page.getByText('Caps Lock is on', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByText('Enter your email address.')).toBeVisible()
  await expect(page.getByText('Enter your password.')).toBeVisible()
  await expect(email).toBeFocused()

  await password.fill('a secret')
  await page.getByRole('button', { name: 'Show password' }).click()
  await expect(password).toHaveAttribute('type', 'text')
  await page.getByRole('button', { name: 'Hide password' }).click()
  await expect(password).toHaveAttribute('type', 'password')

  await page.getByLabel('Remember me').check()
  await signIn(page, PEOPLE.editor.email, PEOPLE.editor.password)
  await expect(page).toHaveURL('/admin')
  await page.getByRole('button', { name: /^Your account, / }).click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByText('You are signed out.')).toBeVisible()
  await expect(page).toHaveURL('/admin/login')
  await expect(email).toHaveValue(PEOPLE.editor.email)
  await expect(password).toHaveValue('')

  // Nothing is left to go back to.
  await page.goto('/admin/profile')
  await expect(page).toHaveURL(/\/admin\/login\?next=/)
  await page.getByRole('link', { name: 'Back to the site' }).click()
  await expect(page).toHaveURL('/')
})

test.describe('when the session is over', () => {
  test.use({ role: 'admin', refusals: [/ 401$/] })

  test('the CMS asks to sign in and goes back to the same place', async ({ page }) => {
    await page.goto('/admin/subscribers')
    await expect(page.getByRole('heading', { level: 1, name: 'Subscribers' })).toBeVisible()
    await page.evaluate(() => localStorage.setItem('raupam-session', 'a-token.that-ran-out'))
    await page.getByLabel('Status').selectOption('Subscribed')
    await expect(page.getByText('Your session ended. Sign in and you will go back to the page you were on.')).toBeVisible()
    await signIn(page, PEOPLE.admin.email, PEOPLE.admin.password)
    await expect(page).toHaveURL('/admin/subscribers?status=subscribed')
  })

  test('signing out in one tab ends the other', async ({ page }) => {
    await page.goto('/admin/subscribers')
    const second = await page.context().newPage()
    await second.goto('/admin')
    await second.getByRole('button', { name: /^Your account, / }).click()
    await second.getByRole('button', { name: 'Sign out' }).click()
    await expect(second.getByText('You are signed out.')).toBeVisible()
    await expect(page).toHaveURL(/\/admin\/login\?next=/)
  })
})

test.describe('a forgotten password', () => {
  test.use({ refusals: [/^POST \/api\/auth\/(login 401|reset 400)$/] })

  test('is replaced with the link in the email, once', async ({ page, call }) => {
    const { email, password } = await hire(call, 'editor')
    await page.goto('/admin/login')
    await page.getByLabel('Email').fill(email)
    await page.getByRole('link', { name: 'Forgot your password?' }).click()
    // What was typed comes along.
    const address = page.getByLabel('Email')
    await expect(address).toHaveValue(email)
    await address.fill('not an address')
    await page.getByRole('button', { name: 'Send the link' }).click()
    await expect(page.getByText('Check the address. It should look like name@example.org.')).toBeVisible()
    await address.fill(email)
    await page.getByRole('button', { name: 'Send the link' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Check your email' })).toBeVisible()

    await expect.poll(() => resetLink(email)).toBeTruthy()
    const link = resetLink(email)!
    await page.goto(link)
    const fresh = page.getByLabel('New password', { exact: true })
    const again = page.getByLabel('New password again')
    const save = page.getByRole('button', { name: 'Save password' })
    await fresh.fill('short')
    await save.click()
    await expect(page.getByText('Use at least 10 characters.')).toBeVisible()
    await fresh.fill('second-password-2')
    await again.fill('second-password-3')
    await save.click()
    await expect(page.getByText('This does not match the password above.')).toBeVisible()
    await again.fill('second-password-2')
    await save.click()
    await expect(page.getByText('Your password is changed. Sign in with the new one.')).toBeVisible()

    await signIn(page, email, password)
    await expect(page.getByText('That email and password do not match.')).toBeVisible()
    await signIn(page, email, 'second-password-2')
    await expect(page).toHaveURL('/admin')

    await page.goto(link)
    await fresh.fill('third-password-3')
    await again.fill('third-password-3')
    await save.click()
    await expect(page.getByText('This link has expired or was already used.')).toBeVisible()
    await page.getByRole('link', { name: 'Send a new link' }).click()
    await expect(page).toHaveURL('/admin/forgot')
  })

  test('a link without its token says that it does not work', async ({ page }) => {
    await page.goto('/admin/reset')
    await expect(page.getByRole('heading', { level: 1, name: 'This link no longer works' })).toBeVisible()
    await page.getByRole('link', { name: 'Send a new link' }).click()
    await page.getByLabel('Email').fill('nobody@example.com')
    await page.getByRole('button', { name: 'Send the link' }).click()
    // The same answer for an address without an account.
    await expect(page.getByRole('heading', { level: 1, name: 'Check your email' })).toBeVisible()
    await page.getByRole('button', { name: 'Try another address' }).click()
    await expect(page.getByLabel('Email')).toHaveValue('nobody@example.com')
    await page.getByRole('link', { name: 'Back to sign in' }).click()
    await expect(page).toHaveURL('/admin/login')
  })
})

test.describe('the team', () => {
  test.use({ role: 'super_admin', refusals: [/^POST \/api\/team 409$| 40[13]$/] })

  test('someone is added, signs in, gets another role and is removed', async ({ page, openAs, call }) => {
    test.slow()
    const name = unique('Adjoa Sarpong')
    const email = `${name.split(' ').pop()}@e2e.test`
    await page.goto('/admin/team')
    await page.getByRole('button', { name: 'Add a person' }).click()
    const dialog = page.getByRole('dialog', { name: 'Add a person' })
    await dialog.getByRole('button', { name: 'Add person' }).click()
    for (const problem of ['Add their name', 'Enter an address like name@example.com', 'Use at least 10 characters']) await expect(dialog.getByText(problem, { exact: true })).toBeVisible()

    await dialog.getByLabel('Name', { exact: true }).fill(name)
    await dialog.getByLabel('Role').selectOption('Administrator')
    await expect(dialog.getByText(/^Everything an editor can do, plus/)).toBeVisible()
    await dialog.getByRole('button', { name: 'Make one' }).click()
    const password = await dialog.getByLabel('Temporary password').inputValue()
    expect(password).toMatch(/^(\w{4}-){3}\w{4}$/)
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await dialog.getByRole('button', { name: 'Copy' }).click()
    await expect(dialog.getByText('Copied')).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(password)

    // An address that is taken is refused beside its field, and what was typed stays.
    await dialog.getByLabel('Email').fill(PEOPLE.editor.email)
    await dialog.getByRole('button', { name: 'Add person' }).click()
    await expect(dialog.getByRole('alert').or(dialog.getByText(/already/)).first()).toBeVisible()
    await expect(dialog.getByLabel('Name', { exact: true })).toHaveValue(name)
    await dialog.getByLabel('Email').fill(email.toUpperCase())
    await dialog.getByRole('button', { name: 'Add person' }).click()
    await expect(toast(page, `${name} can now sign in.`)).toBeVisible()
    const row = page.getByRole('listitem').filter({ hasText: email })
    await expect(row).toBeVisible()

    const theirs = await openAs(null)
    await theirs.goto('/admin')
    await signIn(theirs, email, password)
    await expect(theirs.getByRole('heading', { level: 1, name: new RegExp(`, ${name}$`) })).toBeVisible()
    await expect(theirs.getByRole('navigation', { name: 'CMS' }).getByRole('link', { name: 'Settings' })).toBeVisible()

    const role = row.getByLabel(`Role of ${name}`)
    await role.selectOption('Editor')
    await page.getByRole('dialog', { name: 'Change this role?' }).getByRole('button', { name: 'Cancel' }).click()
    await expect(role).toHaveValue('admin')
    await role.selectOption('Editor')
    await page.getByRole('dialog', { name: 'Change this role?' }).getByRole('button', { name: 'Change role' }).click()
    await expect(toast(page, `${name} is now an editor.`)).toBeVisible()
    await expect(role).toHaveValue('editor')
    await theirs.reload()
    await expect(theirs.getByRole('navigation', { name: 'CMS' }).getByRole('link', { name: 'Settings' })).toHaveCount(0)

    await row.getByRole('button', { name: `Remove ${name}` }).click()
    await page.getByRole('dialog', { name: 'Remove this person?' }).getByRole('button', { name: 'Remove person' }).click()
    await expect(toast(page, `${name} can no longer sign in.`)).toBeVisible()
    await expect(row).toHaveCount(0)
    await theirs.reload()
    await expect(theirs).toHaveURL(/\/admin\/login/)
    await signIn(theirs, email, password)
    await expect(theirs.getByText('That email and password do not match.')).toBeVisible()
    expect((await (await call('super_admin', 'GET', '/team')).json()).items.map((each: { email: string }) => each.email)).not.toContain(email)
  })

  test('nobody can change or remove themselves, on the screen or past it', async ({ page, call }) => {
    await page.goto('/admin/team')
    const me = page.getByRole('listitem').filter({ hasText: PEOPLE.super_admin.email })
    await expect(me).toContainText('(you)')
    await expect(me).toContainText('Another super administrator has to change your role.')
    await expect(me.getByRole('combobox')).toHaveCount(0)
    await expect(me.getByRole('button')).toHaveCount(0)
    const { user_id } = await (await call('super_admin', 'GET', '/auth/me')).json()
    expect((await call('super_admin', 'PATCH', `/team/${user_id}`, { role: 'editor' })).status()).toBe(403)
    expect((await call('super_admin', 'DELETE', `/team/${user_id}`)).status()).toBe(403)
  })
})

test('the profile: the name shows in the menu and beside what they do, and the password link works', async ({ page, call }) => {
  const { email, password, full_name } = await hire(call, 'admin')
  await page.goto('/admin/profile')
  await signIn(page, email, password)
  await expect(page).toHaveURL('/admin/profile')
  const name = page.getByLabel('Name')
  await expect(name).toHaveValue(full_name)
  await expect(page.getByLabel('Email')).toHaveValue(email)
  await expect(page.getByLabel('Email')).not.toBeEditable()
  const save = page.getByRole('button', { name: 'Save name' })
  await expect(save).toBeDisabled()
  await name.fill('   ')
  await save.click()
  await expect(page.getByText('Add your name')).toBeVisible()

  const renamed = unique('Yaa Asantewaa')
  await name.fill(renamed)
  await save.click()
  await expect(page.getByText('Your name is saved.')).toBeVisible()
  await expect(page.getByRole('button', { name: `Your account, ${renamed}` })).toBeVisible()
  await page.getByRole('navigation', { name: 'CMS' }).getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(`, ${renamed}$`) })).toBeVisible()

  await page.goto('/admin/profile')
  await page.getByRole('button', { name: 'Email me a link' }).click()
  await expect(page.getByText(new RegExp(`A link is on its way to ${email}`))).toBeVisible()
  await expect.poll(() => resetLink(email)).toBeTruthy()
  await page.goto(resetLink(email)!)
  await expect(page.getByRole('heading', { level: 1, name: 'Choose a new password' })).toBeVisible()
})
