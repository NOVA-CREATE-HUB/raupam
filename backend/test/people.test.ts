process.env.CLIENT_URL = 'https://site.test,https://other.test'
process.env.RATE_LIMIT = 'off'
process.env.RESEND_API_KEY = ''
process.env.ARKESEL_API_KEY = ''
process.env.ADMIN_NOTIFY_EMAIL = 'Boss@x.test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { calls, settle, start } from './support/harness.js'
let h: Awaited<ReturnType<typeof start>>
const printed: string[] = []
const log = console.log
before(async () => {
  console.log = (...a: any[]) => {
    printed.push(a.join(' '))
  }
  h = await start()
})
after(() => {
  console.log = log
  h.stop()
  assert.equal(calls.length, 0)
})
const form = (x = {}) => ({
  full_name: 'Ama Mensah',
  email: 'ama@v.test',
  phone: '024 123 4567',
  pathway: 'academy',
  country: 'Ghana',
  track: 'statecraft',
  stage: 'Final-year student',
  consent: true,
  message: 'SECRET words here',
  sms_consent: true,
  website: '',
  ...x,
})

test('roles', async () => {
  const id = randomUUID()
  const matrix: [string, string, unknown, number, number, number, number][] = [
    // method path body: anon editor admin super
    ['GET', '/submissions', undefined, 401, 403, 200, 200],
    ['GET', '/submissions/export.csv', undefined, 401, 403, 200, 200],
    ['PATCH', `/submissions/${id}`, { status: 'new' }, 401, 403, 404, 404],
    ['DELETE', `/submissions/${id}`, undefined, 401, 403, 404, 404],
    ['GET', '/subscribers', undefined, 401, 403, 200, 200],
    ['GET', '/subscribers/export.csv', undefined, 401, 403, 200, 200],
    ['PATCH', `/subscribers/${id}`, { status: 'subscribed' }, 401, 403, 404, 404],
    ['DELETE', `/subscribers/${id}`, undefined, 401, 403, 404, 404],
    ['POST', '/comms/send-email', {}, 401, 403, 400, 400],
    ['POST', '/comms/send-sms', {}, 401, 403, 400, 400],
    ['GET', '/comms/logs', undefined, 401, 403, 200, 200],
    ['GET', '/stats?days=7', undefined, 401, 200, 200, 200],
    ['GET', '/activity', undefined, 401, 200, 200, 200],
    ['GET', '/admin/settings', undefined, 401, 403, 200, 200],
    ['PUT', '/site-settings', { key: 'nope' }, 401, 403, 400, 400],
    ['GET', '/team', undefined, 401, 403, 200, 200],
    ['POST', '/team', {}, 401, 403, 403, 400],
    ['PATCH', `/team/${id}`, { role: 'admin' }, 401, 403, 403, 404],
    ['DELETE', `/team/${id}`, undefined, 401, 403, 403, 404],
    ['GET', '/auth/me', undefined, 401, 200, 200, 200],
  ]
  for (const [m, p, b, ...want] of matrix) {
    const got = []
    for (const who of [undefined, 'editor', 'admin', 'super_admin']) got.push((await h.api(m, p, b, who)).status)
    assert.deepEqual(got, want, `${m} ${p}`)
  }
})

test('submissions', async () => {
  assert.equal((await h.api('POST', '/submissions', form({ email: 'nope' }))).body.fields.email.length > 0, true)
  assert.equal((await h.api('POST', '/submissions', form({ pathway: 'x' }))).status, 400)
  assert.deepEqual((await h.api('POST', '/submissions', form({ website: 'bot' }))).body, { thread: null })
  const ok = await h.api('POST', '/submissions', form())
  assert.equal(ok.status, 201)
  assert.equal(ok.body.thread.category, 1)
  await h.api(
    'POST',
    '/submissions',
    form({
      full_name: '=HYPERLINK("http://evil")',
      email: 'b@v.test',
      phone: '',
      message: '-2+3 "quoted", line',
      sms_consent: true,
      pathway: 'policy',
      track: undefined,
      stage: undefined,
      organisation: 'Ministry',
      request: 'partnership',
    }),
  )
  await settle(400)
  const { body } = await h.api('GET', '/submissions', undefined, 'admin')
  assert.equal(body.count, 2)
  assert.equal(body.items[0].sms_consent, false)
  assert.equal((await h.api('GET', '/submissions?q=mensah', undefined, 'admin')).body.count, 1)
  assert.equal((await h.api('GET', '/submissions?q=%25', undefined, 'admin')).body.count, 0)
  assert.equal((await h.api('GET', '/submissions?category=policy', undefined, 'admin')).body.count, 1)
  // A phone number is found as it was typed, and as it is kept.
  for (const q of ['024 123 4567', '0241234567', '+233241234567'])
    assert.equal((await h.api('GET', `/submissions?q=${encodeURIComponent(q)}`, undefined, 'admin')).body.count, 1, q)
  const id = body.items[1].id
  assert.equal((await h.api('PATCH', `/submissions/${id}`, { status: 'archived' }, 'admin')).body.status, 'archived')
  assert.equal((await h.api('GET', '/submissions', undefined, 'admin')).body.count, 1)
  assert.equal((await h.api('GET', '/submissions?status=archived', undefined, 'admin')).body.count, 1)
  const csv = (await h.api('GET', '/submissions/export.csv', undefined, 'admin')).body
  const [headings, first] = csv.split('\r\n')
  assert.equal(
    headings,
    '"Received (GMT)","Name","Email","Phone","About","Country","Answers","Message","Status","Agreed to texts","Thank-you email sent","Thank-you text sent"',
  )
  assert.match(first, /^"\d{4}-\d\d-\d\d \d\d:\d\d","Ama Mensah",.*"Archived","Yes","No","No"$/)
  assert.match(csv, /"Unread"/)
  assert.match(csv, /"\+233241234567","Leadership Academy","Ghana"/)
  assert.match(csv, /"'=HYPERLINK\(""http/)
  assert.match(csv, /"'-2\+3 ""quoted"", line"/)
  assert.match(csv, /"\+233241234567"/)
  const cloth = (await h.api('GET', '/cloth')).body
  assert.equal(cloth.total, 2)
  assert.deepEqual(
    cloth.threads.map((t: any) => t.category),
    [1, 3],
  )
  const act = JSON.stringify((await h.api('GET', '/activity', undefined, 'editor')).body)
  assert.doesNotMatch(act, /SECRET|Mensah|v\.test/)
  const logs = (await h.api('GET', '/comms/logs?limit=200', undefined, 'admin')).body.items
  assert.deepEqual(
    logs.map((l: any) => `${l.event} ${l.channel} ${l.recipient} ${l.status}`).sort(),
    [
      'submission.alert email boss@x.test simulated',
      'submission.alert email boss@x.test simulated',
      'submission.confirmation email ama@v.test simulated',
      'submission.confirmation email b@v.test simulated',
      'submission.confirmation sms +233241234567 simulated',
    ].sort(),
  )
  assert.equal('idempotency_key' in logs[0], false)
  assert.doesNotMatch(JSON.stringify(logs), /SECRET/)
  // cooldown, consent and foreign number
  await h.api('POST', '/submissions', form())
  await h.api('POST', '/submissions', form({ phone: '+447700900123' }))
  await h.api('POST', '/submissions', form({ phone: '0201111111', sms_consent: false }))
  await settle(400)
  assert.equal((await h.api('GET', '/comms/logs?channel=sms', undefined, 'admin')).body.count, 1)
})

test('one thank-you per person every ten minutes, however the form is used', async () => {
  const thanks = (recipient: string) => h.store.count('communication_logs', { where: { recipient, event: 'submission.confirmation' } })
  const submit = (n: number) => h.api('POST', '/submissions', form({ email: 'victim@v.test', phone: '0245550000', message: `Message ${n}` }))
  // A pause after each count, as over a network, so that all five find nothing recent.
  const { count } = h.store
  h.store.count = async (...query) => {
    const total = await count(...query)
    await settle(20)
    return total
  }
  await Promise.all([1, 2, 3, 4, 5].map(submit))
  await settle(600)
  h.store.count = count
  for (const n of [6, 7]) await submit(n)
  await settle(400)
  assert.equal(await thanks('victim@v.test'), 1)
  assert.equal(await thanks('+233245550000'), 1)
  // Every message is still kept, and the team still hears about each one.
  assert.equal(await h.store.count('submissions', { where: { email: 'victim@v.test' } }), 7)
  await h.db.query(`update communication_logs set created_at = now() - interval '11 minutes', idempotency_key = 'old' || id where recipient in ('victim@v.test', '+233245550000')`)
  await submit(8)
  await settle(400)
  assert.equal(await thanks('victim@v.test'), 2)
  assert.equal(await thanks('+233245550000'), 2)
  await h.db.query(`delete from submissions where email = 'victim@v.test'`)
})

test('subscribers', async () => {
  assert.equal((await h.api('POST', '/newsletter', { email: 's@v.test', website: '' })).status, 400)
  const answers = []
  for (let i = 0; i < 3; i++)
    answers.push(await h.api('POST', '/newsletter', { email: 'S@v.test', consent: true, website: '' }))
  assert.deepEqual(
    answers.map((a) => [a.status, a.body]),
    Array(3).fill([200, { ok: true }]),
  )
  await settle()
  assert.equal(await h.store.count('communication_logs', { where: { event: 'subscriber.welcome' } }), 1)
  const list = await h.api('GET', '/subscribers?q=S@V', undefined, 'admin')
  assert.equal(list.body.count, 1)
  assert.doesNotMatch(JSON.stringify(list.body), /token/)
  const [headings, first] = (await h.api('GET', '/subscribers/export.csv', undefined, 'admin')).body.split('\r\n')
  assert.equal(headings, '"Email","Name","Phone","Country","Wrote about","Status","First signed up (GMT)","Last agreed to emails (GMT)","Unsubscribed (GMT)"')
  assert.match(first, /^"s@v\.test","","","","","Subscribed","[\d :-]{16}","[\d :-]{16}",""$/)
  // Signed up in the footer: staff hear of it once, with the address alone.
  assert.equal(list.body.items[0].about, null)
  assert.equal(await h.store.count('communication_logs', { where: { event: 'subscriber.alert' } }), 1)
  const token = (await h.store.list('subscribers', { where: { email: 's@v.test' } })).rows[0]!.unsubscribe_token
  assert.ok(printed.some((p) => p.includes(`https://site.test/unsubscribe?token=${token}`)))
  assert.equal((await h.api('POST', '/newsletter/unsubscribe', { token: randomUUID() })).status, 404)
  assert.equal((await h.api('POST', '/newsletter/unsubscribe', { token: 'x' })).status, 400)
  assert.deepEqual((await h.api('POST', '/newsletter/unsubscribe', { token })).body, { ok: true })
  const at = (await h.store.list('subscribers', {})).rows[0]!.unsubscribed_at
  assert.ok(at)
  assert.deepEqual((await h.api('POST', '/newsletter/unsubscribe', { token })).body, { ok: true })
  assert.equal((await h.store.list('subscribers', {})).rows[0]!.unsubscribed_at, at)
  // broadcasts skip them
  const key = randomUUID(),
    send = (recipients: string[], k = key) =>
      h.api('POST', '/comms/send-email', { recipients, subject: 'Hi', message: 'M', idempotency_key: k }, 'admin')
  assert.deepEqual((await send(['s@v.test', 'z@v.test'])).body, { sent: 0, failed: 0, simulated: 1, skipped: 1 })
  assert.deepEqual((await send(['s@v.test'], randomUUID())).body, { sent: 0, failed: 0, simulated: 0, skipped: 1 })
  await h.api('POST', '/submissions', form({ email: 's@v.test' }))
  assert.equal((await send(['s@v.test'], randomUUID())).body.simulated, 1)
  // An announcement that comes down to one person is no reply: somebody who left is skipped.
  const announce = { recipients: ['s@v.test'], subject: 'Hi', message: 'M', idempotency_key: randomUUID(), broadcast: true }
  assert.equal((await h.api('POST', '/comms/send-email', announce, 'admin')).body.skipped, 1)
  assert.match((await send(['bad', 'z@v.test'])).body.fields.recipients, /bad/)
  // Coming back works, but typing in the address of somebody who left sends at most one email a day.
  const welcomes = () => h.store.count('communication_logs', { where: { event: 'subscriber.welcome' } })
  const comeBack = async () => {
    await h.store.update('subscribers', { email: 's@v.test' }, { status: 'unsubscribed' })
    await h.api('POST', '/newsletter', { email: 's@v.test', consent: true, website: '' })
    await settle()
  }
  await comeBack()
  await comeBack()
  assert.equal(await welcomes(), 1)
  const { now } = Date
  Date.now = () => now() + 24 * 3_600_000
  await comeBack().finally(() => (Date.now = now))
  assert.equal(await welcomes(), 2)
  await h.store.update('subscribers', { email: 's@v.test' }, { unsubscribed_at: null })
  const row = (await h.api('GET', '/subscribers?status=subscribed', undefined, 'admin')).body.items[0]
  assert.equal(row.unsubscribed_at, null)
  const p = await h.api('PATCH', `/subscribers/${row.id}`, { status: 'unsubscribed' }, 'admin')
  assert.ok(p.body.unsubscribed_at)
  assert.equal(p.body.unsubscribe_token, undefined)
  assert.equal((await h.api('DELETE', `/subscribers/${row.id}`, undefined, 'admin')).status, 204)
})

test('sms consent', async () => {
  await h.api('POST', '/submissions', form({ phone: '0209999999', sms_consent: false }))
  const send = (recipients: string[]) =>
    h.api('POST', '/comms/send-sms', { recipients, message: 'Hi', idempotency_key: randomUUID() }, 'admin')
  assert.deepEqual((await send(['0209999999', '0208888888', '0241234567', '+233 24 123 4567'])).body, {
    sent: 0,
    failed: 0,
    simulated: 2,
    skipped: 1,
  })
  assert.equal((await send(['0209999999'])).body.skipped, 1)
  assert.equal((await send(['12'])).status, 400)
  assert.equal(
    (
      await h.api(
        'POST',
        '/comms/send-sms',
        { recipients: ['0208888888'], message: 'x'.repeat(481), idempotency_key: randomUUID() },
        'admin',
      )
    ).status,
    400,
  )
  assert.equal(
    (await h.api('POST', '/comms/send-sms', { recipients: ['0208888888'], message: 'x' }, 'admin')).status,
    400,
  )
})

test('settings', async () => {
  const pub = (await h.api('GET', '/site-settings')).body
  assert.equal(pub.notifications, undefined)
  assert.equal(pub.brand.favicon_url, '')
  const all = (await h.api('GET', '/admin/settings', undefined, 'super_admin')).body
  assert.deepEqual(all.notifications.admin_emails, ['boss@x.test'])
  const put = (key: string, value: unknown) => h.api('PUT', '/site-settings', { key, value }, 'super_admin')
  assert.ok(
    (await put('notifications', { ...all.notifications, admin_phones: ['+447700900123'] })).body.fields[
      'admin_phones.0'
    ],
  )
  const saved = (
    await put('notifications', {
      ...all.notifications,
      admin_phones: ['0244000111'],
      alert_publish_email: true,
      alert_publish_sms: true,
      email_subscribers_on_publish: true,
    })
  ).body
  assert.deepEqual(saved.notifications.admin_phones, ['+233244000111'])
  await put('brand', { ...pub.brand, favicon_url: '/uploads/f.png' })
  assert.equal((await put('brand', { ...pub.brand, favicon_url: 'javascript:alert(1)' })).status, 400)
  const after = (await h.api('GET', '/site-settings')).body
  assert.equal(after.notifications, undefined)
  assert.equal(after.brand.favicon_url, '/uploads/f.png')
  const { rows } = await h.store.list('site_settings', { order: [{ column: 'key', ascending: true }] })
  assert.deepEqual(
    rows.map((r: any) => [r.key, r.is_public, r.updated_by]),
    [
      ['brand', true, h.ids.super_admin],
      ['notifications', false, h.ids.super_admin],
    ],
  )
  // What the public database role can read
  await h.db.exec('set role anon')
  const seen = await h.db.query('select key from public.site_settings')
  await h.db.exec('reset role')
  assert.deepEqual(seen.rows, [{ key: 'brand' }])
})

test('publishing', async () => {
  for (const e of ['p1@v.test', 'p2@v.test']) await h.store.insert('subscribers', { email: e })
  await h.store.insert('subscribers', { email: 'gone@v.test', status: 'unsubscribed' })
  const item = await h.store.insert('content_items', {
    slug: 'new-story',
    type: 'story',
    title: '<b>New</b> & "bold"',
    summary: 'S <script>',
    image_url: '/images/a.webp',
    image_alt: 'A',
    status: 'published',
    published_at: new Date().toISOString(),
  })
  await Promise.all([h.context.comms.contentPublished(item), h.context.comms.contentPublished(item)])
  await h.context.comms.contentPublished(item)
  const of = async (event: string) =>
    (await h.store.list('communication_logs', { where: { event } })).rows.map((r: any) => r.recipient).sort()
  assert.deepEqual(await of('content.published'), ['+233244000111', 'boss@x.test'])
  assert.deepEqual(await of('content.announcement'), ['p1@v.test', 'p2@v.test'])
  const pic = await h.store.insert('content_items', { slug: 'pic', type: 'gallery', title: 'Pic', status: 'published' })
  await h.context.comms.contentPublished(pic)
  assert.equal((await of('content.announcement')).length, 2)
  // switches off
  const all = (await h.api('GET', '/admin/settings', undefined, 'super_admin')).body.notifications
  const off = Object.fromEntries(Object.entries(all).map(([k, v]) => [k, typeof v === 'boolean' ? false : v]))
  await h.api('PUT', '/site-settings', { key: 'notifications', value: off }, 'super_admin')
  const n = await h.store.count('communication_logs')
  await h.api('POST', '/submissions', form({ phone: '0551112222' }))
  await h.api('POST', '/newsletter', { email: 'q@v.test', consent: true })
  await h.context.comms.contentPublished({ ...item, id: randomUUID() })
  await settle()
  assert.equal(await h.store.count('communication_logs'), n)
  await h.api('PUT', '/site-settings', { key: 'notifications', value: all }, 'super_admin')
})

test('stats', async () => {
  await h.db.query(
    "insert into submissions (full_name,email,category,created_at) values ('Old','o@v.test','Volunteer', date_trunc('day', now() at time zone 'utc') at time zone 'utc' - interval '6 days'), ('Older','o@v.test','Volunteer', date_trunc('day', now() at time zone 'utc') at time zone 'utc' - interval '6 days 1 second')",
  )
  const s = (await h.api('GET', '/stats?days=7', undefined, 'editor')).body
  assert.equal(s.period.daily.length, 7)
  assert.equal(s.period.daily[0].submissions, 1)
  assert.equal(s.period.daily[6].date, new Date().toISOString().slice(0, 10))
  assert.equal(s.period.daily[1].submissions, 0)
  assert.equal(
    s.period.submissions,
    s.period.daily.reduce((n: number, d: any) => n + d.submissions, 0),
  )
  assert.equal(
    s.period.new_subscribers,
    s.period.daily.reduce((n: number, d: any) => n + d.subscribers, 0),
  )
  assert.equal(s.content.published, 2)
  assert.equal(s.content.total, 2)
  assert.equal(s.period.published, 1)
  assert.equal((await h.api('GET', '/stats?days=90', undefined, 'editor')).body.period.daily.length, 90)
  assert.equal((await h.api('GET', '/stats?days=12', undefined, 'editor')).status, 400)
})

test('session', async () => {
  assert.equal((await h.api('POST', '/auth/login', { email: 'editor@x.test', password: 'no' })).status, 401)
  const login = (await h.api('POST', '/auth/login', { email: 'Editor@x.test', password: 'password-123' })).body.token
  assert.ok(login)
  assert.equal(
    (await h.api('PATCH', '/auth/me', { full_name: ' Efua ', role: 'super_admin' }, login)).body.full_name,
    'Efua',
  )
  assert.equal((await h.api('GET', '/auth/me', undefined, login)).body.role, 'editor')
  assert.deepEqual((await h.api('POST', '/auth/forgot', { email: 'who@x.test' })).body, { ok: true })
  assert.deepEqual((await h.api('POST', '/auth/forgot', { email: 'editor@x.test' })).body, { ok: true })
  await settle()
  const mails = printed.filter((p) => p.includes('/admin/reset?token='))
  assert.equal(mails.length, 1)
  const token = decodeURIComponent(mails[0]!.match(/https:\/\/site\.test\/admin\/reset\?token=(\S+)/)![1]!)
  assert.doesNotMatch(
    JSON.stringify((await h.api('GET', '/comms/logs?limit=200', undefined, 'admin')).body),
    new RegExp(token.slice(0, 40)),
  )
  assert.equal((await h.api('GET', '/auth/me', undefined, token)).status, 401) // reset token is no session
  assert.equal((await h.api('POST', '/auth/reset', { token: login, password: 'brand-new-pass' })).status, 400) // nor the reverse
  assert.equal(
    (await h.api('POST', '/auth/reset', { token, password: 'short' })).body.fields.password,
    'Use at least 10 characters',
  )
  const both = await Promise.all([1, 2].map(() => h.api('POST', '/auth/reset', { token, password: 'brand-new-pass' })))
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 400])
  assert.equal((await h.api('POST', '/auth/reset', { token, password: 'brand-new-pass' })).status, 400)
  assert.equal((await h.api('GET', '/auth/me', undefined, login)).status, 401)
  h.tokens.editor = (
    await h.api('POST', '/auth/login', { email: 'editor@x.test', password: 'brand-new-pass' })
  ).body.token
  for (const bad of [
    'a.b',
    'é',
    '.',
    `${token}x`,
    Buffer.from('{"sub":"x","exp":9e15}').toString('base64url') + '.' + 'A'.repeat(43),
  ])
    assert.equal((await h.api('POST', '/auth/reset', { token: bad, password: 'brand-new-pass' })).status, 400)
  const now = Date.now
  const t = (await h.auth.local!.createReset('editor@x.test'))!
  Date.now = () => now() + 61 * 60_000
  assert.equal(await h.auth.local!.resetPassword(t, 'another-pass-1'), false)
  Date.now = now
})

test('team', async () => {
  const add = (role: string, email = `${role}2@x.test`) =>
    h.api('POST', '/team', { email, full_name: `${role} two`, password: 'password-123', role }, 'super_admin')
  for (const r of ['editor', 'admin', 'super_admin']) assert.equal((await add(r)).status, 201)
  assert.equal((await add('admin')).status, 409)
  assert.equal((await add('owner', 'o@x.test')).status, 400)
  const me = h.ids.super_admin
  assert.equal((await h.api('PATCH', `/team/${me}`, { role: 'editor' }, 'super_admin')).status, 403)
  assert.equal((await h.api('DELETE', `/team/${me}`, undefined, 'super_admin')).status, 403)
  h.tokens.other = (
    await h.api('POST', '/auth/login', { email: 'super_admin2@x.test', password: 'password-123' })
  ).body.token
  const other = (await h.api('GET', '/auth/me', undefined, 'other')).body.user_id
  const r = await Promise.all([
    h.api('PATCH', `/team/${me}`, { role: 'admin' }, 'other'),
    h.api('DELETE', `/team/${other}`, undefined, 'super_admin'),
  ])
  const left = await h.store.count('profiles', { where: { role: 'super_admin' } })
  assert.ok(left >= 1, JSON.stringify(r.map((x) => x.status)))
  printed.push(`race: ${r.map((x) => x.status)} left ${left}`)
})

test('site wording, colours and switches', async () => {
  const put = (key: string, value: unknown, who = 'admin') => h.api('PUT', '/site-settings', { key, value }, who as never)
  assert.equal((await h.api('GET', '/site-settings')).body.messages, undefined)
  // The CMS starts from what is saved. Visitors get no label for a link whose page is not public.
  const pub = (await h.api('GET', '/admin/settings', undefined, 'admin')).body

  // Only what differs from the original is stored, and unknown names are dropped. Visitors do not get the
  // words of a link whose page is not public, so what is saved starts from the settings of the CMS.
  const { words } = (await h.api('GET', '/admin/settings', undefined, 'admin')).body
  const saved = await put('words', { ...words, 'join.button': 'Send it', nonsense: 'x' })
  assert.equal(saved.status, 200)
  const row = (await h.store.list('site_settings')).rows.find((r: any) => r.key === 'words')!
  assert.deepEqual(row.value, { 'join.button': 'Send it' })
  const after = (await h.api('GET', '/site-settings')).body
  assert.equal(after.words['join.button'], 'Send it')
  assert.equal(after.words['join.again'], pub.words['join.again'])

  const bad = await put('words', { 'join.button': ' ', 'join.thanks': 'Hello {nam}' })
  assert.equal(bad.status, 400)
  assert.deepEqual(Object.keys(bad.body.fields).sort(), ['join.button', 'join.thanks'])

  assert.equal((await put('theme', { ...pub.theme, accent: 'red;}' })).status, 400)
  assert.equal((await put('theme', { ...pub.theme, accent: '#123456' })).body.theme.accent, '#123456')
  assert.deepEqual((await put('sections', { ...pub.sections, order: ['join', 'story'] })).body.sections.order.slice(0, 3), ['join', 'counts', 'engines'])
  assert.equal((await put('features', { ...pub.features, gravity: false }, 'editor')).status, 403)
  assert.equal((await put('hero', { ...pub.hero, image_url: 'https://' })).status, 400)

  const messages = await put('messages', { 'confirm.sms': 'Hi {name}', 'confirm.subject': 'We have it' })
  assert.equal(messages.body.messages['confirm.subject'], 'We have it')
  assert.equal((await h.api('GET', '/site-settings')).body.messages, undefined)
})

test('settings: two people with the same section open', async () => {
  const load = async () => (await h.api('GET', '/admin/settings', undefined, 'admin')).body
  const put = (key: string, value: unknown, previous?: unknown) =>
    h.api('PUT', '/site-settings', { key, value, ...(previous !== undefined && { previous }) }, 'admin')
  // 'contact' has never been saved, so this also covers a section that still shows its defaults.
  for (const key of ['contact', 'notice', 'words']) {
    const loaded = (await load())[key]
    const field = { contact: 'address', notice: 'text', words: 'join.button' }[key]!
    const reordered = Object.fromEntries(Object.entries(loaded).reverse())
    assert.equal((await put(key, { ...loaded, [field]: 'First' }, reordered)).status, 200, key)
    const late = await put(key, { ...loaded, [field]: 'Second' }, loaded)
    assert.equal(late.status, 409)
    assert.match(late.body.error, /Someone else changed this section/)
    assert.equal((await load())[key][field], 'First')
    assert.equal((await put(key, { ...loaded, [field]: 'Third' }, (await load())[key])).status, 200)
    assert.equal((await put(key, { ...loaded, [field]: 'Fourth' })).body[key][field], 'Fourth')
  }
  assert.equal((await put('contact', (await load()).contact, null)).status, 409)
  // At the same moment, on a section with a row and on one without.
  for (const key of ['contact', 'social']) {
    const loaded = (await load())[key]
    const change = (n: number) => (key === 'contact' ? { ...loaded, phone: `${n}` } : { links: [{ label: `${n}`, url: 'https://a.test' }] })
    const answers = await Promise.all([1, 2, 3].map((n) => put(key, change(n), loaded)))
    assert.deepEqual(answers.map((a) => a.status).sort(), [200, 409, 409], key)
  }
  const { items } = (await h.api('GET', '/activity?limit=1', undefined, 'editor')).body
  assert.equal(items[0].summary, 'Site settings: Social links')
})

test('emails follow the colours of the site', async () => {
  const { readAdminSettings } = await import('../src/services/settings.js')
  const { passwordReset, subscriberWelcome } = await import('../src/services/templates.js')
  const voice = await readAdminSettings(h.store)
  const { html } = subscriberWelcome({ ...voice, theme: { ...voice.theme, ground: '#ddeeff', accent: '#ffee00' } }, 'https://x.test/u')
  assert.match(html, /background:#ddeeff/)
  const button = passwordReset({ ...voice, theme: { ...voice.theme, accent: '#ffee00' } }, 'https://x.test/r').html
  assert.match(button, /background:#ffee00;color:#14100e/)
})

test('a subscriber who wrote through the join form reaches staff with what they told us', async () => {
  const email = 'kofi@v.test'
  assert.equal((await h.api('POST', '/submissions', form({ email, full_name: 'Kofi Boateng', newsletter: true }))).status, 201)
  await settle(400)
  const [person] = (await h.api('GET', `/subscribers?q=${email}`, undefined, 'admin')).body.items
  const [message] = (await h.store.list('submissions', { where: { email } })).rows
  assert.deepEqual(person.about, { full_name: 'Kofi Boateng', phone: '+233241234567', country: 'Ghana', pathway: 'Leadership Academy', message_id: message!.id })
  const csv = (await h.api('GET', '/subscribers/export.csv', undefined, 'admin')).body
  assert.match(csv, /"kofi@v\.test","Kofi Boateng","\+233241234567","Ghana","Leadership Academy","Subscribed"/)
  const [alert] = (await h.store.list('communication_logs', { where: { event: 'subscriber.alert', recipient: 'boss@x.test' }, order: [{ column: 'created_at', ascending: false }], limit: 1 })).rows
  assert.ok(alert, 'staff were told')
  assert.ok(printed.some((line) => line.includes('New subscriber: kofi@v.test') && line.includes('Kofi Boateng')), 'the alert names them')

  // Switched off, nobody is told.
  const { body: admin } = await h.api('GET', '/admin/settings', undefined, 'admin')
  const off = await h.api('PUT', '/site-settings', { key: 'notifications', value: { ...admin.notifications, alert_subscriber_email: false } }, 'admin')
  assert.equal(off.status, 200, JSON.stringify(off.body))
  const before = await h.store.count('communication_logs', { where: { event: 'subscriber.alert' } })
  await h.api('POST', '/newsletter', { email: 'quiet@v.test', consent: true, website: '' })
  await settle(300)
  assert.equal(await h.store.count('communication_logs', { where: { event: 'subscriber.alert' } }), before)
  await h.api('PUT', '/site-settings', { key: 'notifications', value: admin.notifications }, 'admin')
})
