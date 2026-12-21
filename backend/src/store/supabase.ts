import type { SupabaseClient } from '@supabase/supabase-js'
import { knownError, type Query, type Store, type TableName, type Tables } from './types.js'

function fail(error: { code?: string; message: string }): never {
  throw knownError(error) ?? new Error(`Database error: ${error.message}`)
}

/**
 * A quoted PostgREST value that matches anywhere in the text. It is escaped twice: once for LIKE,
 * once for the quotes that keep commas and brackets from being read as syntax. PostgREST always
 * reads * as a wildcard, so it becomes "any one character".
 */
export const containing = (text: string) => {
  const pattern = `%${text.replace(/[\\%_]/g, '\\$&').replace(/\*/g, '_')}%`
  return `"${pattern.replace(/[\\"]/g, '\\$&')}"`
}

const JOINS = { category_id: 'content_categories', tag_id: 'content_tags' } as const

type Filterable<Self> = {
  is(column: string, value: null): Self
  in(column: string, values: readonly unknown[]): Self
  eq(column: string, value: unknown): Self
}

function applyWhere<R extends Filterable<R>>(request: R, where: object): R {
  for (const [column, value] of Object.entries(where)) {
    if (value === null) request = request.is(column, null)
    else request = Array.isArray(value) ? request.in(column, value) : request.eq(column, value)
  }
  return request
}

function narrow<R extends Filterable<R>>(request: R, where: object): R {
  if (Object.keys(where).length === 0) throw new Error('Refusing to change every row.')
  return applyWhere(request, where)
}

const matchesNothing = (where: object = {}) =>
  Object.values(where).some((value) => Array.isArray(value) && value.length === 0)

/** The names a filter on `details` may use. Anything else could change the meaning of the query. */
export const DETAILS_KEY = /^[a-z][a-z0-9_]*$/

export function createSupabaseStore(client: SupabaseClient): Store {
  function select<T extends TableName>(table: T, query: Query<Tables[T]>, head: boolean) {
    const links = Object.entries(query.linked ?? {}) as [keyof typeof JOINS, string][]
    const columns = ['*', ...links.map(([column]) => `${JOINS[column]}!inner(${column})`)].join(',')
    let request = client.from(table as string).select(columns, { count: 'exact', head })
    request = applyWhere(request as never, query.where ?? {})
    for (const [column, id] of links) request = request.eq(`${JOINS[column]}.${column}`, id)
    for (const [key, value] of Object.entries(query.details ?? {})) {
      // Letters, digits and underscores, as the form's own names are (under_18 among them).
      if (!DETAILS_KEY.test(key)) throw new Error(`Invalid details key: ${key}`)
      request = request.eq(`details->>${key}`, value)
    }
    if (query.since) request = request.gte('created_at', query.since)
    if (query.search) {
      const value = containing(query.search.text)
      request = request.or(query.search.columns.map((column) => `${column}.ilike.${value}`).join(','))
    }
    return request
  }

  async function count<T extends TableName>(table: T, query: Query<Tables[T]> = {}): Promise<number> {
    if (matchesNothing(query.where)) return 0
    const result = await select(table, query, true)
    if (result.error) fail(result.error)
    return result.count ?? 0
  }

  return {
    count,
    async list(table, query = {}) {
      if (matchesNothing(query.where)) return { rows: [], count: 0 }
      let request = select(table, query, false)
      for (const { column, ascending } of query.order ?? []) {
        request = request.order(column, { ascending, nullsFirst: false })
      }
      const offset = query.offset ?? 0
      if (query.limit !== undefined) request = request.range(offset, offset + query.limit - 1)
      const { data, error, count: total } = await request
      // Asking for a page past the end is an empty page, not a failure.
      if (error?.code === 'PGRST103') return { rows: [], count: await count(table, query) }
      if (error) fail(error)
      const rows = (data ?? []) as unknown as Record<string, unknown>[]
      const plain = query.linked ? rows.map(({ content_categories, content_tags, ...row }) => row) : rows
      return { rows: plain as unknown as Tables[typeof table][], count: total ?? 0 }
    },
    async insert(table, row) {
      const { data, error } = await client.from(table as string).insert(row as never).select().single()
      if (error) fail(error)
      return data as Tables[typeof table]
    },
    async update(table, where, patch) {
      const request = client.from(table as string).update(patch as never)
      const { data, error } = await narrow(request as never as typeof request & Filterable<never>, where).select()
      if (error) fail(error)
      return (data?.[0] ?? null) as Tables[typeof table] | null
    },
    async remove(table, where) {
      const request = client.from(table as string).delete()
      const { data, error } = await narrow(request as never as typeof request & Filterable<never>, where).select()
      if (error) fail(error)
      return (data?.[0] ?? null) as Tables[typeof table] | null
    },
  }
}
