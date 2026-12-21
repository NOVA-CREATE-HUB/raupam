import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { createLocalStore, openLocalDatabase } from '../src/store/local.js'

const FIRST = '20261221120000_initial_schema.sql'
const dir = mkdtempSync(join(tmpdir(), 'raupam-db-'))
const ids: Record<string, string> = {}
let db: PGlite

/** A folder made before the second migration existed, with the privileges Supabase gives new tables. */
before(async () => {
  const old = await PGlite.create(join(dir, 'db'))
  await old.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text not null unique, encrypted_password text not null);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated, service_role;
    create schema local; create table local.migrations (name text primary key);`)
  await old.exec(readFileSync(new URL(`../../supabase/migrations/${FIRST}`, import.meta.url), 'utf8'))
  await old.query('insert into local.migrations values ($1)', [FIRST])
  const store = createLocalStore(old)
  for (const role of ['super_admin', 'admin', 'editor'] as const) {
    const { rows } = await old.query<{ id: string }>(`insert into auth.users (email, encrypted_password) values ($1, 'x') returning id`, [`${role}@x.test`])
    ids[role] = rows[0]!.id
    await store.insert('profiles', { user_id: ids[role], email: `${role}@x.test`, role })
  }
  const by = { created_by: ids.admin, updated_by: ids.admin }
  const category = await store.insert('categories', { name: 'Kept', slug: 'kept', ...by })
  const item = await store.insert('content_items', { slug: 'live', type: 'story', status: 'published', title: 'Live', author_id: ids.editor, ...by })
  await store.insert('content_items', { slug: 'hidden', type: 'story', title: 'Hidden', ...by })
  await store.insert('content_categories', { content_id: item.id, category_id: category.id })
  await store.insert('site_settings', { key: 'brand', value: { name: 'Kept' } })
  await store.insert('site_settings', { key: 'notifications', value: {}, is_public: false })
  await store.insert('submissions', { full_name: 'Ama', email: 'ama@v.test', category: 'Volunteer' })
  assert.equal((await as('anon', 'truncate public.activity_logs', old)).error, undefined, 'the hole this migration closes')
  await old.close()
  db = await openLocalDatabase(dir)
})
after(async () => {
  await db.close()
  rmSync(dir, { recursive: true })
})

/** Runs one statement as a database role, or as a signed-in member of staff, and undoes it. */
async function as(who: string, sql: string, on = db): Promise<{ rows: any[]; error?: string }> {
  await on.exec('begin')
  try {
    await on.exec(ids[who] ? `set local role authenticated; set local request.jwt.claim.sub = '${ids[who]}'` : `set local role ${who}`)
    return { rows: (await on.query(sql)).rows }
  } catch (error) {
    return { rows: [], error: (error as Error).message }
  } finally {
    await on.exec('rollback')
  }
}

const TABLES = [
  'profiles', 'categories', 'tags', 'content_items', 'content_categories', 'content_tags', 'site_settings',
  'submissions', 'subscribers', 'communication_logs', 'media', 'activity_logs',
]
const PEOPLE = ['anon', 'authenticated', 'editor', 'admin', 'super_admin']

describe('a database folder from before the table access migration', () => {
  it('is brought up to date with everything still in it, and only once', async () => {
    const { rows } = await db.query<{ name: string }>('select name from local.migrations order by name')
    assert.equal(rows[0]!.name, FIRST)
    assert.match(rows[1]!.name, /harden_table_access/)
    const store = createLocalStore(db)
    assert.equal(await store.count('submissions'), 1)
    assert.equal(await store.count('content_items'), 2)
    assert.equal(await store.count('profiles'), 3)
    await db.close()
    db = await openLocalDatabase(dir)
    assert.equal(await createLocalStore(db).count('submissions'), 1)
  })
})

describe('direct access with the public key', () => {
  it('cannot change anything, whoever is signed in', async () => {
    for (const who of PEOPLE) {
      for (const table of TABLES) {
        for (const sql of [`insert into public.${table} default values`, `delete from public.${table}`, `truncate public.${table} cascade`]) {
          assert.match((await as(who, sql)).error ?? 'allowed', /permission denied/, `${who}: ${sql}`)
        }
      }
      const forged = `insert into public.submissions (full_name, email, category) values ('BUY NOW', 'junk', 'x')`
      assert.match((await as(who, forged)).error ?? 'allowed', /permission denied/)
      assert.match((await as(who, `update public.content_items set status = 'published'`)).error ?? 'allowed', /permission denied/)
    }
  })

  it('reads what the public site shows, and nothing about staff', async () => {
    const read = async (who: string, sql: string) => (await as(who, sql)).rows
    for (const who of ['anon', 'authenticated']) {
      assert.deepEqual(await read(who, 'select slug, title, sections from public.content_items'), [{ slug: 'live', title: 'Live', sections: [] }])
      assert.deepEqual(await read(who, 'select key, value from public.site_settings'), [{ key: 'brand', value: { name: 'Kept' } }])
      assert.equal((await read(who, 'select slug, description from public.categories')).length, 1)
      assert.equal((await read(who, 'select * from public.content_categories')).length, 1)
      assert.equal((await as(who, 'select slug from public.tags')).error, undefined)
      for (const column of ['created_by', 'updated_by', 'author_id']) {
        assert.match((await as(who, `select ${column} from public.content_items`)).error ?? 'allowed', /permission denied/)
      }
      for (const table of ['profiles', 'submissions', 'subscribers', 'communication_logs', 'media', 'activity_logs']) {
        assert.match((await as(who, `select 1 from public.${table}`)).error ?? 'allowed', /permission denied/, table)
      }
    }
  })

  it('leaves the API its full access', async () => {
    for (const table of TABLES) assert.equal((await as('service_role', `select * from public.${table}`)).error, undefined, table)
    const insert = `insert into public.submissions (full_name, email, category) values ('Ama', 'a@v.test', 'x') returning id`
    assert.equal((await as('service_role', insert)).rows.length, 1)
    assert.equal((await as('service_role', `delete from public.content_items returning id`)).rows.length, 2)
  })

  it('has settings rules that agree with the API: admins may, editors may not', async () => {
    const { rows } = await db.query<{ qual: string }>(`select qual from pg_policies where tablename = 'site_settings' and cmd = 'ALL'`)
    assert.equal(rows.length, 1)
    assert.match(rows[0]!.qual, /is_admin\(\)/)
    const count = async () => (await db.query<{ n: number }>(`select count(*)::int as n from pg_policies where policyname in ('public sends submissions', 'super admins manage settings')`)).rows[0]!.n
    assert.equal(await count(), 0)
  })
})
