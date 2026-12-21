import { readFileSync } from 'node:fs'
import type { APIResponse, Page } from '@playwright/test'
import { addContent, openSettings, saveSettings, toast } from '../support/cms'
import { API_LOG, type Role } from '../support/env'
import { visit } from '../support/pages'
import { expect, test, unique } from '../support/test'

type Call = (role: Role | null, method: string, path: string, data?: unknown) => Promise<APIResponse>
interface Log {
  recipient: string
  channel: string
  event: string
  status: string
  subject_or_type: string
}

const address = () => `${unique('reader').replace(' ', '')}@example.com`
const subscribe = async (call: Call, email = address()) => {
  expect((await call(null, 'POST', '/newsletter', { email, consent: true })).ok()).toBe(true)
  return email
}
/** A chapter form. Under 18 with a guardian, unless told otherwise. */
const apply = async (call: Call, fields: object) => {
  const guardian = { under_18: true, guardian_name: 'Esi Owusu', guardian_email: 'esi@example.com', guardian_consent: true }
  const sent = { pathway: 'chapter', full_name: 'Abena Owusu', country: 'Ghana', message: 'I would like to join.', school: 'Achimota School', level: 'high_school', consent: true, ...guardian, ...fields }
  const response = await call(null, 'POST', '/submissions', sent)
  expect(response.status(), await response.text()).toBe(201)
}
const logsTo = async (call: Call, recipient: string): Promise<Log[]> => {
  const { items } = await (await call('admin', 'GET', '/comms/logs?limit=200')).json()
  return items.filter((log: Log) => log.recipient === recipient)
}
const recipients = (page: Page) => page.getByRole('list', { name: 'Recipients' })

test.describe('subscribers', () => {
  test.use({ role: 'admin' })

  test('signing up twice makes one subscriber, who can leave, come back and be deleted', async ({ page, call, openAs }) => {
    const email = address()
    const visitor = await openAs(null)
    for (const typed of [email, email.toUpperCase()]) {
      await visit(visitor, '/')
      const form = visitor.getByRole('region', { name: 'News by email' })
      await form.getByLabel('Email address').fill(typed)
      await form.getByLabel(/^Email me news about the work/).check()
      await form.getByRole('button', { name: 'Sign up' }).click()
      // The same thanks both times, so the form does not say who is on the list.
      await expect(form.getByText('Your address is on the list.')).toBeVisible()
    }

    await page.goto('/admin/subscribers')
    const box = page.getByRole('searchbox', { name: 'Search by email' })
    await box.fill(email.toUpperCase())
    await expect(page.getByText('1 person', { exact: true })).toBeVisible()
    const row = page.getByRole('row').filter({ hasText: email })
    await expect(row).toContainText('Still subscribed')

    await row.getByRole('button', { name: `Unsubscribe ${email}` }).click()
    await expect(toast(page, `${email} will get no more emails.`)).toBeVisible()
    await expect(row.getByText('Unsubscribed', { exact: true })).toBeVisible()
    const status = page.getByLabel('Status')
    await status.selectOption('Subscribed')
    await expect(page.getByText('Nobody fits that search.')).toBeVisible()
    await status.selectOption('Unsubscribed')
    await expect(row).toBeVisible()
    // Coming back is asked about first.
    await row.getByRole('button', { name: `Resubscribe ${email}` }).click()
    const again = page.getByRole('dialog', { name: 'Subscribe this person again?' })
    await again.getByRole('button', { name: 'Cancel' }).click()
    await expect(row.getByText('Unsubscribed', { exact: true })).toBeVisible()
    await row.getByRole('button', { name: `Resubscribe ${email}` }).click()
    await again.getByRole('button', { name: 'Subscribe again' }).click()
    await expect(toast(page, `${email} is subscribed again.`)).toBeVisible()

    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV' }).click()])
    expect(download.suggestedFilename()).toMatch(/^raupam-subscribers-\d{4}-\d\d-\d\d\.csv$/)
    const lines = readFileSync((await download.path())!, 'utf8').replace(/^\ufeff/, '').split('\r\n')
    expect(lines[0]).toBe('"Email","Name","Phone","Country","Wrote about","Status","First signed up (GMT)","Last agreed to emails (GMT)","Unsubscribed (GMT)"')
    expect(lines.filter((line) => line.includes(email))).toEqual([expect.stringMatching(/^"[^"]+","","","","","Subscribed","[\d :-]{16}","[\d :-]{16}",""$/)])

    await status.selectOption('Everyone')
    await row.getByRole('button', { name: `Delete ${email}` }).click()
    await page.getByRole('dialog', { name: 'Delete this subscriber?' }).getByRole('button', { name: 'Delete subscriber' }).click()
    await expect(toast(page, `Deleted ${email}.`)).toBeVisible()
    await page.getByRole('button', { name: 'Clear filters' }).click()
    await expect(box).toHaveValue('')
    expect((await (await call('admin', 'GET', `/subscribers?q=${email}`)).json()).count).toBe(0)
  })

  test('the link in the email works twice, and lets people change their mind', async ({ page, call, openAs }) => {
    const email = await subscribe(call)
    const link = () => readFileSync(API_LOG, 'utf8').split(`[email simulated] to: ${email}\n`)[1]?.match(/(\/unsubscribe\?token=\S+)/)?.[1]
    await expect.poll(link).toBeTruthy()
    const visitor = await openAs(null)
    const state = async () => (await (await call('admin', 'GET', `/subscribers?q=${email}`)).json()).items[0].status
    await visit(visitor, link()!)
    await visitor.getByRole('main').getByRole('link').last().click()
    await expect(visitor).toHaveURL('/')
    expect(await state()).toBe('subscribed')
    for (let i = 0; i < 2; i++) {
      await visit(visitor, link()!)
      await visitor.getByRole('main').getByRole('button', { name: 'Unsubscribe' }).click()
      await expect(visitor.getByRole('heading', { level: 1, name: 'You are unsubscribed.' })).toBeVisible()
      expect(await state()).toBe('unsubscribed')
    }
    // Signing up again brings them back.
    await subscribe(call, email)
    expect(await state()).toBe('subscribed')
    await page.goto('/admin/subscribers')
    await expect(page.getByRole('row').filter({ hasText: email })).toContainText('Still subscribed')
  })
})

test.describe('an unsubscribe link that is wrong', () => {
  test.use({ refusals: [/^POST \/api\/newsletter\/unsubscribe 40[04]$/] })

  test('says so in plain words', async ({ page }) => {
    await visit(page, '/unsubscribe')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('main').getByRole('button')).toHaveCount(0)
    for (const token of ['nonsense', '00000000-0000-4000-8000-000000000000']) {
      await visit(page, `/unsubscribe?token=${token}`)
      await page.getByRole('main').getByRole('button', { name: 'Unsubscribe' }).click()
      await expect(page.getByText('This link does not work any more. You may already be off the list.')).toBeVisible()
    }
  })
})

test.describe('an announcement', () => {
  test.use({ role: 'admin', refusals: [/^POST \/api\/comms\/send-email 502$/] })

  test('goes to the people who were ticked, says that it was a trial run, and is in the delivery log', async ({ page, call }) => {
    test.slow()
    const mark = unique('crew').replace(' ', '')
    const [first, second] = [`a.${mark}@example.com`, `b.${mark}@example.com`]
    await subscribe(call, first)
    await subscribe(call, second)
    const subject = unique('First gathering')
    await page.goto('/admin/notifications')
    const list = recipients(page)
    const send = page.getByRole('button', { name: /^Review and send/ })

    await send.click()
    for (const problem of ['Choose at least one person.', 'Add a subject', 'Write a message']) await expect(page.getByText(problem, { exact: true })).toBeVisible()

    await page.getByRole('searchbox', { name: 'Search recipients' }).fill(mark)
    await expect(list.getByRole('listitem')).toHaveCount(2)
    await page.getByLabel('Select all 2 shown').check()
    await expect(page.getByText('Choose at least one person.')).toHaveCount(0)
    await expect(page.getByText(/^2 of \d+ selected$/)).toBeVisible()
    await list.getByLabel(second).uncheck()
    await expect(page.getByRole('button', { name: 'Review and send to 1 person' })).toBeVisible()
    await page.getByRole('button', { name: 'Clear', exact: true }).click()
    await expect(page.getByText(/^0 of \d+ selected$/)).toBeVisible()
    await page.getByLabel('Select all 2 shown').check()

    await page.getByLabel('Subject').fill(subject)
    await page.getByLabel('Message').fill('We meet on Saturday.\n\nBring a friend.')
    const preview = page.locator('section', { has: page.getByRole('heading', { name: 'Preview' }) })
    await expect(preview.getByText(subject)).toBeVisible()
    await expect(preview.getByText('Bring a friend.', { exact: true })).toBeVisible()
    // The foot of the preview is the foot of the real email, which leaves out a strapline that is empty.
    await expect(preview.getByText(/^Real African Union/)).toHaveText(/[^,\s]$/)

    await page.getByRole('button', { name: 'Review and send to 2 people' }).click()
    const question = page.getByRole('dialog', { name: 'Send this email?' })
    await expect(question).toContainText(`2 people`)
    await expect(question).toContainText(subject)
    await question.getByRole('button', { name: 'Cancel' }).click()
    expect(await logsTo(call, first)).not.toContainEqual(expect.objectContaining({ event: 'manual' }))
    await page.getByRole('button', { name: 'Review and send to 2 people' }).click()
    await question.getByRole('button', { name: 'Send email to 2' }).click()
    await expect(page.getByText('This was a trial run. No email left the server.')).toBeVisible()
    await expect(page.getByLabel('Subject')).toHaveValue('')

    await page.getByRole('button', { name: 'See the delivery log' }).click()
    await expect(page).toHaveURL('/admin/notifications?view=log')
    const entry = page.getByRole('listitem').filter({ hasText: subject })
    await expect(entry).toHaveCount(2)
    await entry.first().getByText(subject).first().click()
    await expect(entry.first()).toContainText('Sent by staff')
    await expect(entry.first()).toContainText('reason: RESEND_API_KEY or RESEND_FROM_EMAIL is not set')
    await page.getByLabel('Channel').selectOption('SMS')
    await expect(page).toHaveURL('/admin/notifications?view=log&channel=sms')
    await expect(entry).toHaveCount(0)
    await page.getByLabel('Channel').selectOption('Email')
    await page.getByLabel('Status').selectOption('Simulated')
    await expect(entry).toHaveCount(2)
    await page.getByLabel('Status').selectOption('Failed')
    await page.getByRole('button', { name: 'Clear filters' }).click()
    await expect(page).toHaveURL('/admin/notifications?view=log')
    await expect(entry).toHaveCount(2)
  })

  test('is not sent twice when the answer is lost, and says what did not go out', async ({ page, call }) => {
    const email = await subscribe(call)
    const subject = unique('Sent once')
    await page.goto('/admin/notifications')
    await page.getByRole('searchbox', { name: 'Search recipients' }).fill(email)
    await recipients(page).getByLabel(email).check()
    await page.getByLabel('Subject').fill(subject)
    await page.getByLabel('Message').fill('Only once, please.')
    const send = async () => {
      await page.getByRole('button', { name: 'Review and send to 1 person' }).click()
      await page.getByRole('dialog').getByRole('button', { name: 'Send email to 1' }).click()
    }
    const wire = '**/api/comms/send-email'
    // The server sends, but its answer never arrives.
    await page.route(wire, async (route) => {
      await route.fetch()
      await route.fulfill({ status: 502, contentType: 'text/html', body: '<h1>Bad gateway</h1>' })
    }, { times: 1 })
    await send()
    await expect(page.getByText(/Your message is still here\. If you send it again, nobody who already received it will get it twice\./)).toBeVisible()
    await expect(page.getByLabel('Subject')).toHaveValue(subject)
    await send()
    await expect(page.getByText('Nothing was sent. The one recipient was skipped.')).toBeVisible()
    expect((await logsTo(call, email)).filter((log) => log.subject_or_type === subject)).toHaveLength(1)

    await page.route(wire, (route) => route.fulfill({ json: { sent: 0, failed: 1, simulated: 0, skipped: 0 } }), { times: 1 })
    await page.getByLabel('Message').fill('Another try.')
    await send()
    await expect(page.getByText('Your message is still below. Sending it again goes only to the people it did not reach.')).toBeVisible()
    await expect(page.getByLabel('Message')).toHaveValue('Another try.')
  })

  test('never offers somebody who unsubscribed or is under 18, in any list', async ({ page, call }) => {
    const mark = unique('mix').replace(' ', '')
    const at = (name: string) => `${name}.${mark}@example.com`
    const adult = { under_18: false, level: 'undergraduate', guardian_name: '', guardian_email: '', guardian_consent: false }
    // Signed up for news first, and said on a form later that they are under 18.
    await subscribe(call, at('young'))
    await apply(call, { email: at('young') })
    await subscribe(call, at('grown'))
    await apply(call, { ...adult, email: at('grown'), full_name: `Kofi ${mark}`, phone: '0247000001', sms_consent: true })
    // An under-18 form that has been archived still counts, whatever else came from that address.
    await apply(call, { email: at('archived') })
    const old = (await (await call('admin', 'GET', `/submissions?q=${at('archived')}`)).json()).items[0]
    await call('admin', 'PATCH', `/submissions/${old.id}`, { status: 'archived' })
    await apply(call, { ...adult, email: at('archived') })
    await subscribe(call, at('left'))
    await apply(call, { ...adult, email: at('left') })
    const left = (await (await call('admin', 'GET', `/subscribers?q=${at('left')}`)).json()).items[0]
    await call('admin', 'PATCH', `/subscribers/${left.id}`, { status: 'unsubscribed' })

    await page.goto('/admin/notifications')
    const list = recipients(page)
    const box = page.getByRole('searchbox', { name: 'Search recipients' })
    await box.fill(mark)
    await expect(list.getByRole('listitem')).toHaveText([at('grown')])
    await expect(page.getByText(/left out: they are under 18, so they get no news\.$/)).toBeVisible()
    await page.getByLabel('People who wrote to you').check()
    await expect(page.getByText(/left out: they unsubscribed from your emails or are under 18\.$/)).toBeVisible()
    await expect(box).toHaveValue('')
    await box.fill(mark)
    await expect(list.getByRole('listitem')).toHaveCount(1)
    await expect(list.getByRole('listitem')).toContainText(`${at('grown')}, Chapter`)
    await page.getByLabel('Category').selectOption('Chapter')
    await expect(list.getByRole('listitem')).toHaveCount(1)
    await page.getByRole('group', { name: 'Send by' }).getByRole('button', { name: 'SMS' }).click()
    await expect(page.getByLabel('Subject')).toHaveCount(0)
    await expect(box).toHaveValue('')
    await box.fill(mark)
    await expect(list.getByRole('listitem')).toHaveCount(1)
    await expect(list.getByRole('listitem')).toContainText('+233247000001')

    // The server holds to it too, for a list that comes down to one person.
    const alone = (recipient: string) =>
      call('admin', 'POST', '/comms/send-email', { recipients: [recipient], subject: 'News', message: 'News', idempotency_key: crypto.randomUUID(), broadcast: true })
    for (const name of ['young', 'left']) expect(await (await alone(at(name))).json(), name).toMatchObject({ simulated: 0, skipped: 1 })
    expect(await (await alone(at('grown'))).json()).toMatchObject({ simulated: 1, skipped: 0 })
  })

  test('the SMS counter counts as phones do', async ({ page, call }) => {
    await apply(call, { under_18: false, guardian_name: '', guardian_email: '', guardian_consent: false, email: address(), phone: '0247000002', sms_consent: true })
    await page.goto('/admin/notifications')
    await page.getByRole('group', { name: 'Send by' }).getByRole('button', { name: 'SMS' }).click()
    const message = page.getByLabel('Message')
    const note = page.locator('main form').getByText(/of 480 characters/).first()
    for (const [text, expected] of [
      ['', '0 of 480 characters, 0 texts per person.'],
      ['a'.repeat(160), '160 of 480 characters, 1 text per person.'],
      ['a'.repeat(161), '161 of 480 characters, 2 texts per person.'],
      ['a'.repeat(307), '307 of 480 characters, 3 texts per person.'],
      // These take two places in a text.
      ['€'.repeat(80), '80 of 480 characters, 1 text per person.'],
      ['€'.repeat(81), '81 of 480 characters, 2 texts per person.'],
      [`${'a'.repeat(69)}Ɛ`, '70 of 480 characters, 1 text per person. An emoji or special letter means each text holds less.'],
      [`${'a'.repeat(70)}Ɛ`, '71 of 480 characters, 2 texts per person. An emoji or special letter means each text holds less.'],
    ] as const) {
      await message.fill(text)
      await expect(note).toHaveText(expected)
    }
    await message.fill('a'.repeat(485))
    await page.getByRole('button', { name: /^Review and send/ }).click()
    await expect(page.getByText('A text can hold 480 characters. Shorten it by 5.')).toBeVisible()
  })

  test('the delivery log explains each outcome', async ({ page }) => {
    const row = (id: string, fields: object) => ({ id, channel: 'email', event: 'manual', recipient: `${id}@example.com`, subject_or_type: `About ${id}`, provider_response: {}, created_at: new Date().toISOString(), ...fields })
    await page.route('**/api/comms/logs?*', (route) =>
      route.fulfill({
        json: {
          count: 3,
          items: [
            row('one', { status: 'sent', provider_response: { id: 'abc-123' } }),
            row('two', { status: 'failed', provider_response: { error: 'The email service did not answer in time.', uncertain: true } }),
            row('three', { status: 'pending', channel: 'sms', event: 'submission.alert' }),
          ],
        },
      }),
    )
    await page.goto('/admin/notifications?status=failed')
    await expect(page.getByLabel('Status')).toHaveValue('failed')
    const entry = (words: string) => page.getByRole('listitem').filter({ hasText: words })
    for (const id of ['one', 'two', 'three']) await entry(`About ${id}`).getByText(`About ${id}`).first().click()
    await expect(entry('About one')).toContainText('Sent')
    await expect(entry('About one')).toContainText('id: abc-123')
    await expect(entry('About two')).toContainText('Failed')
    await expect(entry('About two')).toContainText('The result is unclear: it may have arrived.')
    await expect(entry('About three')).toContainText('Unconfirmed')
    await expect(entry('About three')).toContainText('Alert to staff about a new message')
    await expect(entry('About three')).toContainText('No answer recorded')
    await expect(page.getByText(/^Unconfirmed means sending started/)).toBeVisible()
  })
})

test.describe('automatic messages', () => {
  test.describe.configure({ mode: 'serial' })
  test.use({ role: 'admin', refusals: [/^PUT \/api\/site-settings 400$/] })

  test('the team hears about messages and new items, and subscribers about news, as the switches say', async ({ page, call }) => {
    test.slow()
    const before = (await (await call('admin', 'GET', '/admin/settings')).json()).notifications
    const team = `team.${address()}`
    const reader = await subscribe(call)
    // A phone number is told about a kind of event once in ten minutes, so each run needs one of its own.
    const phone = `+23324${String(Date.now()).slice(-7)}`
    const switches = page.getByRole('switch')
    const wanted = { 'Email when a message arrives': true, 'SMS when a message arrives': true, 'Email when something is published': true, 'SMS when something is published': true, 'Email subscribers about new items': true }
    const flip = async (on: boolean) => {
      await openSettings(page, 'notifications')
      for (const label of Object.keys(wanted)) {
        const one = switches.and(page.getByLabel(label, { exact: true }))
        if ((await one.getAttribute('aria-checked')) !== String(on)) await one.click()
        await expect(one).toHaveAttribute('aria-checked', String(on))
      }
    }
    try {
      await flip(true)
      await page.getByRole('button', { name: 'Add an email address' }).click()
      const emails = page.getByRole('textbox', { name: /^Email address/ }).last()
      await emails.fill('not an address')
      await page.getByRole('button', { name: 'Add a phone number' }).click()
      const phones = page.getByRole('textbox', { name: /^Phone number/ }).last()
      await phones.fill('123')
      await page.getByRole('button', { name: 'Save notifications' }).click()
      await expect(emails).toHaveAttribute('aria-invalid', 'true')
      await emails.fill(team)
      // The server knows which numbers can be real, and its answer lands beside the field.
      await page.getByRole('button', { name: 'Save notifications' }).click()
      await expect(phones).toHaveAttribute('aria-invalid', 'true')
      await phones.fill(phone.replace('+233', '0'))
      await saveSettings(page, 'notifications')

      const writer = address()
      await apply(call, { email: writer })
      await expect.poll(async () => (await logsTo(call, team)).map((log) => log.subject_or_type)).toEqual([expect.stringMatching(/^New message: Join a campus/)])
      await expect.poll(async () => (await logsTo(call, phone)).map((log) => log.event)).toEqual(['submission.alert'])
      await expect.poll(async () => (await logsTo(call, writer)).map((log) => log.event)).toEqual(['submission.confirmation'])
      // The team's copy has the answers, so nobody has to open the CMS to read them.
      const letter = readFileSync(API_LOG, 'utf8').split(`[email simulated] to: ${team}\n`)[1]!
      for (const answer of ['Achimota School', 'Level: High school', 'Under 18: yes', 'Parent or guardian: Esi Owusu', 'I would like to join.', '/admin/messages']) expect(letter).toContain(answer)

      const news = await addContent(call, { title: unique('A new note'), status: 'published' })
      await expect.poll(async () => (await logsTo(call, team)).map((log) => log.subject_or_type)).toContain(`Published: ${news.title}`)
      await expect.poll(async () => (await logsTo(call, phone)).map((log) => log.event).sort()).toEqual(['content.published', 'submission.alert'])
      await expect.poll(async () => (await logsTo(call, reader)).filter((log) => log.event === 'content.announcement').map((log) => log.subject_or_type)).toContain(news.title)

      await flip(false)
      await saveSettings(page, 'notifications')
      const quiet = address()
      await apply(call, { email: quiet })
      const unheard = await addContent(call, { title: unique('A quiet note'), status: 'published' })
      // The thank-you is sent in the same breath, so once it is there an alert would be too.
      await expect.poll(async () => (await logsTo(call, quiet)).length).toBe(1)
      const heard = [...(await logsTo(call, team)), ...(await logsTo(call, reader))].map((log) => log.subject_or_type)
      expect(heard).not.toContain(`Published: ${unheard.title}`)
      expect(heard).not.toContain(unheard.title)
      expect((await logsTo(call, team)).filter((log) => log.event === 'submission.alert')).toHaveLength(1)
    } finally {
      await call('super_admin', 'PUT', '/site-settings', { key: 'notifications', value: before })
    }
  })
})
