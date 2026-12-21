import { api } from '../../lib/api'
import type { Page } from '../../lib/types'

/** Builds a query string and leaves out whatever is blank. */
export function query(values: Record<string, string | number | undefined>) {
  const filled = Object.entries(values).filter(([, value]) => value !== undefined && value !== '')
  return new URLSearchParams(filled.map(([name, value]) => [name, String(value)])).toString()
}

/** A filter from the address, or none when it is not one of the choices. */
export const oneOf = (value: string | null, choices: readonly string[]) => (value && choices.includes(value) ? value : '')

const PAGE = 200

/** Reads a whole list, page by page, or until `enough` says there is no need to go on. */
export async function loadAll<T>(path: string, filters: Record<string, string>, signal?: AbortSignal, enough?: (items: T[]) => boolean) {
  const all: T[] = []
  for (;;) {
    const { items, count } = await api.get<Page<T>>(`${path}?${query({ ...filters, limit: PAGE, offset: all.length })}`, signal)
    all.push(...items)
    if (!items.length || all.length >= count || enough?.(items)) return all
  }
}

/** The export needs the sign-in token, so it cannot be a plain link. */
export async function downloadCsv(path: string, name: string) {
  const url = URL.createObjectURL(await api.blob(path))
  const link = document.createElement('a')
  link.href = url
  link.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const shortDate = (iso: string) => {
  const date = new Date(iso)
  const now = new Date()
  return date.toDateString() === now.toDateString()
    ? date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric' })
}
