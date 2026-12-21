import type { SupabaseClient } from '@supabase/supabase-js'
import { DuplicateError, type Query, type Store, type TableName, type Tables } from './types.js'

function fail(error: { code?: string; message: string }): never {
  if (error.code === '23505') throw new DuplicateError(error.message)
  throw new Error(`Database error: ${error.message}`)
}

export function createSupabaseStore(client: SupabaseClient): Store {
  function select<T extends TableName>(table: T, query: Query<Tables[T]>, head: boolean) {
    let request = client.from(table as string).select('*', { count: 'exact', head })
    for (const [column, value] of Object.entries(query.where ?? {})) {
      request = Array.isArray(value) ? request.in(column, value) : request.eq(column, value as string)
    }
    if (query.since) request = request.gte('created_at', query.since)
    return request
  }

  return {
    async list(table, query = {}) {
      let request = select(table, query, false)
      for (const { column, ascending } of query.order ?? []) request = request.order(column, { ascending })
      const offset = query.offset ?? 0
      if (query.limit !== undefined) request = request.range(offset, offset + query.limit - 1)
      const { data, error, count } = await request
      if (error) fail(error)
      return { rows: (data ?? []) as unknown as Tables[typeof table][], count: count ?? 0 }
    },
    async count(table, query = {}) {
      const { error, count } = await select(table, query, true)
      if (error) fail(error)
      return count ?? 0
    },
    async insert(table, row) {
      const { data, error } = await client.from(table as string).insert(row as never).select().single()
      if (error) fail(error)
      return data as Tables[typeof table]
    },
    async update(table, where, patch) {
      const { data, error } = await client.from(table as string).update(patch as never).match(where).select().maybeSingle()
      if (error) fail(error)
      return data as Tables[typeof table] | null
    },
    async remove(table, where) {
      const { data, error } = await client.from(table as string).delete().match(where).select().maybeSingle()
      if (error) fail(error)
      return data as Tables[typeof table] | null
    },
  }
}
