// What Settings, Site wording and the menu promise to visitors: links only to pages that are public,
// links that follow a page to a new address, and pages named in the words of the CMS.
import assert from 'node:assert/strict'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, beforeEach, describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { assemble } from '../src/context.js'
import { createLocalAuth } from '../src/services/auth.js'
import { defaultSettings, readAdminSettings, type Messages } from '../src/services/settings.js'
import * as templates from '../src/services/templates.js'
import { MESSAGE_GROUPS, MESSAGES, WORDS } from '../src/shared/words.js'
import { describePage } from '../src/site.js'
import { createLocalStore, openLocalDatabase } from '../src/store/local.js'
import { seed } from '../src/store/seed.js'
import type { Store } from '../src/store/types.js'

let store: Store
let server: Server
let origin = ''
let token = ''
let id = ''

before(async () => {
  const db = await openLocalDatabase()
  store = createLocalStore(db)
  const auth = createLocalAuth(db, 'test secret')
  const user = await auth.createUser('admin@l.test', 'correct horse battery')
  await store.insert('profiles', { user_id: user.id, email: user.email, full_name: 'Admin', role: 'admin' })
  token = (await auth.local!.signIn(user.email, 'correct horse battery'))!
  await seed(store)
  const context = assemble({ store, auth, files: {} as never })
  context.comms.contentPublished = async () => {}
  server = createApp(context).listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
  id = (await call('GET', '/content/constitution')).body.id
})
after(() => server.close())

async function call(method: string, path: string, body?: unknown) {
  const response = await fetch(origin + path, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) : undefined }
}
const visitor = async () => (await call('GET', '/site-settings')).body
const saved = async () => (await call('GET', '/admin/settings')).body
const save = async (key: string, value: unknown) => {
  const answer = await call('PUT', '/site-settings', { key, value })
  assert.equal(answer.status, 200, JSON.stringify(answer.body))
}
const change = async (fields: object) => assert.equal((await call('PUT', `/content/${id}`, fields)).status, 200)

const items = [
  { label: 'About', href: '/about' },
  { label: 'Economy', href: '/work?tab=economy' },
  { label: 'Constitution', href: '/constitution' },
  { label: 'Preamble', href: '/constitution/#preamble' },
  { label: 'Elsewhere', href: 'https://example.com/constitution' },
  { label: 'Paper', href: '/images/paper.pdf' },
]
const labels = async () => (await visitor()).navigation.items.map(({ label }: { label: string }) => label)

describe('links to a page of the CMS', () => {
  beforeEach(async () => {
    await change({ slug: 'constitution', status: 'published' })
    await save('navigation', { ...defaultSettings.navigation, items, cta_label: 'Read it', cta_href: '/constitution' })
    await save('hero', { ...defaultSettings.hero, secondary_label: 'Rules', secondary_href: '/constitution?from=home' })
    await save('words', (await saved()).words)
  })

  it('are all shown while the page is public', async () => {
    const shown = await visitor()
    assert.deepEqual(await labels(), items.map(({ label }) => label))
    assert.equal(shown.navigation.cta_label, 'Read it')
    assert.equal(shown.hero.secondary_label, 'Rules')
    assert.equal(shown.words['footer.constitution_link'], WORDS['footer.constitution_link'].value)
  })

  it('are hidden from visitors when it is not, stay saved, and come back with it', async () => {
    const before = await saved()
    for (const status of ['draft', 'archived']) {
      await change({ status })
      const shown = await visitor()
      assert.deepEqual(await labels(), ['About', 'Economy', 'Elsewhere', 'Paper'], status)
      assert.equal(shown.navigation.cta_label, '')
      assert.equal(shown.hero.secondary_label, '')
      assert.equal(shown.hero.primary_label, before.hero.primary_label)
      assert.equal(shown.words['footer.constitution_link'], '')
      assert.equal(shown.words['about.constitution_link'], '')
      assert.equal(shown.words['footer.privacy_link'], before.words['footer.privacy_link'], 'another page is not affected')
      assert.deepEqual(await saved(), before)
    }
    await change({ status: 'published' })
    assert.deepEqual(await labels(), items.map(({ label }) => label))
  })

  it('follow it to a new address', async () => {
    await change({ slug: 'our-constitution' })
    const { navigation, hero, words } = await visitor()
    assert.deepEqual(
      navigation.items.map(({ href }: { href: string }) => href),
      ['/about', '/work?tab=economy', '/our-constitution', '/our-constitution#preamble', 'https://example.com/constitution', '/images/paper.pdf'],
    )
    assert.equal(navigation.cta_href, '/our-constitution')
    assert.equal(hero.secondary_href, '/our-constitution?from=home')
    assert.equal(words['footer.constitution_path'], '/our-constitution')
    assert.equal(words['footer.constitution_link'], WORDS['footer.constitution_link'].value)
    assert.equal(words['footer.privacy_path'], '/privacy')
  })

  it('may be chosen before the page exists, and must be an address', async () => {
    const { words } = await saved()
    await save('words', { ...words, 'footer.privacy_path': '/not-written-yet' })
    const shown = (await visitor()).words
    assert.equal(shown['footer.privacy_link'], '')
    assert.equal(shown['join.privacy_link'], '')
    for (const address of ['privacy', 'javascript:alert(1)', '//example.com', '/a b']) {
      const answer = await call('PUT', '/site-settings', { key: 'words', value: { ...words, 'footer.privacy_path': address } })
      assert.equal(answer.status, 400, address)
    }
    await save('words', words)
  })
})

describe('the names of the pages', () => {
  it('come from Site wording, until Search and sharing has its own', async () => {
    const { words, seo } = await saved()
    await save('words', { ...words, 'library.title': 'Bookshelf', 'library.description': 'All we read.', 'missing.title': 'Gone', 'unsubscribe.title': 'Leave' })
    const { name } = (await readAdminSettings(store)).brand
    const library = await describePage(store, '/library')
    assert.deepEqual([library.title, library.description], [`Bookshelf | ${name}`, 'All we read.'])
    assert.equal((await describePage(store, '/nope')).title, `Gone | ${name}`)
    assert.equal((await describePage(store, '/unsubscribe')).title, `Leave | ${name}`)

    await save('seo', { ...seo, pages: [{ path: '/library', title: 'Typed by hand', description: '' }] })
    const custom = await describePage(store, '/library')
    assert.deepEqual([custom.title, custom.description], ['Typed by hand', 'All we read.'])
    // With neither, every page falls back to the general description, the About page too.
    await save('words', { ...words, 'library.description': '', 'about.description': '' })
    for (const path of ['/library', '/about']) assert.equal((await describePage(store, path)).description, seo.description, path)
  })
})

it('every email to subscribers ends in the words of the CMS', async () => {
  const { announcement, staffMessage, subscriberWelcome } = templates
  const settings = await readAdminSettings(store)
  const voice = { ...settings, messages: { ...settings.messages, 'welcome.leave': 'You & we write.', 'welcome.leave_link': 'Stop' } }
  const item = (await store.list('content_items', { where: { slug: 'constitution' } })).rows[0]!
  for (const email of [subscriberWelcome(voice, 'https://x.test/u'), announcement(voice, item, 'https://x.test', 'https://x.test/u'), staffMessage(voice, 'Hi', 'Hello', 'https://x.test/u')]) {
    assert.match(email.html, /You &#38; we write\. <a href="https:\/\/x\.test\/u"[^>]*>Stop<\/a>/)
    assert.ok(email.text.endsWith('You & we write.\nStop: https://x.test/u'))
  }
  assert.doesNotMatch(staffMessage(voice, 'Hi', 'Hello').html, /Stop/)
})

it('every sentence of the automatic messages is in the message it belongs to', async () => {
  const settings = await readAdminSettings(store)
  const messages = Object.fromEntries(Object.keys(MESSAGES).map((key) => [key, `<${key}>`])) as Messages
  const voice = { ...settings, messages }
  const item = { ...(await store.list('content_items', { where: { slug: 'constitution' } })).rows[0]!, summary: '' }
  const unnamed = { full_name: '12', email: 'a@x.test', phone: '', category: 'chapter', message: 'Hi', details: {} } as never
  const url = 'https://x.test'
  const mail = ({ subject, text }: { subject: string; text: string }) => `${subject}\n${text}`
  // Without a first name, the word for that is used, so its place is asked for too.
  const named = { ...voice, messages: { ...messages, 'confirm.sms': '<confirm.sms>{name}' } }
  const written: Record<keyof typeof MESSAGE_GROUPS, string> = {
    confirm: mail(templates.submissionConfirmation(voice, unnamed)) + templates.submissionConfirmationSms(named, unnamed),
    welcome: mail(templates.subscriberWelcome(voice, url)),
    announce: mail(templates.announcement(voice, item, url, url)),
    alert: mail(templates.submissionAlert(voice, unnamed)) + templates.submissionAlertSms(voice, unnamed),
    published: mail(templates.publishAlert(voice, item, url)) + templates.publishAlertSms(voice, item, url),
    reset: mail(templates.passwordReset(voice, url)),
  }
  for (const key of Object.keys(MESSAGES)) assert.ok(written[key.split('.')[0] as keyof typeof written].includes(`<${key}>`), key)
})
