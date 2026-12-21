process.env.CLIENT_URL = 'https://site.test'
process.env.RATE_LIMIT = 'off'
process.env.RESEND_API_KEY = 're_fake'
process.env.RESEND_FROM_EMAIL = 'RAU-PAM <a@site.test>'
process.env.ARKESEL_API_KEY = 'ark_fake'
process.env.ADMIN_NOTIFY_EMAIL = ''
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, beforeEach, test } from 'node:test'
import { calls, setReply, settle, start } from './support/harness.js'
const timeout = AbortSignal.timeout.bind(AbortSignal)
AbortSignal.timeout = (ms) => timeout(ms / 50) // 15 s becomes 300 ms
let h: Awaited<ReturnType<typeof start>>
before(async () => {
  h = await start()
})
after(() => h.stop())
beforeEach(() => {
  calls.length = 0
})
const hang = (_c: any, signal?: AbortSignal | null) =>
  new Promise<Response>((_, no) => signal!.addEventListener('abort', () => no(signal!.reason)))
const down = () => {
  throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } })
}
const email = (recipients: string[], key: string, message = 'Hello <b>\n\nTwo') =>
  h
    .api('POST', '/comms/send-email', { recipients, subject: 'Hi\nBcc: x', message, idempotency_key: key }, 'admin')
    .then((r) => r.body)
const sms = (recipients: string[], key: string) =>
  h.api('POST', '/comms/send-sms', { recipients, message: 'Hello', idempotency_key: key }, 'admin').then((r) => r.body)
const T = (sent = 0, failed = 0, skipped = 0) => ({ sent, failed, simulated: 0, skipped })
const okSms = (c: any) =>
  Response.json({ status: 'success', data: c.body.recipients.map((r: string) => ({ recipient: r, id: `id-${r}` })) })

test('email: success, pacing, double click, second server, repeat', async () => {
  setReply(() => Response.json({ id: 'mail-1' }))
  const key = randomUUID()
  const [a, b] = await Promise.all([
    email(['1@v.test', '2@v.test', '3@v.test'], key),
    email(['1@v.test', '2@v.test', '3@v.test'], key),
  ])
  assert.equal(a.sent + b.sent, 3)
  assert.equal(a.skipped + b.skipped, 3)
  assert.equal(calls.length, 3)
  const gaps = calls.slice(1).map((c, i) => c.at - calls[i]!.at)
  assert.ok(
    gaps.every((g) => g >= 500),
    String(gaps),
  )
  assert.deepEqual(await email(['1@v.test', '2@v.test', '4@v.test'], key), T(1, 0, 2))
  const c = calls[0]!
  assert.equal(c.url, 'https://api.resend.com/emails')
  assert.equal(c.body.subject, 'Hi Bcc: x')
  assert.match(c.body.html, /Hello &#60;b&#62;/)
  assert.doesNotMatch(c.body.html, /gradient/)
  assert.equal(c.headers.get('idempotency-key')!.length, 64)
  assert.equal(c.headers.get('authorization'), 'Bearer re_fake')
  assert.equal(c.body.idempotencyKey, undefined)
  const { createComms } = await import('../src/services/comms.js')
  let n = 0
  const fake = async () => {
    n++
    await settle(20)
    return { status: 'sent' as const, response: {} }
  }
  const servers = [1, 2, 3].map(() => createComms(h.store, fake, async () => new Map()))
  const k2 = randomUUID()
  const actor = (await h.store.list('profiles', { limit: 1 })).rows[0]!
  await Promise.all(servers.map((s) => s.emailMany({ recipients: ['5@v.test'], subject: 's', message: 'm', key: k2, actor })))
  assert.equal(n, 1)
})
test('email: a busy server does not bunch them up', async () => {
  const { createEmailSender } = await import('../src/services/email.js')
  const send = createEmailSender()
  setReply(() => Response.json({ id: 'm' }))
  const all = Promise.all(['a', 'b', 'c'].map((to) => send({ to, subject: 's', text: 't', html: 't', idempotencyKey: randomUUID() })))
  // Nothing can run while the second one falls due, so it leaves about 200 ms late.
  await settle(500)
  const until = Date.now() + 250
  while (Date.now() < until);
  await all
  const gaps = calls.slice(1).map((c, i) => c.at - calls[i]!.at)
  assert.ok(gaps[0]! >= 700 && gaps[1]! >= 500, String(gaps))
})
test('email: failure then retry touches only the failed one', async () => {
  const key = randomUUID()
  setReply((c) =>
    c.body.to === 'bad@v.test'
      ? Response.json({ name: 'validation_error', message: 'Invalid `to`', statusCode: 422 }, { status: 422 })
      : Response.json({ id: 'm' }),
  )
  assert.deepEqual(await email(['ok@v.test', 'bad@v.test'], key), T(1, 1))
  const [log] = (await h.store.list('communication_logs', { where: { recipient: 'bad@v.test' } })).rows
  assert.equal(log!.status, 'failed')
  assert.equal(log!.provider_response.error, 'Invalid `to`')
  setReply(() => Response.json({ id: 'm2' }))
  calls.length = 0
  const r = await Promise.all([email(['ok@v.test', 'bad@v.test'], key), email(['ok@v.test', 'bad@v.test'], key)])
  assert.equal(r[0].sent + r[1].sent, 1)
  assert.deepEqual(
    calls.map((c) => c.body.to),
    ['bad@v.test'],
  )
  assert.equal(await h.store.count('communication_logs', { where: { recipient: 'bad@v.test' } }), 1)
})
test('email: rate limited once, then sent', async () => {
  let n = 0
  setReply(() =>
    n++
      ? Response.json({ id: 'm' })
      : Response.json({ name: 'rate_limit_exceeded', message: 'slow', statusCode: 429 }, { status: 429 }),
  )
  assert.deepEqual(await email(['r@v.test'], randomUUID()), T(1))
  assert.equal(calls.length, 2)
})
test('email: timeouts stop the list; retry reuses the provider key; old unclear ones stay put', async () => {
  setReply(hang)
  const key = randomUUID()
  const list = ['a', 'b', 'c', 'd', 'e'].map((x) => `${x}@t.test`)
  assert.deepEqual(await email(list, key), T(0, 5))
  assert.equal(calls.length, 3)
  const first = calls[0]!.headers.get('idempotency-key')
  const [log] = (await h.store.list('communication_logs', { where: { recipient: 'a@t.test' } })).rows
  assert.equal(log!.provider_response.uncertain, true)
  await h.db.query("update communication_logs set created_at = now() - interval '2 days' where recipient = 'b@t.test'")
  setReply(() => Response.json({ id: 'm' }))
  calls.length = 0
  assert.deepEqual(await email(list, key), T(4, 0, 1))
  assert.equal(calls[0]!.headers.get('idempotency-key'), first)
})
test('subscriber emails carry an unsubscribe link', async () => {
  setReply(() => Response.json({ id: 'm' }))
  const s = await h.store.insert('subscribers', { email: 'sub@v.test' })
  await email(['sub@v.test'], randomUUID())
  const url = `https://site.test/unsubscribe?token=${s.unsubscribe_token}`
  assert.ok(calls[0]!.body.html.includes(url))
  assert.ok(calls[0]!.body.text.includes(url))
  assert.equal(calls[0]!.body.headers['List-Unsubscribe'], `<${url}>`)
})
test('sms: success, invalid number, repeat, refusal and retry', async () => {
  setReply((c) =>
    Response.json({
      status: 'success',
      data: [{ recipient: '233241110001', id: 'u1' }, { 'invalid numbers': ['233241110002'] }],
    }),
  )
  const key = randomUUID()
  assert.deepEqual(await sms(['0241110001', '0241110002'], key), T(1, 1))
  const c = calls[0]!
  assert.equal(c.url, 'https://sms.arkesel.com/api/v2/sms/send')
  assert.equal(c.headers.get('api-key'), 'ark_fake')
  assert.deepEqual(c.body, { sender: 'RAU-PAM', message: 'Hello', recipients: ['233241110001', '233241110002'] })
  setReply(okSms)
  assert.deepEqual(await sms(['0241110001', '0241110002'], key), T(1, 0, 1))
  assert.deepEqual(calls[1]!.body.recipients, ['233241110002'])
  const k2 = randomUUID()
  setReply(() =>
    Response.json({ status: 'error', message: 'Insufficient balance or invalid coverage!' }, { status: 402 }),
  )
  assert.deepEqual(await sms(['0241110003'], k2), T(0, 1))
  assert.match(
    JSON.stringify(
      (await h.api('GET', '/comms/logs?status=failed&channel=sms', undefined, 'admin')).body.items[0].provider_response,
    ),
    /Insufficient balance/,
  )
  setReply(okSms)
  const r = await Promise.all([sms(['0241110003'], k2), sms(['0241110003'], k2)])
  assert.equal(r[0].sent + r[1].sent, 1)
})
test('sms: timeout, broken answer and unreachable', async () => {
  const key = randomUUID()
  setReply(hang)
  assert.deepEqual(await sms(['0241110004'], key), T(0, 1))
  setReply(okSms)
  calls.length = 0
  assert.deepEqual(await sms(['0241110004'], key), T(0, 0, 1))
  assert.equal(calls.length, 0) // may have gone out, so never twice
  const k2 = randomUUID()
  setReply(() => new Response('<html>', { status: 502 }))
  assert.deepEqual(await sms(['0241110004'], k2), T(0, 1))
  setReply(okSms)
  assert.deepEqual(await sms(['0241110004'], k2), T(0, 0, 1))
  const k3 = randomUUID()
  setReply(down)
  assert.deepEqual(await sms(['0241110004'], k3), T(0, 1))
  setReply(okSms)
  assert.deepEqual(await sms(['0241110004'], k3), T(1))
})
test('automatic: flags, abuse', async () => {
  setReply((c) => (c.url.includes('arkesel') ? okSms(c) : Response.json({ id: 'm' })))
  const r = await h.api('POST', '/submissions', {
    full_name: 'http://buy.now cheap',
    email: 'v@v.test',
    phone: '0247778888',
    pathway: 'policy',
    country: 'Ghana',
    organisation: 'Spam Inc',
    request: 'partnership',
    consent: true,
    message: 'BUY NOW http://spam',
    sms_consent: true,
  })
  assert.equal(r.status, 201)
  await settle(1500)
  const [s] = (await h.api('GET', '/submissions', undefined, 'admin')).body.items
  assert.equal(s.email_sent, true)
  assert.equal(s.sms_sent, true)
  assert.doesNotMatch(JSON.stringify(calls), /spam|buy\.now/)
})
