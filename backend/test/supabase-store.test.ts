import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createClient } from '@supabase/supabase-js'
import { createSupabaseStore } from '../src/store/supabase.js'
import { DuplicateError, ReferenceInUseError } from '../src/store/types.js'

/** A store whose requests are recorded and answered here, so nothing leaves the machine. */
function fake(answer: { status?: number; body?: unknown; range?: string } = {}) {
  const requests: { method: string; query: URLSearchParams }[] = []
  const client = createClient('https://project.example', 'key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        requests.push({ method: init?.method ?? 'GET', query: new URL(String(input)).searchParams })
        return new Response(JSON.stringify(answer.body ?? []), {
          status: answer.status ?? 200,
          headers: { 'content-type': 'application/json', 'content-range': answer.range ?? '*/0' },
        })
      },
    },
  })
  return { store: createSupabaseStore(client), requests }
}

describe('Supabase store', () => {
  it('escapes a search twice: for LIKE and for the filter syntax', async () => {
    const { store, requests } = fake()
    await store.list('content_items', { search: { columns: ['title', 'summary'], text: 'a,b)"%_\\*' } })
    const value = String.raw`"%a,b)\"\\%\\_\\\\_%"`
    assert.equal(requests[0]!.query.get('or'), `(title.ilike.${value},summary.ilike.${value})`)
  })

  it('filters by category and tag with a join, and hides the join from callers', async () => {
    const { store, requests } = fake({ body: [{ id: '1', content_categories: [{}], content_tags: [{}] }], range: '0-0/1' })
    const page = await store.list('content_items', { linked: { category_id: 'c', tag_id: 't' }, where: { published_at: null } })
    const { query } = requests[0]!
    assert.equal(query.get('select'), '*,content_categories!inner(category_id),content_tags!inner(tag_id)')
    assert.equal(query.get('content_categories.category_id'), 'eq.c')
    assert.equal(query.get('content_tags.tag_id'), 'eq.t')
    assert.equal(query.get('published_at'), 'is.null')
    assert.deepEqual(page, { rows: [{ id: '1' }], count: 1 })
  })

  it('answers an empty list of ids without asking', async () => {
    const { store, requests } = fake()
    assert.deepEqual(await store.list('categories', { where: { id: [] } }), { rows: [], count: 0 })
    assert.equal(requests.length, 0)
  })

  it('never changes or deletes without a condition', async () => {
    const { store, requests } = fake()
    await assert.rejects(store.remove('tags', {}))
    await assert.rejects(store.update('tags', {}, { name: 'x' }))
    assert.equal(requests.length, 0)
  })

  it('updates only the version of a row it was given', async () => {
    const { store, requests } = fake()
    const updated_at = '2026-12-21T10:00:00.123456+00:00'
    assert.equal(await store.update('content_items', { id: '1', updated_at }, { title: 'x' }), null)
    assert.equal(requests[0]!.method, 'PATCH')
    assert.equal(requests[0]!.query.get('updated_at'), `eq.${updated_at}`)
  })

  it('names the database errors that callers handle', async () => {
    const refuse = (code: string) => fake({ status: 409, body: { code, message: 'no' } }).store
    await assert.rejects(refuse('23505').insert('tags', { name: 'x' }), DuplicateError)
    await assert.rejects(refuse('23503').remove('tags', { id: 'x' }), ReferenceInUseError)
  })
  it('filters by any answer a join form keeps, under_18 among them, and by nothing that could change the query', async () => {
    const { store, requests } = fake()
    await store.count('submissions', { where: { email: 'a@example.com' }, details: { under_18: 'true', guardian_consent: 'true' } })
    assert.equal(requests.at(-1)!.query.get('details->>under_18'), 'eq.true')
    assert.equal(requests.at(-1)!.query.get('details->>guardian_consent'), 'eq.true')
    for (const key of ['', '18', 'A', 'a.b', 'a,b', 'a)', "a'", 'a b', 'x->>y'])
      await assert.rejects(store.count('submissions', { details: { [key]: 'x' } }), /Invalid details key/, key)
  })
})
