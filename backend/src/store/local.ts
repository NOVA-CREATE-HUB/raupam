import { mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { DuplicateError, type Query, type Store, type TableName } from './types.js'

const MIGRATIONS = fileURLToPath(new URL('../../../supabase/migrations', import.meta.url))

/** The parts of a Supabase project that the migrations rely on. */
const SUPABASE_STUB = `
  do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then
      create role anon; create role authenticated; create role service_role bypassrls;
    end if;
  end $$;
  create schema if not exists auth;
  create table if not exists auth.users (
    id uuid primary key default gen_random_uuid(),
    email text not null unique,
    encrypted_password text not null
  );
  create or replace function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated, service_role;
`

/** Runs each migration once, in name order, as the Supabase CLI does. */
async function migrate(db: PGlite) {
  await db.exec('create schema if not exists local; create table if not exists local.migrations (name text primary key)')
  const { rows } = await db.query<{ name: string }>('select name from local.migrations')
  const done = new Set(rows.map((row) => row.name))
  for (const name of readdirSync(MIGRATIONS).filter((file) => file.endsWith('.sql')).sort()) {
    if (done.has(name)) continue
    await db.transaction(async (tx) => {
      await tx.exec(readFileSync(join(MIGRATIONS, name), 'utf8'))
      await tx.query('insert into local.migrations (name) values ($1)', [name])
    })
  }
}

/** Real Postgres running in-process, built from the same migrations that Supabase gets. */
export async function openLocalDatabase(dir?: string): Promise<PGlite> {
  if (dir) mkdirSync(dir, { recursive: true })
  const db = await PGlite.create(dir ? join(dir, 'db') : undefined)
  await db.exec(SUPABASE_STUB)
  await migrate(db)
  return db
}

const quote = (name: string) => {
  if (!/^[a-z_]+$/.test(name)) throw new Error(`Invalid column name: ${name}`)
  return `"${name}"`
}

const toPlain = <T>(row: T): T => JSON.parse(JSON.stringify(row))

export function createLocalStore(db: PGlite): Store {
  async function run<T>(sql: string, params: unknown[]): Promise<T[]> {
    try {
      const { rows } = await db.query<T>(sql, params)
      return rows.map(toPlain)
    } catch (error) {
      if ((error as { code?: string }).code === '23505') throw new DuplicateError((error as Error).message)
      throw error
    }
  }

  function filter(query: Query<never>, params: unknown[]): string {
    const clauses = Object.entries(query.where ?? {}).map(([column, value]) => {
      params.push(value)
      return Array.isArray(value) ? `${quote(column)}::text = any($${params.length})` : `${quote(column)} = $${params.length}`
    })
    if (query.since) {
      params.push(query.since)
      clauses.push(`created_at >= $${params.length}`)
    }
    return clauses.length ? ` where ${clauses.join(' and ')}` : ''
  }

  const matching = (where: object, params: unknown[]) => filter({ where } as unknown as Query<never>, params)

  async function count<T extends TableName>(table: T, query: object = {}): Promise<number> {
    const params: unknown[] = []
    const where = filter(query as Query<never>, params)
    const [row] = await run<{ total: number }>(`select count(*)::int as total from ${quote(table)}${where}`, params)
    return row?.total ?? 0
  }

  return {
    count,
    async list(table, query = {}) {
      const params: unknown[] = []
      let sql = `select * from ${quote(table)}${filter(query as Query<never>, params)}`
      if (query.order?.length) {
        sql += ` order by ${query.order.map((o) => `${quote(o.column)} ${o.ascending ? 'asc' : 'desc'}`).join(', ')}`
      }
      if (query.limit !== undefined) sql += ` limit ${Math.trunc(query.limit)}`
      if (query.offset) sql += ` offset ${Math.trunc(query.offset)}`
      return { rows: await run(sql, params), count: await count(table, query) }
    },
    async insert(table, row) {
      const columns = Object.keys(row)
      const values = columns.map((_, i) => `$${i + 1}`)
      const [created] = await run<never>(
        `insert into ${quote(table)} (${columns.map(quote).join(', ')}) values (${values.join(', ')}) returning *`,
        Object.values(row),
      )
      return created!
    },
    async update(table, where, patch) {
      const params: unknown[] = Object.values(patch)
      const assignments = Object.keys(patch).map((column, i) => `${quote(column)} = $${i + 1}`)
      const [updated] = await run<never>(
        `update ${quote(table)} set ${assignments.join(', ')}${matching(where, params)} returning *`,
        params,
      )
      return updated ?? null
    },
    async remove(table, where) {
      const params: unknown[] = []
      const [removed] = await run<never>(`delete from ${quote(table)}${matching(where, params)} returning *`, params)
      return removed ?? null
    },
  }
}
