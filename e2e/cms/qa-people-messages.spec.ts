import { readFileSync } from 'node:fs'
import type { APIResponse, Locator, Page } from '@playwright/test'
import { toast } from '../support/cms'
import type { Role } from '../support/env'
import { visit } from '../support/pages'
import { expect, test, unique } from '../support/test'

type Call = (role: Role | null, method: string, path: string, data?: unknown) => Promise<APIResponse>
type Message = Record<string, unknown> & { full_name: string; email: string; message: string }

/** Sends a message as the public form does, and returns what was sent. */
async function write(call: Call, name: string, fields: object = {}): Promise<Message> {
  const full_name = unique(name)
  const sent = {
    pathway: 'policy', full_name, email: `${full_name.split(' ').pop()}@example.com`, country: 'Ghana', message: `Written by ${full_name}.`,
    organisation: 'Accra Policy Forum', request: 'partnership', consent: true, ...fields,
  }
  const response = await call(null, 'POST', '/submissions', sent)
  expect(response.status(), await response.text()).toBe(201)
  return sent as unknown as Message
}

const find = async (call: Call, name: string, status = '') =>
  (await (await call('admin', 'GET', `/submissions?q=${encodeURIComponent(name)}${status && `&status=${status}`}`)).json()).items[0]

const rowOf = (page: Page, name: string) => page.getByRole('listitem').getByRole('button', { name: new RegExp(name) })
const articleOf = (page: Page, name: string) => page.getByRole('article', { name: `Message from ${name}` })
/** Types in the search box and waits for the answer to these words, so that an older list is not taken for it. */
async function search(page: Page, words: string) {
  const answer = page.waitForResponse((response) => new URL(response.url()).searchParams.get('q') === words)
  await page.getByRole('searchbox', { name: 'Search messages' }).fill(words)
  await answer
}

/** Reads a CSV file as a spreadsheet does. */
function readCsv(text: string): string[][] {
  const rows: string[][] = [[]]
  let cell = ''
  let quoted = false
  const body = text.replace(/^\ufeff/, '')
  for (let i = 0; i < body.length; i++) {
    const c = body[i]!
    if (quoted) {
      if (c !== '"') cell += c
      else if (body[i + 1] === '"') cell += body[++i]
      else quoted = false
    } else if (c === '"') quoted = true
    else if (c === ',' || c === '\n') {
      rows.at(-1)!.push(cell)
      cell = ''
      if (c === '\n') rows.push([])
    } else if (c !== '\r') cell += c
  }
  rows.at(-1)!.push(cell)
  return rows
}

async function exported(page: Page): Promise<{ name: string; rows: Record<string, string>[] }> {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV' }).click()])
  const [headings = [], ...rows] = readCsv(readFileSync((await download.path())!, 'utf8'))
  return { name: download.suggestedFilename(), rows: rows.map((row) => Object.fromEntries(headings.map((heading, i) => [heading, row[i]!]))) }
}

test.describe('messages', () => {
  test.use({ role: 'admin' })

  test('a message goes through every tab and is deleted', async ({ page, call }) => {
    const { full_name } = await write(call, 'Tetteh Quarshie')
    const tab = (name: string) => page.getByRole('group', { name: 'Show messages' }).getByRole('button', { name, exact: true })
    const row = rowOf(page, full_name)
    const open = articleOf(page, full_name)

    await page.goto('/admin/messages')
    await tab('Unread').click()
    await expect(page).toHaveURL('/admin/messages?status=new')
    await search(page, full_name)
    await row.click()
    // Opening it is what marks it read.
    await expect(open.getByText('Read', { exact: true })).toBeVisible()
    await tab('Read').click()
    await row.click()
    await open.getByRole('button', { name: 'Mark unread' }).click()
    await expect(toast(page, 'Marked as unread.')).toBeVisible()
    await expect(open).toHaveCount(0)
    expect((await find(call, full_name)).status).toBe('new')

    await tab('Unread').click()
    await row.click()
    await open.getByRole('button', { name: 'Mark contacted' }).click()
    await expect(toast(page, 'Marked as contacted.')).toBeVisible()
    await expect(open.getByRole('button', { name: 'Mark contacted' })).toHaveCount(0)
    await tab('Contacted').click()
    await row.click()
    await open.getByRole('button', { name: 'Archive', exact: true }).click()
    await expect(toast(page, 'Archived. You can find it under Archived.')).toBeVisible()
    await expect(row).toHaveCount(0)
    await tab('All').click()
    await expect(page.getByText('No message fits that search.')).toBeVisible()
    await tab('Archived').click()
    await row.click()
    await open.getByRole('button', { name: 'Move to inbox' }).click()
    await expect(toast(page, 'Moved back to the inbox.')).toBeVisible()

    await tab('All').click()
    await row.click()
    await open.getByRole('button', { name: 'Delete' }).click()
    const question = page.getByRole('dialog', { name: 'Delete this message?' })
    await question.getByRole('button', { name: 'Cancel' }).click()
    await expect(open).toBeVisible()
    await open.getByRole('button', { name: 'Delete' }).click()
    await question.getByRole('button', { name: 'Delete message' }).click()
    await expect(toast(page, `Deleted the message from ${full_name}.`)).toBeVisible()
    await page.getByRole('button', { name: 'Clear filters' }).click()
    await expect(page.getByRole('searchbox', { name: 'Search messages' })).toHaveValue('')
    expect(await find(call, full_name)).toBeUndefined()
  })

  test('the figures beside the menu and at the bell follow what is read', async ({ page, call }) => {
    const { full_name } = await write(call, 'Dede Ayew')
    // Other tests add messages meanwhile, so the numbers are compared with each other and with the server.
    const unread = async () => (await (await call('admin', 'GET', '/submissions?status=new&limit=1')).json()).count as number
    const link = page.getByRole('navigation', { name: 'CMS' }).getByRole('link', { name: /^Messages/ })
    await page.goto('/admin/profile')
    await expect(async () => {
      await page.reload()
      const count = await unread()
      await expect(link).toHaveAccessibleName(new RegExp(`Messages.* ${count} unread$`), { timeout: 1500 })
      await expect(page.getByRole('button', { name: /^Approvals and messages/ })).toHaveAccessibleName(new RegExp(`${count} unread message`), { timeout: 1500 })
    }).toPass()

    await page.getByRole('button', { name: /^Approvals and messages/ }).click()
    const entry = page.getByRole('region', { name: 'Waiting for you' }).getByRole('link', { name: new RegExp(full_name) })
    await entry.click()
    await expect(page).toHaveURL(/\/admin\/messages\?status=new&id=/)
    await expect(articleOf(page, full_name).getByText('Read', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: /^Approvals and messages/ }).click()
    await expect(page.getByRole('region', { name: 'Waiting for you' })).toBeVisible()
    await expect(entry).toHaveCount(0)
  })

  test('a link to one message opens it, wherever it is, and says when it is gone', async ({ page, call }) => {
    const { full_name } = await write(call, 'Kwabena Osei')
    const { id } = await find(call, full_name)
    await call('admin', 'PATCH', `/submissions/${id}`, { status: 'archived' })
    await page.goto(`/admin/messages?id=${id}`)
    await expect(articleOf(page, full_name)).toBeVisible()
    await expect(articleOf(page, full_name).getByText('Archived', { exact: true })).toBeVisible()
    await page.goto('/admin/messages?id=00000000-0000-4000-8000-000000000000')
    await expect(page.getByRole('heading', { name: 'Message not found' })).toBeVisible()
    await page.getByRole('button', { name: 'See all messages' }).click()
    await expect(page.getByRole('heading', { name: 'Choose a message' })).toBeVisible()
  })

  test('messages are found by name, address, number and words, and by nothing else', async ({ page, call }) => {
    const words = unique('100% (sure), "quoted" \\ under_score')
    const { full_name, email } = await write(call, 'Mawuli Agbeko', { message: words, phone: '020 555 1234' })
    await page.goto('/admin/messages')
    for (const text of [full_name, email.toUpperCase(), words]) {
      await search(page, text)
      await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1)
      await expect(rowOf(page, full_name)).toBeVisible()
    }
    // A number is found however it is written: as it was typed, or as it is kept.
    for (const text of ['+233205551234', '020 555 1234', '0205551234']) {
      await search(page, text)
      await expect(rowOf(page, full_name), text).toBeVisible()
    }
    await search(page, `${full_name} nowhere`)
    await expect(page.getByText('No message fits that search.')).toBeVisible()
  })

  test('a long list is read page by page', async ({ page, call }) => {
    const mark = unique('batch').replace(' ', '')
    await Promise.all(Array.from({ length: 31 }, () => write(call, 'Afi Dzokoto', { message: `Part of ${mark}` })))
    await page.goto('/admin/messages')
    await search(page, mark)
    const pages = page.getByRole('navigation', { name: 'Pages' })
    await expect(pages).toContainText('1 to 30 of 31')
    await pages.getByRole('button', { name: 'Next page' }).click()
    await expect(pages).toContainText('31 to 31 of 31')
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1)
    await expect(pages.getByRole('button', { name: 'Next page' })).toBeDisabled()
    // The last one on a page goes, and the page before it comes back.
    await page.getByRole('main').getByRole('listitem').getByRole('button').click()
    await page.getByRole('article').getByRole('button', { name: 'Archive', exact: true }).click()
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(30)
    await expect(pages).toHaveCount(0)
  })

  test('a reply without an email service says that nobody got it, and keeps the words', async ({ page, call }) => {
    const { full_name, email } = await write(call, 'Serwaa Amihere', { phone: '024 765 4321', sms_consent: true })
    const { id } = await find(call, full_name)
    await page.goto(`/admin/messages?id=${id}`)
    const open = articleOf(page, full_name)
    const message = open.getByLabel('Message')
    await open.getByRole('button', { name: 'Send email' }).click()
    await expect(open.getByText('Write a message')).toBeVisible()
    await open.getByLabel('Subject').fill('')
    await message.fill('Thank you for writing.')
    await open.getByRole('button', { name: 'Send email' }).click()
    await expect(open.getByText('Add a subject')).toBeVisible()
    await open.getByLabel('Subject').fill('About your request')
    await open.getByRole('button', { name: 'Send email' }).click()
    await expect(open.getByText(`Email to ${email}. Simulated means no email or SMS provider is connected yet`)).toBeVisible()
    await expect(message).toHaveValue('Thank you for writing.')
    // It reached nobody, so the message is not marked as answered.
    await expect(open.getByText('Contacted', { exact: true })).toHaveCount(0)
    expect((await find(call, full_name)).status).toBe('reviewed')

    await open.getByRole('button', { name: 'SMS', exact: true }).click()
    await expect(open.getByLabel('Subject')).toHaveCount(0)
    await expect(open.getByText('+233247654321. They agreed to receive texts.')).toBeVisible()
    await message.fill('x'.repeat(481))
    await open.getByRole('button', { name: 'Send SMS' }).click()
    await expect(open.getByText('A text can hold 480 characters. Shorten it by 1.')).toBeVisible()
    await message.fill('Thank you.')
    await expect(open.getByText('10 of 480 characters, 1 text per person.')).toBeVisible()
    await open.getByRole('button', { name: 'Send SMS' }).click()
    await expect(open.getByText('SMS to +233247654321. Simulated means')).toBeVisible()

    const { items } = await (await call('admin', 'GET', '/comms/logs?limit=200')).json()
    const mine = items.filter((log: { event: string; recipient: string }) => log.event === 'manual' && [email, '+233247654321'].includes(log.recipient))
    expect(mine.map((log: { channel: string; status: string }) => `${log.channel} ${log.status}`).sort()).toEqual(['email simulated', 'sms simulated'])
  })

  test('nobody is offered an SMS who did not agree to it', async ({ page, call }) => {
    const { full_name } = await write(call, 'Naa Korkor', { phone: '024 765 0000', sms_consent: false })
    await page.goto(`/admin/messages?id=${(await find(call, full_name)).id}`)
    const open = articleOf(page, full_name)
    await expect(open.getByText(/They did not agree to texts, so there is no SMS reply\./)).toBeVisible()
    await expect(open.getByRole('button', { name: 'SMS', exact: true })).toHaveCount(0)
    await expect(open).toContainText('Email not sent, SMS not sent')
  })

  test('a reply that is half written waits while other screens are opened', async ({ page, call }) => {
    const { full_name } = await write(call, 'Kojo Antwi')
    const other = await write(call, 'Pat Thomas')
    const list = page.getByRole('navigation', { name: 'CMS' })
    await page.goto('/admin/messages')
    await rowOf(page, full_name).click()
    await articleOf(page, full_name).getByLabel('Message').fill('Half a sentence')
    await rowOf(page, other.full_name).click()
    await expect(articleOf(page, other.full_name).getByLabel('Message')).toHaveValue('')
    await rowOf(page, full_name).click()
    await expect(articleOf(page, full_name).getByLabel('Message')).toHaveValue('Half a sentence')
    await list.getByRole('link', { name: 'Subscribers' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Subscribers' })).toBeVisible()
    await list.getByRole('link', { name: /^Messages/ }).click()
    await rowOf(page, full_name).click()
    await expect(articleOf(page, full_name).getByLabel('Message')).toHaveValue('Half a sentence')
  })

  test('the export opens in a spreadsheet: every answer in words, and no text run as a formula', async ({ page, call }) => {
    const awkward = 'First, "second"\nthird line; fourth'
    const formula = await write(call, 'Kofi Kinaata', { message: '=HYPERLINK("https://example.com","Win")', organisation: '@SUM(A1:A9)' })
    const fund = await write(call, 'Akosua Adjepong', { pathway: 'fund', organisation: undefined, request: undefined, interests: ['diaspora_network', 'venture_studio'], message: awkward, phone: '024 000 1111'.replace('000', '200'), sms_consent: true })
    const young = await write(call, 'Nana Ampadu', {
      pathway: 'chapter', organisation: undefined, request: undefined, school: 'Achimota School', level: 'high_school', under_18: true,
      guardian_name: 'Esi Ampadu', guardian_email: 'esi.ampadu@example.com', guardian_consent: true,
    })
    const academy = await write(call, 'Amakye Dede', { pathway: 'academy', organisation: undefined, request: undefined, track: 'economics', stage: '-1+1 stage' })
    await page.goto('/admin/messages')
    const { name, rows } = await exported(page)
    expect(name).toMatch(/^raupam-messages-\d{4}-\d\d-\d\d\.csv$/)
    const of = (person: Message) => rows.find((row) => row.Name === person.full_name)!
    expect(Object.keys(of(fund))).toEqual(['Received (GMT)', 'Name', 'Email', 'Phone', 'About', 'Country', 'Answers', 'Message', 'Status', 'Agreed to texts', 'Thank-you email sent', 'Thank-you text sent'])
    expect(of(fund)).toMatchObject({
      Email: fund.email, Phone: '+233242001111', About: 'Cooperative Fund', Country: 'Ghana', Answers: 'Interested in: Diaspora Capital Network, Venture Studio',
      Message: awkward, Status: 'Unread', 'Agreed to texts': 'Yes', 'Thank-you email sent': 'No',
    })
    expect(of(fund)['Received (GMT)']).toMatch(/^\d{4}-\d\d-\d\d \d\d:\d\d$/)
    expect(of(formula)).toMatchObject({ About: 'Policy, partnership or press', Message: `'=HYPERLINK("https://example.com","Win")` })
    // The order of the answers is the database's own.
    const answers = (person: Message) => of(person).Answers!.split('; ').sort()
    expect(answers(formula)).toEqual(['Organisation: @SUM(A1:A9)', 'Request: Partnership'])
    expect(of(academy)).toMatchObject({ About: 'Leadership Academy' })
    expect(answers(academy)).toEqual(['Current stage: -1+1 stage', 'Track: Economics and ventures'])
    expect(of(young)).toMatchObject({ About: 'Chapter' })
    for (const answer of ['School or campus: Achimota School', 'Level: High school', 'Under 18: yes', 'Parent or guardian: Esi Ampadu', 'Parent or guardian’s email: esi.ampadu@example.com', 'Parent or guardian agrees: yes']) {
      expect(answers(young)).toContain(answer)
    }
    for (const row of rows) for (const cell of Object.values(row)) expect(cell, 'a cell that a spreadsheet would run').not.toMatch(/^\s*[=+\-@](?!\d+$)/)
  })
})

/** Everything each pathway asks, typed by a visitor, and the words staff should then read. */
const choose = (form: Locator, words: string) => form.getByText(words, { exact: true }).click()
const PATHWAYS: { path: string; name: string; fill: (form: Locator) => Promise<void>; facts: [string, string][] }[] = [
  {
    path: 'chapter', name: 'Abena Kyei',
    fill: async (form) => {
      await choose(form, 'High school')
      await form.getByLabel('Your high school').fill('Wesley Girls’ High School')
      await form.getByLabel('I am under 18').check()
      await form.getByLabel('Parent or guardian’s full name').fill('Ekua Kyei')
      await form.getByLabel('Parent or guardian’s email').fill('ekua.kyei@example.com')
      await form.getByLabel(/^My parent or guardian knows/).check()
    },
    facts: [['Country', 'Côte d’Ivoire'], ['School or campus', 'Wesley Girls’ High School'], ['Level', 'High school'], ['Age', 'Under 18'], ['Name', 'Ekua Kyei'], ['Email', 'ekua.kyei@example.com'], ['Agreement', 'The applicant confirmed their guardian agrees'], ['SMS consent', 'No (under 18: not offered)']],
  },
  {
    path: 'academy', name: 'Yaw Sarkodie',
    fill: async (form) => {
      await choose(form, 'Technology and data')
      await form.getByLabel('Your current stage').selectOption({ index: 1 })
    },
    facts: [['Country', 'Côte d’Ivoire'], ['Track', 'Technology and data'], ['Current stage', '1. ']],
  },
  {
    path: 'fund', name: 'Efua Sutherland',
    fill: async (form) => {
      for (const interest of ['Cooperative Fund', 'Diaspora Capital Network', 'Venture Studio']) await choose(form, interest)
    },
    facts: [['Country', 'Côte d’Ivoire'], ['Interested in', 'Cooperative Fund, Diaspora Capital Network, Venture Studio']],
  },
  {
    path: 'policy', name: 'Kwesi Brew',
    fill: async (form) => {
      await choose(form, 'Model law')
      await form.getByLabel('Organisation').fill('Clerk’s Office & Partners <Ltd>')
    },
    facts: [['Country', 'Côte d’Ivoire'], ['Organisation', 'Clerk’s Office & Partners <Ltd>'], ['Request', 'Model law']],
  },
]

for (const { path, name, fill, facts } of PATHWAYS) {
  test(`everything typed in the ${path} form is there to read`, async ({ page, openAs }) => {
    const full_name = unique(name)
    const email = `${full_name.split(' ').pop()}@example.com`
    const message = `Akwaaba! Ɛte sɛn?\n\nA second paragraph with <b>signs</b> & "quotes".`
    await visit(page, `/join?path=${path}`)
    const form = page.getByRole('main').locator('form')
    await fill(form)
    await form.getByLabel('Full name', { exact: true }).fill(full_name)
    await form.getByLabel('Email', { exact: true }).fill(email)
    await form.getByLabel('Country').fill('Côte d’Ivoire')
    await form.getByLabel('Phone (optional)').fill('+225 07 07 07 07 07')
    await form.getByLabel('Your message').fill(message)
    await form.getByLabel(/^I agree that RAU-PAM may keep what I send/).check()
    await form.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(page.getByRole('heading', { name: /^Thank you, / })).toBeVisible()

    const admin = await openAs('admin')
    await admin.goto('/admin/messages?status=new')
    await rowOf(admin, full_name).click()
    const open = articleOf(admin, full_name)
    for (const [label, answer] of [...facts, ['Phone', '+2250707070707'], ['Thank-you note', 'Email not sent, SMS not sent']]) {
      const answers = open.locator('dt', { hasText: new RegExp(`^${label}$`) }).locator('xpath=following-sibling::dd[1]')
      await expect(answers.filter({ hasText: answer! }).first(), `${label}: ${answer}`).toBeVisible()
    }
    await expect(open.getByRole('link', { name: email, exact: true })).toHaveAttribute('href', `mailto:${email}`)
    expect(await open.getByText('Akwaaba!').innerText()).toBe(message)
  })
}
