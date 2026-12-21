process.env.CLIENT_URL = 'https://site.test'
process.env.ADMIN_NOTIFY_EMAIL = ''
import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import type { Delivery, SendEmail } from '../src/services/email.js'
import { createLocalStore, openLocalDatabase } from '../src/store/local.js'
import type { ContentItem, Profile, Store } from '../src/store/types.js'

const PEOPLE = Array.from({ length: 12 }, (_, i) => `s${i}@v.test`)
const HOUR = 3_600_000

/** Email arrives here. Like Resend, a key that was seen before is answered without sending again. */
let inbox: string[]
let keys: Set<string>
/** What the provider does with the next message. 'lost' delivers it, but the answer never comes. */
let provider: (to: string) => 'works' | 'down' | 'lost' | 'refuses' | 'over quota' | 'hangs'
let store: Store
let item: ContentItem
let admin: Profile

const answers: Record<string, Delivery> = {
  works: { status: 'sent', response: {} },
  down: { status: 'failed', response: {}, uncertain: true },
  lost: { status: 'failed', response: {}, uncertain: true },
  refuses: { status: 'failed', response: {}, refused: true },
  'over quota': { status: 'failed', response: {} },
}
let attempts = 0
const email: SendEmail = async ({ to, idempotencyKey }) => {
  attempts++
  await wait(2)
  const mood = provider(to)
  if (mood === 'hangs') return new Promise(() => {})
  if ((mood === 'works' || mood === 'lost') && !keys.has(idempotencyKey)) {
    keys.add(idempotencyKey)
    inbox.push(to)
  }
  return answers[mood]!
}

/** A server that has just started. Everything it knows is in the database. */
async function server() {
  const { createComms } = await import('../src/services/comms.js')
  const { createContentService } = await import('../src/services/content.js')
  const comms = createComms(store, email, async () => new Map())
  return { comms, content: createContentService(store, comms) }
}

async function announcements(on: boolean) {
  const { readAdminSettings, writeSetting } = await import('../src/services/settings.js')
  const { notifications } = await readAdminSettings(store)
  await writeSetting(store, 'notifications', { ...notifications, email_subscribers_on_publish: on }, admin)
}

/** Publishes the way the CMS does, and waits until the sending stops or gets stuck. */
async function publish(fields: Partial<ContentItem> = {}) {
  const { content } = await server()
  const created = await content.create({ type: 'story', title: 'News', status: 'published', ...fields } as never, admin)
  // Settled once nothing has been tried for a while, however slow the computer is.
  for (let quiet = 0, seen = attempts; quiet < 4; quiet++) {
    await wait(100)
    if (attempts !== seen) [quiet, seen] = [-1, attempts]
  }
  item = (await store.list('content_items', { where: { id: created.id } })).rows[0]!
}

const everybodyOnce = () => assert.deepEqual([...inbox].sort(), [...PEOPLE].sort())
const { error } = console

beforeEach(async () => {
  console.error = () => {}
  const db = await openLocalDatabase()
  store = createLocalStore(db)
  const { rows } = await db.query<{ id: string }>(`insert into auth.users (email, encrypted_password) values ('a@x.test', 'x') returning id`)
  admin = await store.insert('profiles', { user_id: rows[0]!.id, email: 'a@x.test', role: 'admin' })
  for (const [i, address] of PEOPLE.entries()) {
    // Apart, because the list is worked through in this order.
    await store.insert('subscribers', { email: address, created_at: new Date(Date.now() - HOUR + i * 1000).toISOString() })
  }
  await wait(5)
  inbox = []
  keys = new Set()
  attempts = 0
  provider = () => 'works'
  await announcements(true)
})

describe('announcing an item to subscribers', () => {
  it('reaches everybody once after the provider was down', async () => {
    provider = () => 'down'
    await publish()
    assert.equal(attempts, 3, 'gives up on the list')
    assert.deepEqual(inbox, [])
    provider = () => 'works'
    const { content } = await server()
    await content.resumeAnnouncements()
    everybodyOnce()
    const after = attempts
    for (let i = 0; i < 3; i++) await content.resumeAnnouncements()
    assert.equal(attempts, after, 'a finished announcement is left alone')
    everybodyOnce()
  })

  it('goes on after a restart, on several servers at once, without a repeat', async () => {
    // The server stops while it waits for an answer about the sixth person.
    provider = (to) => (to === PEOPLE[5] ? 'hangs' : 'works')
    await publish()
    assert.deepEqual(inbox, PEOPLE.slice(0, 5))
    provider = () => 'works'
    const servers = await Promise.all([server(), server(), server()])
    await Promise.all(servers.map(({ content }) => content.resumeAnnouncements()))
    // Nobody can know whether the sixth message went out, so it is not risked.
    assert.deepEqual([...inbox].sort(), PEOPLE.filter((address) => address !== PEOPLE[5]).sort())
  })

  it('does not repeat a message whose answer was lost', async () => {
    provider = () => 'lost'
    await publish()
    assert.equal(inbox.length, 3)
    provider = () => 'works'
    await (await server()).content.resumeAnnouncements()
    everybodyOnce()
  })

  it('can overlap with the first run', async () => {
    const { comms, content } = await server()
    provider = () => 'down'
    await publish()
    provider = () => 'works'
    await Promise.all([comms.contentPublished(item), content.resumeAnnouncements(), comms.contentPublished(item)])
    everybodyOnce()
  })

  it('does not let refused addresses stop the rest, or try them again', async () => {
    const bad = PEOPLE.slice(0, 4)
    provider = (to) => (bad.includes(to) ? 'refuses' : to === PEOPLE[11] ? 'over quota' : 'works')
    await publish()
    assert.deepEqual(inbox, PEOPLE.slice(4, 11))
    const before = attempts
    provider = () => 'works'
    await (await server()).content.resumeAnnouncements()
    assert.equal(attempts, before + 1)
    assert.deepEqual(inbox, PEOPLE.slice(4))
  })

  it('never sends old news: when it was off, too long ago, unpublished, or to newcomers', async () => {
    const { content } = await server()
    await announcements(false)
    await publish()
    await announcements(true)
    await content.resumeAnnouncements()
    assert.deepEqual(inbox, [], 'published while announcements were off')

    provider = () => 'down'
    await publish({ title: 'Second' })
    provider = () => 'works'
    const { published_at } = item
    await announcements(false)
    await content.resumeAnnouncements()
    await announcements(true)
    await store.update('content_items', { id: item.id }, { published_at: new Date(Date.now() - 24 * HOUR).toISOString() })
    await content.resumeAnnouncements()
    await store.update('content_items', { id: item.id }, { published_at, status: 'draft' })
    await content.resumeAnnouncements()
    assert.deepEqual(inbox, [])

    await store.update('content_items', { id: item.id }, { status: 'published' })
    await store.insert('subscribers', { email: 'newcomer@v.test' })
    await store.update('subscribers', { email: PEOPLE[0] }, { status: 'unsubscribed' })
    await content.resumeAnnouncements()
    assert.deepEqual(inbox, PEOPLE.slice(1))
  })

  it('is picked up by the scheduler when the server starts', async () => {
    const { startScheduler } = await import('../src/services/scheduler.js')
    provider = () => 'down'
    await publish()
    provider = () => 'works'
    const stop = startScheduler((await server()).content)
    await wait(400)
    stop()
    everybodyOnce()
    console.error = error
  })
})
