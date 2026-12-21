// The mandate rework: new kinds and their details, pillars, the flagship, join pathways and their
// safeguards, settings read from older rows, fresh settings after a save, and the live-data update.
import assert from 'node:assert/strict'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { assemble, type Context } from '../src/context.js'
import { createLocalAuth } from '../src/services/auth.js'
import { readAdminSettings } from '../src/services/settings.js'
import { submissionAlert, submissionAlertSms, submissionConfirmation } from '../src/services/templates.js'
import { KIND_NAMES } from '../src/shared/kinds.js'
import { WORDS } from '../src/shared/words.js'
import { createLocalStore, openLocalDatabase } from '../src/store/local.js'
import { ARCHIVED_SLUGS, MANDATE_ITEMS } from '../src/store/mandate.js'
import { OLD_DEFAULTS } from '../src/store/old-defaults.js'
import { seed } from '../src/store/seed.js'
import type { Store, Submission } from '../src/store/types.js'
import { upgradeToMandate } from '../src/store/upgrade.js'

let store: Store
let context: Context
let server: Server
let origin = ''
let token = ''
const sent: string[] = []

before(async () => {
  const db = await openLocalDatabase()
  store = createLocalStore(db)
  const auth = createLocalAuth(db, 'test secret')
  const user = await auth.createUser('admin@m.test', 'correct horse battery')
  await store.insert('profiles', { user_id: user.id, email: user.email, full_name: 'Admin', role: 'admin' })
  token = (await auth.local!.signIn(user.email, 'correct horse battery'))!
  await seed(store)
  context = assemble(
    { store, auth, files: {} as never },
    async (message) => (sent.push(JSON.stringify(message)), { status: 'simulated', response: {} }),
    async (phones) => new Map(phones.map((phone) => [phone, { status: 'simulated' as const, response: {} }])),
  )
  context.comms.contentPublished = async () => {}
  server = createApp(context).listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  origin = `http://localhost:${(server.address() as AddressInfo).port}`
})
after(() => server.close())

async function call(method: string, path: string, body?: unknown, asAdmin = false) {
  const response = await fetch(`${origin}${path.startsWith('/') && !path.startsWith('/api') ? '/api' : ''}${path}`, {
    method,
    redirect: 'manual',
    headers: { ...(asAdmin && { authorization: `Bearer ${token}` }), ...(body !== undefined && { 'content-type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await response.text()
  return { status: response.status, headers: response.headers, body: text && response.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text }
}
const admin = (method: string, path: string, body?: unknown) => call(method, path, body, true)
const list = async (query: string) => (await call('GET', `/content?limit=200&${query}`)).body as { items: any[]; count: number }

/** Rule 7 of the brief: words from the strategy document never reach the public. */
const RULED_OUT = /pre-state power|distributed ruling class|shadow integrative force|\bcontrol\b|weapon|irreversible power/i

describe('the seeded mandate', () => {
  it('lists every kind, pillars in order, and reads older rows in the full shape', async () => {
    for (const type of KIND_NAMES) assert.equal((await call('GET', `/content?type=${type}`)).status, 200, type)
    const pillars = await list('type=pillar')
    assert.equal(pillars.count, 12)
    assert.deepEqual(pillars.items.map((p) => p.details.number), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    assert.equal(pillars.items[3].details.metric, 'Data stored on African soil, under African law')
    assert.equal((await list('type=engine')).count, 3)
    assert.equal((await list('type=economic_layer')).count, 5)
    assert.equal((await list('type=decade')).count, 3)
    assert.equal((await list('type=module')).count, 4)
    assert.equal((await list('type=ritual')).count, 8)
    assert.equal((await list('type=canon')).count, 6)
    assert.equal((await list('type=chapter')).count, 0)
    const page = await list('type=page')
    assert.deepEqual(page.items.map((p) => p.slug).sort(), ['about-this-site', 'constitution', 'privacy'])
    const constitution = (await call('GET', '/content/constitution')).body
    assert.match(constitution.body, /IN THE NAME OF THE ALMIGHTY GOD, We, the members/)
    assert.match(constitution.body, /- a laboratory for governance and institutional innovation,/)
    assert.match(constitution.body, /Full Constitution: to be published\./)
    const mural = await list('type=gallery&collection=mural')
    assert.equal(mural.count, 7)
    assert.ok(mural.items.every((item) => !/\bAfrican Union\b/.test(item.image_alt.replace('Real African Union', ''))))
    assert.deepEqual((await list('type=story&kind=note')).items.map((i) => i.slug).sort(), ['a-note-on-the-colours', 'reading-the-emblem', 'why-a-wall'])
    const programmes = await list('type=initiative')
    assert.equal(programmes.count, 9)
    assert.ok(programmes.items.every((p) => p.is_sample && p.pillar?.slug))
    assert.equal(programmes.items.find((p) => p.slug === 'campus-food-security-brigades').details.level, 'campus')
    for (const slug of ARCHIVED_SLUGS) assert.equal((await call('GET', `/content/${slug}`)).status, 404, slug)
    const walk = (await store.list('content_items', { where: { slug: 'walk-to-the-wall' } })).rows[0]!
    assert.equal(walk.status, 'archived')
    assert.equal(walk.scheduled_for, null)
  })

  it('keeps the words the brief rules out away from public content and settings', async () => {
    const everything = JSON.stringify([MANDATE_ITEMS, (await call('GET', '/site-settings')).body])
    assert.doesNotMatch(everything, RULED_OUT)
  })
})

describe('details and pillars', () => {
  it('checks details per kind and lays them over what is stored', async () => {
    const noNumber = await admin('POST', '/content', { type: 'pillar', title: 'Pillar thirteen' })
    assert.equal(noNumber.status, 400)
    assert.ok(noNumber.body.fields['details.number'])
    const badKind = await admin('POST', '/content', { type: 'story', title: 'Bad', details: { kind: 'rumour' } })
    assert.ok(badKind.body.fields['details.kind'])
    const badEmail = await admin('POST', '/content', { type: 'chapter', title: 'Accra', details: { contact_email: 'nope' } })
    assert.ok(badEmail.body.fields['details.contact_email'])

    const chapter = await admin('POST', '/content', {
      type: 'chapter', title: 'University of Ghana chapter', status: 'published',
      details: { level: 'campus', country: 'Ghana', contact_email: 'UG@Example.org', stray: 'dropped' },
    })
    assert.equal(chapter.status, 201)
    assert.deepEqual(chapter.body.details, { level: 'campus', country: 'Ghana', contact_email: 'ug@example.org' })
    const changed = await admin('PUT', `/api/content/${chapter.body.id}`, { details: { country: 'Togo' } })
    assert.deepEqual(changed.body.details, { level: 'campus', country: 'Togo', contact_email: 'ug@example.org' })
    assert.equal((await list('type=chapter')).count, 1)
    await admin('DELETE', `/api/content/${chapter.body.id}`)

    // A row from before the migration, or changed by hand, still reads in the full shape.
    const old = await store.insert('content_items', { slug: 'old-row', type: 'story', title: 'Old', status: 'published', details: { kind: 42 } })
    assert.deepEqual((await call('GET', '/content/old-row')).body.details, { kind: 'note', flagship: false })
    await store.remove('content_items', { id: old.id })
  })

  it('links programmes and publications to pillars only', async () => {
    const pillar = (await list('type=pillar')).items[6]
    const programme = (await list('type=initiative')).items[0]
    assert.equal((await admin('POST', '/content', { type: 'initiative', title: 'X', pillar_id: programme.id })).body.fields.pillar_id, 'Choose one of the pillars')
    assert.equal((await admin('POST', '/content', { type: 'engine', title: 'X', pillar_id: pillar.id })).status, 400)
    const linked = await admin('POST', '/content', { type: 'story', title: 'Blueprint', status: 'published', pillar_id: pillar.id, details: { kind: 'policy_blueprint' } })
    assert.deepEqual(linked.body.pillar, { id: pillar.id, slug: pillar.slug, title: pillar.title, number: 7 })
    assert.equal((await list(`type=story&pillar=${pillar.slug}`)).count, 1)
    assert.equal((await list(`type=story&pillar=${pillar.id}`)).count, 1)
    assert.equal((await list('type=story&kind=policy_blueprint')).count, 2)
    assert.deepEqual(await list('pillar=no-such-pillar'), { items: [], count: 0 })

    // A visitor is not told about a pillar that is not public.
    await admin('PUT', `/api/content/${pillar.id}`, { status: 'draft' })
    assert.equal((await call('GET', `/content/${linked.body.slug}`)).body.pillar, null)
    assert.equal((await list(`type=story&pillar=${pillar.slug}`)).count, 0)
    assert.equal((await admin('GET', `/api/content/${linked.body.slug}`)).body.pillar.number, 7)
    const changeType = await admin('PUT', `/api/content/${pillar.id}`, { type: 'engine' })
    assert.equal(changeType.status, 400)
    await admin('PUT', `/api/content/${pillar.id}`, { status: 'published' })
    await admin('DELETE', `/api/content/${linked.body.id}`)
  })

  it('keeps a summary that repeats the mission or the purpose in step with it', async () => {
    for (const [type, lead] of [['pillar', 'mission'], ['engine', 'purpose']] as const) {
      const { id, summary, details } = (await list(`type=${type}`)).items[1]
      assert.equal(summary, details[lead])
      const save = async (fields: object) => (await admin('PUT', `/api/content/${id}`, fields)).body.summary
      assert.equal(await save({ details: { [lead]: 'New words' } }), 'New words')
      assert.equal(await save({ details: { [lead]: 'x'.repeat(501) } }), '', 'too long for a summary, so the site shows the longer text itself')
      assert.equal(await save({ summary: 'Its own sentence' }), 'Its own sentence')
      assert.equal(await save({ details }), 'Its own sentence', 'a summary somebody wrote is left alone')
      assert.equal(await save({ summary }), summary)
    }
  })

  it('keeps one flagship publication', async () => {
    const report = (await call('GET', '/content/state-of-africa-report')).body
    assert.equal(report.details.flagship, true)
    const next = await admin('POST', '/content', { type: 'story', title: 'New flagship', status: 'published', details: { kind: 'annual_report', flagship: true } })
    assert.equal(next.body.details.flagship, true)
    const flagships = (await list('type=story')).items.filter((item) => item.details.flagship)
    assert.deepEqual(flagships.map((item) => item.slug), [next.body.slug])
    assert.equal((await call('GET', '/content/state-of-africa-report')).body.details.kind, 'annual_report')
    await admin('PUT', `/api/content/${report.id}`, { details: { flagship: true } })
    assert.equal((await call('GET', `/content/${next.body.slug}`)).body.details.flagship, false)
    await admin('DELETE', `/api/content/${next.body.id}`)
  })

  it('leaves the flagship in place until the next one is published', async () => {
    const isFlagship = async (slug: string) => (await call('GET', `/content/${slug}`)).body.details.flagship
    const draft = (await admin('POST', '/content', { type: 'story', title: 'Next flagship', details: { kind: 'annual_report', flagship: true } })).body
    assert.equal(draft.status, 'draft')
    assert.equal(await isFlagship('state-of-africa-report'), true)
    await admin('PUT', `/api/content/${draft.id}`, { status: 'published' })
    assert.equal(await isFlagship(draft.slug), true)
    assert.equal(await isFlagship('state-of-africa-report'), false)
    await admin('DELETE', `/api/content/${draft.id}`)
    const report = (await call('GET', '/content/state-of-africa-report')).body
    await admin('PUT', `/api/content/${report.id}`, { details: { flagship: true } })
  })
})

describe('join pathways', () => {
  const common = { full_name: 'Kofi Boateng', email: 'kofi@v.test', country: 'Ghana', message: 'I would like to take part.', consent: true }
  const forms = {
    chapter: { pathway: 'chapter', school: 'Achimota School', level: 'high_school' },
    academy: { pathway: 'academy', track: 'technology', stage: 'Second-year student' },
    fund: { pathway: 'fund', interests: ['cooperative_fund', 'venture_studio'] },
    policy: { pathway: 'policy', organisation: 'Ministry of Trade', request: 'model_law' },
  }
  const join = (body: object) => call('POST', '/submissions', body)

  it('takes each pathway and stores what it asked', async () => {
    for (const [pathway, fields] of Object.entries(forms)) {
      const reply = await join({ ...common, email: `${pathway}@v.test`, ...fields })
      assert.equal(reply.status, 201, JSON.stringify(reply.body))
      const [row] = (await store.list('submissions', { where: { email: `${pathway}@v.test` } })).rows
      assert.equal(row!.category, pathway)
      assert.equal(row!.details.pathway, pathway)
      assert.equal(row!.details.country, 'Ghana')
    }
    const filtered = (await admin('GET', '/api/submissions?category=fund')).body
    assert.equal(filtered.count, 1)
    assert.deepEqual(filtered.items[0].details, { pathway: 'fund', country: 'Ghana', interests: ['cooperative_fund', 'venture_studio'] })
    // A nested details object is read too.
    assert.equal((await join({ ...common, pathway: 'academy', details: forms.academy })).status, 201)
  })

  it('asks for what every pathway needs', async () => {
    const missing = await join({ pathway: 'policy', full_name: 'K', email: 'x' })
    assert.equal(missing.status, 400)
    for (const field of ['full_name', 'email', 'country', 'message', 'consent', 'organisation', 'request']) assert.ok(missing.body.fields[field], field)
    assert.equal((await join({ ...common, ...forms.academy, message: '   ' })).body.fields.message, 'Write a short message')
    assert.equal((await join({ ...common, ...forms.academy, consent: false })).status, 400)
    assert.equal((await join({ ...common, pathway: 'pledge' })).status, 400)
  })

  it('needs a parent or guardian for anybody under 18', async () => {
    const minor = { ...common, ...forms.chapter, email: 'young@v.test', under_18: true }
    const refused = await join(minor)
    assert.equal(refused.status, 400)
    assert.match(refused.body.error, /under 18.*parent or guardian/)
    assert.deepEqual(Object.keys(refused.body.fields).sort(), ['guardian_consent', 'guardian_email', 'guardian_name'])
    const noConsent = await join({ ...minor, guardian_name: 'Ama Boateng', guardian_email: 'ama@v.test', guardian_consent: false })
    assert.deepEqual(Object.keys(noConsent.body.fields), ['guardian_consent'])
    assert.equal((await store.count('submissions', { where: { email: 'young@v.test' } })), 0)

    const ok = await join({ ...minor, guardian_name: 'Ama Boateng', guardian_email: 'ama@v.test', guardian_consent: true, newsletter: true })
    assert.equal(ok.status, 201)
    assert.equal(await store.count('subscribers', { where: { email: 'young@v.test' } }), 0, 'never added to the newsletter')
    // The form at the foot of the site gives its usual answer, and does not add them either.
    const footer = await call('POST', '/newsletter', { email: 'young@v.test', consent: true, website: '' })
    assert.deepEqual([footer.status, footer.body], [200, { ok: true }])
    assert.equal(await store.count('subscribers', { where: { email: 'young@v.test' } }), 0, 'not from the footer either')
    // An adult who asks for news gets it.
    assert.equal((await join({ ...common, ...forms.academy, email: 'adult@v.test', newsletter: true })).status, 201)
    assert.equal(await store.count('subscribers', { where: { email: 'adult@v.test', status: 'subscribed' } }), 1)

    // An email to many people leaves the young person out; a reply to them alone still goes.
    const many = await admin('POST', '/api/comms/send-email', { recipients: ['young@v.test', 'adult@v.test'], subject: 'News', message: 'Hello both', idempotency_key: crypto.randomUUID() })
    assert.equal(many.status, 200, JSON.stringify(many.body))
    assert.equal(many.body.skipped, 1)
    const one = await admin('POST', '/api/comms/send-email', { recipients: ['young@v.test'], subject: 'Reply', message: 'Hello', idempotency_key: crypto.randomUUID() })
    assert.equal(one.body.skipped, 0)
  })

  it('takes no money details on the Cooperative Fund form', async () => {
    for (const extra of [{ amount: 500 }, { payment: 'card' }, { iban: 'GH00' }]) {
      const reply = await join({ ...common, ...forms.fund, ...extra })
      assert.equal(reply.status, 400)
      assert.match(reply.body.fields.form, /does not take amounts, payment or bank details/)
    }
    assert.equal((await join({ ...common, ...forms.fund, interests: [] })).status, 400)
  })

  it('names the pathway in messages, and an older category as it is', async () => {
    const voice = await readAdminSettings(store)
    const row = { full_name: 'Kofi Boateng', email: 'k@v.test', phone: '', message: 'Hi', category: 'chapter', details: { pathway: 'chapter', school: 'Achimota' } } as unknown as Submission
    const label = voice.join.pathways.chapter.label
    assert.match(submissionConfirmation(voice, row).text, new RegExp(label))
    assert.equal(submissionAlert(voice, row).subject, `New message: ${label}`)
    assert.match(submissionAlert(voice, row).text, /School or campus: Achimota/)
    assert.match(submissionAlertSms(voice, row), new RegExp(label))
    const older = { ...row, category: 'Volunteer', details: {} }
    assert.equal(submissionAlert(voice, older).subject, 'New message: Volunteer')
    assert.doesNotMatch(submissionConfirmation(voice, row).text, /“chapter”/)
  })

  it('weaves every pathway into the cloth, and older messages too', async () => {
    await store.insert('submissions', { full_name: 'Old', email: 'o@v.test', category: 'Volunteer' })
    const { threads } = (await call('GET', '/cloth')).body
    assert.ok(threads.every((thread: { category: number }) => thread.category >= 0 && thread.category < 4))
  })
})

describe('settings', () => {
  it('reads sections saved before the mandate in the new shapes', async () => {
    await store.insert('site_settings', { key: 'sections', value: { ...OLD_DEFAULTS.sections, story: false, order: ['join', 'emblem', 'story'] } })
    await store.insert('site_settings', { key: 'story', value: { ...OLD_DEFAULTS.story, heading: 'Kept heading', leadership: [{ name: 'Ama', role: 'Chair', bio: '', image_url: '' }] } })
    await store.insert('site_settings', { key: 'join', value: OLD_DEFAULTS.join! })
    await store.insert('site_settings', { key: 'brand', value: OLD_DEFAULTS.brand! })
    const settings = (await call('GET', '/site-settings')).body
    assert.deepEqual(settings.sections.order, ['join', 'counts', 'engines', 'pillars', 'rhythm', 'publications', 'symbol'])
    assert.equal(settings.sections.emblem, undefined)
    assert.equal(settings.sections.symbol, true)
    assert.equal(settings.story.heading, 'Kept heading')
    assert.equal(settings.story.body, undefined)
    assert.equal(settings.story.roles.length, 4)
    assert.deepEqual(settings.story.leadership, [{ name: 'Ama', role: 'Chair', team: '', bio: '', image_url: '' }])
    assert.equal(settings.join.categories, undefined)
    assert.equal(settings.join.pathways.fund.label, 'Register interest in the Cooperative Fund')
    assert.equal(settings.brand.motto, 'Discipline as our method. Production as our foundation. Integrity as our ethic. Unity as our horizon.')
    // The CMS can save what it was given back.
    for (const key of ['sections', 'story', 'join', 'brand', 'rhythm', 'symbol']) {
      const loaded = (await admin('GET', '/api/admin/settings')).body[key]
      assert.equal((await admin('PUT', '/api/site-settings', { key, value: loaded, previous: loaded })).status, 200, key)
    }
    for (const key of ['sections', 'story', 'join', 'brand']) await store.remove('site_settings', { key })
  })

  it('checks the new sections', async () => {
    const { rhythm, story } = (await admin('GET', '/api/admin/settings')).body
    assert.equal((await admin('PUT', '/api/site-settings', { key: 'rhythm', value: { ...rhythm, current: 5 } })).status, 400)
    assert.equal((await admin('PUT', '/api/site-settings', { key: 'rhythm', value: { ...rhythm, quarters: rhythm.quarters.slice(1) } })).status, 400)
    const moved = await admin('PUT', '/api/site-settings', { key: 'rhythm', value: { ...rhythm, current: 3 } })
    assert.equal(moved.body.rhythm.current, 3)
    const team = await admin('PUT', '/api/site-settings', { key: 'story', value: { ...story, leadership: [{ name: 'To be confirmed', role: 'Lead', team: 'Policy Lab', bio: '', image_url: '' }] } })
    assert.equal(team.body.story.leadership[0].team, 'Policy Lab')
    await store.remove('site_settings', { key: 'rhythm' })
    await store.remove('site_settings', { key: 'story' })
  })

  it('shows a save on the very next read, and lets nothing keep an old copy', async () => {
    const first = await call('GET', '/site-settings')
    assert.equal(first.headers.get('cache-control'), 'no-store')
    const story = (await admin('GET', '/api/admin/settings')).body.story
    await admin('PUT', '/api/site-settings', { key: 'story', value: { ...story, heading: 'CMSTEST heading' } })
    const next = await call('GET', '/site-settings')
    assert.equal(next.headers.get('cache-control'), 'no-store')
    assert.equal(next.body.story.heading, 'CMSTEST heading')
    assert.equal((await call('GET', '/content?type=pillar')).headers.get('cache-control'), 'no-store')
    await store.remove('site_settings', { key: 'story' })
    assert.notEqual((await call('GET', '/site-settings')).body.story.heading, 'CMSTEST heading')
  })

  it('keeps the wording catalogue free of the words the brief rules out', () => {
    assert.doesNotMatch(JSON.stringify(WORDS), RULED_OUT)
  })
})

describe('old addresses', () => {
  it('lead to the pages that replaced them', async () => {
    const expected: Record<string, string> = {
      '/story': '/about',
      '/initiatives': '/programmes',
      '/initiatives/leadership-academy?x=1': '/programmes/leadership-academy?x=1',
      '/updates/state-of-africa-report': '/publications/state-of-africa-report',
      '/gallery': '/library?tab=mural',
      '/gallery?tab=film': '/library?tab=film',
      '/gallery/one-grip': '/library/one-grip',
    }
    for (const [from, to] of Object.entries(expected)) {
      const reply = await fetch(`${origin}${from}`, { redirect: 'manual' })
      assert.equal(reply.status, 301, from)
      assert.equal(reply.headers.get('location'), to, from)
    }
  })
})

describe('bringing an older database up to date', () => {
  it('archives, converts, adds and resets only what is still as it was, and only once', async () => {
    const db = await openLocalDatabase()
    const old = createLocalStore(db)
    await seed(old)
    // Wind it back to how the live project looks before the rework.
    await old.update('content_items', { slug: 'two-chairs' }, { status: 'published' })
    await old.update('content_items', { slug: 'walk-to-the-wall' }, { status: 'scheduled', scheduled_for: new Date(Date.now() + 86_400_000).toISOString() })
    await old.update('content_items', { slug: 'one-grip' }, { details: {} })
    await old.update('content_items', { slug: 'why-a-wall' }, { details: {} })
    await old.remove('content_items', { slug: 'leadership-academy' })
    await old.update('content_items', { slug: 'venture-studio' }, { title: 'Edited by the owner' })
    await old.remove('content_items', { slug: 'food-land-systems' })
    await old.insert('site_settings', { key: 'hero', value: OLD_DEFAULTS.hero! })
    await old.insert('site_settings', { key: 'brand', value: { ...OLD_DEFAULTS.brand!, logo_url: '/uploads/logo.png' } })

    const dry = await upgradeToMandate(old, { dryRun: true })
    assert.deepEqual(dry.archived.sort(), ['two-chairs', 'walk-to-the-wall'])
    assert.equal((await old.list('content_items', { where: { slug: 'two-chairs' } })).rows[0]!.status, 'published', 'a dry run changes nothing')

    const done = await upgradeToMandate(old)
    assert.deepEqual(done.archived.sort(), ['two-chairs', 'walk-to-the-wall'])
    assert.deepEqual(done.mural, ['one-grip'])
    assert.deepEqual(done.notes, ['why-a-wall'])
    assert.deepEqual(done.added.sort(), ['food-land-systems', 'leadership-academy'])
    assert.deepEqual(done.settingsReset, ['hero'])
    assert.deepEqual(done.settingsKept, [{ key: 'brand', changed: ['logo_url'], reset: [] }])
    const row = async (slug: string) => (await old.list('content_items', { where: { slug } })).rows[0]!
    assert.equal((await row('walk-to-the-wall')).scheduled_for, null)
    assert.equal((await row('venture-studio')).title, 'Edited by the owner')
    const [pillar, campus] = [await row('food-land-systems'), await row('campus-food-security-brigades')]
    assert.equal(pillar.details.number, 3)
    assert.equal((await row('leadership-academy')).pillar_id, (await row('political-leadership-statecraft')).id)
    assert.ok(campus.pillar_id === null, 'the old link went when the pillar was deleted, and is not redone over an existing item')

    const again = await upgradeToMandate(old, { fields: true })
    assert.deepEqual([again.archived, again.notes, again.mural, again.added, again.settingsReset], [[], [], [], [], []])
    assert.deepEqual(again.settingsKept[0]!.changed, ['logo_url'])
    const brand = (await old.list('site_settings', { where: { key: 'brand' } })).rows[0]!.value
    assert.deepEqual(brand, { logo_url: '/uploads/logo.png' }, 'with --fields, only the edited field is kept')
    await db.close()
  })
})
