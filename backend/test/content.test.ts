import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import sharp from 'sharp'
import { createApp } from '../src/app.js'
import { assemble, type Context } from '../src/context.js'
import { createLocalAuth } from '../src/services/auth.js'
import { createLocalFiles } from '../src/services/files.js'
import { createLocalStore, openLocalDatabase } from '../src/store/local.js'
import { seed } from '../src/store/seed.js'
import type { ContentItem, Role } from '../src/store/types.js'

type Who = Role | 'outsider' | 'visitor'
type Reply = { status: number; body: any }

const PASSWORD = 'correct horse battery'
const tokens: Partial<Record<Who, string>> = {}
const people: Partial<Record<Who, string>> = {}
const announced: string[] = []
const uploads = mkdtempSync(join(tmpdir(), 'raupam-test-'))

let context: Context
let server: Server
let origin = ''

before(async () => {
  const db = await openLocalDatabase()
  const store = createLocalStore(db)
  const auth = createLocalAuth(db, 'test secret')
  for (const who of ['super_admin', 'admin', 'editor', 'outsider'] as const) {
    const user = await auth.createUser(`${who}@example.test`, PASSWORD)
    people[who] = user.id
    if (who !== 'outsider') {
      await store.insert('profiles', { user_id: user.id, email: user.email, full_name: `Test ${who}`, role: who })
    }
    tokens[who] = (await auth.local!.signIn(user.email, PASSWORD))!
  }
  await seed(store)
  const unsent = { status: 'simulated' as const, response: {} }
  context = assemble(
    { store, auth, files: createLocalFiles(uploads), uploadsDir: uploads },
    async () => unsent,
    async (phones) => new Map(phones.map((phone) => [phone, unsent])),
  )
  context.comms.contentPublished = async (item: ContentItem) => void announced.push(item.id)
  server = createApp(context).listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  origin = `http://localhost:${(server.address() as AddressInfo).port}`
})

after(() => {
  server.close()
  rmSync(uploads, { recursive: true })
})

async function call(who: Who, method: string, path: string, body?: unknown): Promise<Reply> {
  const isForm = body instanceof FormData
  const response = await fetch(`${origin}/api${path}`, {
    method,
    headers: {
      ...(tokens[who] && { authorization: `Bearer ${tokens[who]}` }),
      ...(body !== undefined && !isForm && { 'content-type': 'application/json' }),
    },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  })
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) : null }
}

const add = async (who: Who, fields: object) => {
  const reply = await call(who, 'POST', '/content', { type: 'story', title: 'Test item', ...fields })
  assert.equal(reply.status, 201, JSON.stringify(reply.body))
  return reply.body
}
const later = () => new Date(Date.now() + 3_600_000).toISOString()

describe('sign-in checks', () => {
  it('separates "not signed in" from "no access"', async () => {
    assert.equal((await call('visitor', 'GET', '/admin/content')).status, 401)
    const reply = await call('outsider', 'GET', '/admin/content')
    assert.deepEqual(reply, { status: 403, body: { error: 'This account has not been given access to the CMS yet.' } })
  })
  it('treats a bad token as not signed in, everywhere', async () => {
    for (const token of ['x', 'a.b', '..', 'null']) {
      const headers = { authorization: `Bearer ${token}` }
      assert.equal((await fetch(`${origin}/api/admin/content`, { headers })).status, 401, token)
      assert.equal((await fetch(`${origin}/api/content/reading-the-emblem`, { headers })).status, 200, token)
    }
  })
  it('lets an account without access read as a visitor', async () => {
    assert.equal((await call('outsider', 'GET', '/content/reading-the-emblem')).status, 200)
    assert.equal((await call('outsider', 'GET', '/content/one-song-each')).status, 404)
  })
})

describe('public content', () => {
  it('shows published items only, with terms and without staff fields', async () => {
    const { body } = await call('visitor', 'GET', '/content?limit=200')
    assert.ok(body.items.length > 10)
    assert.equal(body.count, body.items.length)
    for (const item of body.items) {
      assert.equal(item.status, 'published')
      assert.ok(!('created_by' in item) && !('updated_by' in item))
      assert.ok(Array.isArray(item.categories) && Array.isArray(item.tags) && typeof item.author_name === 'string')
    }
    assert.equal(body.items[0].is_featured, true)
  })
  it('hides unpublished items from visitors but not from staff', async () => {
    for (const slug of ['one-song-each', 'walk-to-the-wall', 'the-left-hand-washes-the-right']) {
      assert.equal((await call('visitor', 'GET', `/content/${slug}`)).status, 404)
      assert.equal((await call('editor', 'GET', `/content/${slug}`)).status, 200)
    }
  })
  it('filters by category and tag, pages correctly and handles unknown ones', async () => {
    const all = (await call('visitor', 'GET', '/content?category=detail')).body
    assert.equal(all.count, 3)
    const second = (await call('visitor', 'GET', '/content?category=detail&limit=1&offset=1')).body
    assert.equal(second.count, 3)
    assert.equal(second.items[0].id, all.items[1].id)
    assert.equal((await call('visitor', 'GET', '/content?category=detail&tag=hands')).body.count, 1)
    assert.deepEqual((await call('visitor', 'GET', '/content?tag=nothing')).body, { items: [], count: 0 })
    assert.deepEqual((await call('visitor', 'GET', '/content?category=detail&offset=50')).body, { items: [], count: 3 })
  })
  it('searches literally, whatever is typed', async () => {
    const count = async (q: string) => (await call('visitor', 'GET', `/content?q=${encodeURIComponent(q)}`)).body.count
    assert.equal(await count('STATE OF AFRICA'), 1)
    for (const q of ['%', '_', '\\', "'; drop table content_items; --", 'a,b)or(status.eq.draft', '"', '*%_']) {
      assert.equal(await count(q), 0, q)
    }
    assert.ok((await call('visitor', 'GET', '/content')).body.count > 10)
    assert.equal((await call('visitor', 'GET', '/content?q=%00')).status, 400)
  })
})

describe('workflow', () => {
  it('keeps editors to drafts and approval', async () => {
    for (const status of ['published', 'archived']) {
      assert.equal((await call('editor', 'POST', '/content', { type: 'story', title: 'No', status })).status, 403)
    }
    assert.equal((await call('editor', 'POST', '/content', { type: 'story', title: 'No', status: 'scheduled', scheduled_for: later() })).status, 403)
    const item = await add('editor', { title: 'From an editor' })
    assert.equal(item.status, 'draft')
    assert.equal(item.author_name, 'Test editor')
    assert.equal((await call('editor', 'PUT', `/content/${item.id}`, { status: 'published' })).status, 403)
    assert.equal((await call('editor', 'PUT', `/content/${item.id}`, { status: 'pending' })).body.status, 'pending')
    assert.equal((await call('editor', 'PUT', `/content/${item.id}`, { author_id: people.admin })).status, 403)
    assert.equal((await call('editor', 'DELETE', `/content/${item.id}`)).status, 403)
    assert.equal((await call('editor', 'POST', '/admin/content/bulk', { ids: [item.id], action: 'publish' })).status, 403)

    assert.equal((await call('admin', 'PUT', `/content/${item.id}`, { status: 'published' })).body.status, 'published')
    for (const patch of [{ title: 'Changed' }, { status: 'draft' }]) {
      assert.equal((await call('editor', 'PUT', `/content/${item.id}`, patch)).status, 403)
    }
    assert.equal((await call('visitor', 'POST', '/content', { type: 'story', title: 'No' })).status, 401)
  })

  it('announces an item once, however often it is republished', async () => {
    const item = await add('admin', { title: 'Announce me', status: 'published' })
    const { published_at } = item
    assert.ok(published_at)
    await call('admin', 'PUT', `/content/${item.id}`, { status: 'draft' })
    const again = await call('admin', 'PUT', `/content/${item.id}`, { status: 'published' })
    assert.equal(again.body.published_at, published_at)
    assert.equal(announced.filter((id) => id === item.id).length, 1)

    const raced = await add('admin', { title: 'Raced' })
    await Promise.all(Array.from({ length: 6 }, () => call('admin', 'PUT', `/content/${raced.id}`, { status: 'published' })))
    assert.equal(announced.filter((id) => id === raced.id).length, 1)
  })

  it('will not publish an image that nobody described', async () => {
    const item = await add('admin', { title: 'No words', image_url: '/images/derived/detail-hands.webp' })
    const reply = await call('admin', 'PUT', `/content/${item.id}`, { status: 'published' })
    assert.equal(reply.status, 400)
    assert.ok(reply.body.fields.image_alt)
    const bulk = await call('admin', 'POST', '/admin/content/bulk', { ids: [item.id], action: 'publish' })
    assert.equal(bulk.status, 400)
    assert.match(bulk.body.error, /No words/)
  })

  it('refuses to overwrite someone else’s save', async () => {
    const item = await add('admin', { title: 'Shared' })
    const first = await call('admin', 'PUT', `/content/${item.id}`, { title: 'Mine', expected_updated_at: item.updated_at })
    assert.equal(first.status, 200)
    assert.notEqual(first.body.updated_at, item.updated_at)
    const second = await call('editor', 'PUT', `/content/${item.id}`, { title: 'Theirs', expected_updated_at: item.updated_at })
    assert.equal(second.status, 409)
    assert.equal((await call('admin', 'GET', `/admin/content/${item.id}`)).body.title, 'Mine')
  })

  it('schedules for the future only, and publishes once when due', async () => {
    const base = { type: 'story', title: 'Later', status: 'scheduled' }
    assert.ok((await call('admin', 'POST', '/content', base)).body.fields.scheduled_for)
    assert.ok((await call('admin', 'POST', '/content', { ...base, scheduled_for: '2020-01-01T00:00:00Z' })).body.fields.scheduled_for)
    const item = await add('admin', { ...base, scheduled_for: later() })
    assert.equal(await context.content.publishDue(), 0)

    await context.store.update('content_items', { id: item.id }, { scheduled_for: new Date(Date.now() - 1000).toISOString() })
    const results = await Promise.all([context.content.publishDue(), context.content.publishDue(), context.content.publishDue()])
    assert.equal(results.reduce((a, b) => a + b), 1)
    assert.equal(announced.filter((id) => id === item.id).length, 1)
    const published = (await call('visitor', 'GET', `/content/${item.slug}`)).body
    assert.equal(published.status, 'published')
    assert.equal(published.scheduled_for, null)
  })

  it('changes many at once', async () => {
    const items = await Promise.all([add('admin', { title: 'Bulk one' }), add('admin', { title: 'Bulk two' })])
    const ids = items.map((item) => item.id)
    const bulk = (action: string) => call('admin', 'POST', '/admin/content/bulk', { ids: [...ids, crypto.randomUUID()], action })
    assert.deepEqual((await bulk('publish')).body, { changed: 2 })
    assert.deepEqual((await bulk('publish')).body, { changed: 0 })
    assert.deepEqual((await bulk('archive')).body, { changed: 2 })
    assert.equal((await call('visitor', 'GET', `/content/${items[0].slug}`)).status, 404)
    assert.deepEqual((await bulk('delete')).body, { changed: 2 })
  })

  it('lets two people add the same category at once', async () => {
    const { id } = (await call('admin', 'GET', '/categories')).body.items[0]
    const tag = (await call('admin', 'GET', '/tags')).body.items[0].id
    // A pause before each insert, as over a network, so that they all see the item without its links.
    const { insert } = context.store
    context.store.insert = async (...row) => {
      await new Promise((resolve) => setTimeout(resolve, 30))
      return insert(...row)
    }
    for (let i = 0; i < 5; i++) {
      const item = await add('admin', { title: `Together ${i}` })
      const save = (n: number) => call('admin', 'PUT', `/content/${item.id}`, { title: `Together ${i}-${n}`, category_ids: [id], tag_ids: [tag] })
      const replies = await Promise.all([1, 2, 3].map(save))
      assert.deepEqual(replies.map((reply) => reply.status), [200, 200, 200])
      assert.equal((await call('admin', 'GET', `/admin/content/${item.id}`)).body.categories.length, 1)
      await call('admin', 'DELETE', `/content/${item.id}`)
    }
    context.store.insert = insert
  })

  it('saves unfinished sections in a draft, and names them when it is published', async () => {
    const image = { image_url: '', image_alt: '' }
    const sections = [
      { kind: 'gallery', heading: '', images: [{ url: '', alt: '' }] },
      { kind: 'hero', heading: '', body: '', ...image },
      { kind: 'text_image', heading: '', body: '', ...image, image_side: 'left' },
      { kind: 'features', heading: 'Why', items: [{ title: '', body: '' }] },
      { kind: 'testimonials', heading: '', items: [{ quote: '', name: 'Ama', role: '' }] },
      { kind: 'cta', heading: '', body: '', label: '', href: '' },
      { kind: 'gallery', heading: 'Set', images: [] },
      { kind: 'cta', heading: 'Join', body: '', label: '', href: '' },
    ]
    const page = await add('editor', { type: 'page', title: 'Unfinished', sections })
    assert.equal((await call('editor', 'PUT', `/content/${page.id}`, { status: 'pending' })).status, 200)
    const reply = await call('admin', 'PUT', `/content/${page.id}`, { status: 'published' })
    assert.equal(reply.status, 400)
    const empty = 'there is nothing in this section yet. Fill it in, or remove it.'
    assert.deepEqual(reply.body.fields, {
      'sections.0.images.0.url': 'Pictures: choose an image, or remove this one',
      'sections.1.heading': `Opening: ${empty}`,
      'sections.2.heading': `Text and image: ${empty}`,
      'sections.3.items.0.title': 'Points: write this point, or remove it',
      'sections.4.items.0.quote': 'Quotes: write this quote, or remove it',
      'sections.5.heading': `Invitation: ${empty}`,
      'sections.6.heading': `Pictures: ${empty}`,
    })
    const bulk = await call('admin', 'POST', '/admin/content/bulk', { ids: [page.id], action: 'publish' })
    assert.equal(bulk.status, 400)
    assert.match(bulk.body.error, /Unfinished/)
    assert.equal((await call('admin', 'PUT', `/content/${page.id}`, { status: 'published', sections: [sections[7]] })).status, 200)
  })

  it('publishes the others when one row cannot be read', async () => {
    const broken = await Promise.all(
      [[null], ['x'], [{ kind: 'features' }], [{ kind: 'gallery', images: [null] }]].map((sections, i) =>
        context.store.insert('content_items', { type: 'page', slug: `broken-${i}`, title: 'Broken', sections: sections as never }),
      ),
    )
    const fine = await add('admin', { title: 'Fine' })
    const reply = await call('admin', 'POST', '/admin/content/bulk', { ids: [...broken.map((row) => row.id), fine.id], action: 'publish' })
    assert.deepEqual(reply, { status: 200, body: { changed: 1 } })
    for (const { id } of broken) {
      const alone = await call('admin', 'PUT', `/content/${id}`, { status: 'published' })
      assert.equal(alone.status, 400)
      assert.match(alone.body.fields['sections.0.heading'], /cannot be read/)
      assert.equal((await call('admin', 'PUT', `/content/${id}`, { status: 'archived' })).status, 200)
    }
  })

  it('records who did what', async () => {
    const { rows } = await context.store.list('activity_logs', { where: { summary: 'From an editor' }, order: [{ column: 'created_at', ascending: true }] })
    assert.deepEqual(rows.map((row) => row.action), ['created', 'submitted', 'published'])
    assert.equal(rows[2]!.actor_name, 'Test admin')
  })
})

describe('input checks', () => {
  const reject = async (fields: object, field: string) => {
    const reply = await call('admin', 'POST', '/content', { type: 'page', title: 'Hostile', ...fields })
    assert.equal(reply.status, 400, JSON.stringify(fields).slice(0, 100))
    assert.ok(reply.body.fields?.[field], `${field} in ${JSON.stringify(reply.body)}`)
  }
  it('rejects unsafe addresses, oversize text and unknown shapes', async () => {
    await reject({ image_url: 'javascript:alert(1)' }, 'image_url')
    await reject({ media_url: '//evil.example/x' }, 'media_url')
    // These start well, but no browser can open them.
    for (const address of ['https://', 'https://exa mple.com/x.png']) {
      await reject({ image_url: address }, 'image_url')
      await reject({ media_url: address }, 'media_url')
      await reject({ sections: [{ kind: 'hero', heading: '', body: '', image_url: address, image_alt: '' }] }, 'sections.0.image_url')
      await reject({ sections: [{ kind: 'gallery', heading: '', images: [{ url: address, alt: '' }] }] }, 'sections.0.images.0.url')
      await reject({ sections: [{ kind: 'cta', heading: '', body: '', label: 'Go', href: address }] }, 'sections.0.href')
    }
    await reject({ title: 'x'.repeat(201) }, 'title')
    await reject({ body: 'x'.repeat(50_001) }, 'body')
    await reject({ slug: '../etc' }, 'slug')
    await reject({ slug: 'admin' }, 'slug')
    await reject({ slug: 'unsubscribe' }, 'slug')
    await reject({ sections: [{ kind: 'cta', heading: '', body: '', label: 'Go', href: 'javascript:alert(1)' }] }, 'sections.0.href')
    await reject({ sections: [{ kind: 'script' }] }, 'sections.0.kind')
    await reject({ type: 'story', sections: [{ kind: 'features', heading: 'x', items: [] }] }, 'sections')
    await reject({ category_ids: [crypto.randomUUID()] }, 'category_ids')
    await reject({ author_id: crypto.randomUUID() }, 'author_id')
    assert.equal((await call('admin', 'POST', '/content', { type: 'story', title: 'a\u0000b' })).status, 400)
    assert.equal((await call('admin', 'POST', '/content', { type: 'story', title: 'Year zero', event_date: '0000-01-01T00:00:00Z' })).status, 400)
    assert.equal((await call('admin', 'POST', '/content', { type: 'story', title: 'x', body: 'x'.repeat(300_000) })).status, 413)
    assert.equal((await call('admin', 'GET', '/admin/content?sort=updated_by')).status, 400)
  })
  it('treats a malformed id in an address as missing, and in a body as a mistake', async () => {
    const paths = [
      ['GET', '/admin/content/nope'], ['PUT', '/content/nope'], ['DELETE', '/content/nope'], ['DELETE', '/categories/nope'],
      ['DELETE', '/tags/nope'], ['DELETE', '/media/nope'], ['DELETE', '/submissions/nope'], ['DELETE', '/subscribers/nope'],
    ]
    for (const [method, path] of paths) {
      const reply = await call('admin', method!, path!, method === 'PUT' ? {} : undefined)
      assert.deepEqual(reply, { status: 404, body: { error: 'We could not find that.' } }, path)
    }
    assert.equal((await call('super_admin', 'DELETE', '/team/nope')).status, 404)

    const message = 'This choice is not valid. Pick it again.'
    const post = async (path: string, body: object) => (await call('admin', 'POST', path, body))
    const saved = await post('/content', { type: 'story', title: 'x', category_ids: ['nope'], tag_ids: ['nope'] })
    assert.equal(saved.status, 400)
    assert.deepEqual(saved.body.fields, { 'category_ids.0': message, 'tag_ids.0': message })
    assert.deepEqual((await post('/admin/content/bulk', { ids: ['nope'], action: 'draft' })).body.fields, { 'ids.0': message })
  })
  it('words every problem for a person', async () => {
    const link = { kind: 'cta', heading: '', body: '', label: 'Go', href: 'javascript:alert(1)' }
    const reply = await call('admin', 'POST', '/content', { type: 'poem', summary: 'x'.repeat(501), sort_order: 'a', sections: [link] })
    assert.deepEqual(reply.body.fields, {
      type: 'Choose one of the options',
      title: 'This is required',
      summary: 'Use at most 500 characters',
      sort_order: 'This has the wrong kind of value',
      'sections.0.href': 'Use a page such as /join, or a full https:// address',
    })
  })
  it('ignores fields that only the server may set', async () => {
    const item = await add('admin', { title: 'Forged', id: crypto.randomUUID(), published_at: '2001-01-01T00:00:00Z', created_by: people.editor })
    assert.equal(item.published_at, null)
    const { rows } = await context.store.list('content_items', { where: { id: item.id } })
    assert.equal(rows[0]!.created_by, people.admin)
  })
  it('gives a free address and refuses a taken one', async () => {
    const first = await add('admin', { title: 'Same nâme' })
    assert.equal(first.slug, 'same-name')
    assert.equal((await add('admin', { title: 'Same name' })).slug, 'same-name-2')
    const taken = await call('admin', 'POST', '/content', { type: 'story', title: 'x', slug: 'same-name' })
    assert.equal(taken.status, 409)
    assert.ok(taken.body.fields.slug)
  })
})

describe('categories and tags', () => {
  it('counts for visitors only what they can see', async () => {
    const usage = async (who: Who) =>
      (await call(who, 'GET', '/categories')).body.items.find((row: { slug: string }) => row.slug === 'culture').usage
    assert.equal(await usage('visitor'), 1)
    assert.equal(await usage('admin'), 3)
  })
  it('protects ones in use, and moves items on request', async () => {
    const [from, to] = await Promise.all(['Old', 'New'].map(async (name) => (await call('admin', 'POST', '/tags', { name })).body))
    const both = await add('admin', { title: 'Both', tag_ids: [from.id, to.id] })
    const one = await add('admin', { title: 'One', tag_ids: [from.id] })
    assert.equal(one.tags[0].name, 'Old')
    assert.equal((await call('admin', 'DELETE', `/tags/${from.id}`)).status, 409)
    assert.equal((await call('admin', 'DELETE', `/tags/${from.id}?reassign_to=${from.id}`)).status, 400)
    assert.equal((await call('editor', 'DELETE', `/tags/${from.id}?reassign_to=${to.id}`)).status, 403)
    assert.equal((await call('admin', 'DELETE', `/tags/${from.id}?reassign_to=${to.id}`)).status, 204)
    for (const { id } of [both, one]) {
      const { tags } = (await call('admin', 'GET', `/admin/content/${id}`)).body
      assert.deepEqual(tags, [{ id: to.id, name: 'New', slug: 'new' }])
    }
    assert.equal((await call('admin', 'DELETE', `/tags/${from.id}`)).status, 404)
  })
  it('refuses duplicates and lets a name change keep its links', async () => {
    assert.equal((await call('admin', 'POST', '/categories', { name: 'Culture' })).status, 409)
    const row = (await call('admin', 'GET', '/categories')).body.items.find((item: { slug: string }) => item.slug === 'learning')
    const reply = await call('admin', 'PUT', `/categories/${row.id}`, { name: 'Reading', description: 'Books.' })
    assert.deepEqual(reply.body, { id: row.id, name: 'Reading', slug: 'reading', description: 'Books.', usage: 1 })
  })
})

describe('media', () => {
  const upload = async (who: Who, data: Buffer, name: string) => {
    const form = new FormData()
    form.set('file', new Blob([new Uint8Array(data)]), name)
    form.set('folder', '')
    return call(who, 'POST', '/media', form)
  }
  const png = () => sharp({ create: { width: 20, height: 10, channels: 3, background: '#B85D3B' } }).png().toBuffer()

  it('takes images from editors but not disguised files', async () => {
    const good = await upload('editor', await png(), 'Kété.png')
    assert.equal(good.status, 201)
    assert.equal(good.body.title, 'Kété')
    assert.equal(good.body.folder, 'General')
    assert.ok(!('created_by' in good.body))
    assert.equal((await fetch(origin + good.body.url)).headers.get('content-type'), 'image/webp')
    assert.equal((await upload('editor', Buffer.from('<script>alert(1)</script>'), 'photo.png')).status, 400)
    assert.equal((await upload('editor', Buffer.from('\0\0\0\x18ftypheic\0\0\0\0mif1heic'), 'photo.heic')).status, 400)
    assert.equal((await upload('visitor', await png(), 'x.png')).status, 401)
    assert.equal((await call('editor', 'DELETE', `/media/${good.body.id}`)).status, 403)
    assert.equal((await call('editor', 'PUT', `/media/${good.body.id}`, {})).status, 403)
    assert.equal((await call('admin', 'DELETE', `/media/${good.body.id}`)).status, 204)
    assert.deepEqual(readdirSync(uploads), [])
  })

  it('makes very tall screenshots fit instead of refusing them', async () => {
    const tall = await sharp({ create: { width: 800, height: 17_000, channels: 3, background: '#B85D3B' } }).png().toBuffer()
    const { status, body } = await upload('editor', tall, 'tall.png')
    assert.equal(status, 201)
    assert.deepEqual([body.width, body.height], [771, 16_383])
    await call('admin', 'DELETE', `/media/${body.id}`)
  })

  it('answers a broken upload with a 400', async () => {
    const forms: [string, string][] = [
      ['multipart/form-data', 'garbage'],
      ['multipart/form-data; boundary=x', '--x\r\nContent-Disposition: form-data; name="file"; filename="a"\r\n\r\nabc'],
      ['multipart/form-data; boundary=x', '--x\r\nnonsense\r\n\r\nabc\r\n--x--'],
    ]
    for (const [type, body] of forms) {
      const headers = { authorization: `Bearer ${tokens.editor}`, 'content-type': type }
      const reply = await fetch(`${origin}/api/media`, { method: 'POST', headers, body })
      assert.equal(reply.status, 400, body)
      assert.ok(((await reply.json()) as { error: string }).error)
    }
  })

  it('will not delete a file that is shown somewhere', async () => {
    const { id, url } = (await upload('admin', await png(), 'used.png')).body
    const blocked = async (where: RegExp) => {
      const reply = await call('admin', 'DELETE', `/media/${id}`)
      assert.equal(reply.status, 409)
      assert.match(reply.body.error, where)
    }
    const item = await add('admin', { type: 'page', title: 'Holder', image_url: url })
    await blocked(/Holder/)
    await call('admin', 'PUT', `/content/${item.id}`, { image_url: '', body: `![x](${url})` })
    await blocked(/Holder/)
    const sections = [{ kind: 'gallery', heading: '', images: [{ url, alt: 'x' }] }]
    await call('admin', 'PUT', `/content/${item.id}`, { body: '', sections })
    await blocked(/Holder/)
    await call('admin', 'PUT', `/content/${item.id}`, { sections: [] })
    await context.store.insert('site_settings', { key: 'brand', value: { favicon_url: url } })
    await blocked(/the Brand settings/)
    await context.store.remove('site_settings', { key: 'brand' })
    await context.store.insert('site_settings', { key: 'pictures', value: { lamp_url: url } })
    await blocked(/the Pictures settings/)
    await context.store.remove('site_settings', { key: 'pictures' })
    assert.equal((await call('admin', 'DELETE', `/media/${id}`)).status, 204)
  })
})
