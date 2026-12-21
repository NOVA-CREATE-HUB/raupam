/**
 * Brings a database that was seeded before the mandate rework to the state a fresh seed has now.
 * Safe to run again and again: each step checks first, and nothing somebody edited is overwritten.
 * Used by scripts/mandate.ts; the steps are described there.
 */
import { isDeepStrictEqual } from 'node:util'
import { recordActivity } from '../services/activity.js'
import { ARCHIVED_SLUGS, MANDATE_ITEMS, MURAL_SLUGS, NOTE_SLUGS, RENAMED_ALT, RENAMED_MEDIA_ALT } from './mandate.js'
import { OLD_DEFAULTS, OLDER_DEFAULTS } from './old-defaults.js'
import { addMandateItems } from './seed.js'
import type { ContentItem, Store } from './types.js'

export interface UpgradeOptions {
  /** Only says what would change. */
  dryRun?: boolean
  /**
   * For a settings row that differs from its old default: remove only the fields that still equal
   * the old default, so the new default applies to them and the edited fields stay.
   */
  fields?: boolean
}

export interface UpgradeReport {
  archived: string[]
  unscheduled: string[]
  notes: string[]
  mural: string[]
  renamed: string[]
  added: string[]
  /** Settings rows removed because they still held the old default. */
  settingsReset: string[]
  /** Settings rows that were edited, with the fields that differ from the old default. */
  settingsKept: { key: string; changed: string[]; reset: string[] }[]
}

const SYSTEM = null

export async function upgradeToMandate(store: Store, { dryRun = false, fields = false }: UpgradeOptions = {}): Promise<UpgradeReport> {
  const report: UpgradeReport = { archived: [], unscheduled: [], notes: [], mural: [], renamed: [], added: [], settingsReset: [], settingsKept: [] }
  const bySlug = async (slugs: readonly string[]) => (await store.list('content_items', { where: { slug: [...slugs] } })).rows
  const change = async (row: ContentItem, patch: Partial<ContentItem>) => {
    if (!dryRun) await store.update('content_items', { id: row.id }, patch)
  }

  // 1. Old sample items leave the public site. Walk to the Wall loses its date, so it cannot go live by itself.
  for (const row of await bySlug(ARCHIVED_SLUGS)) {
    if (row.status !== 'archived') {
      report.archived.push(row.slug)
      await change(row, { status: 'archived', scheduled_for: null, is_featured: false })
      if (!dryRun) await recordActivity(store, SYSTEM, { action: 'archived', entity_type: 'content', entity_id: row.id, summary: row.title })
    } else if (row.scheduled_for) {
      report.unscheduled.push(row.slug)
      await change(row, { scheduled_for: null })
    }
  }

  // 2. The emblem notes are publications of the type "Note".
  for (const row of await bySlug(NOTE_SLUGS)) {
    if (row.type === 'story' && !row.details?.kind) {
      report.notes.push(row.slug)
      await change(row, { details: { ...row.details, kind: 'note', flagship: false } })
    }
  }

  // 3. The gallery is the Library's mural collection, and its descriptions name the Real African Union.
  for (const row of await bySlug(MURAL_SLUGS)) {
    const patch: Partial<ContentItem> = {}
    if (row.type === 'gallery' && !row.details?.collection) {
      report.mural.push(row.slug)
      patch.details = { ...row.details, collection: 'mural' }
    }
    const rename = RENAMED_ALT[row.slug]
    if (rename && row.image_alt === rename[0]) {
      report.renamed.push(`${row.slug} (picture description)`)
      patch.image_alt = rename[1]
    }
    if (Object.keys(patch).length) await change(row, patch)
  }
  for (const [path, [from, to]] of Object.entries(RENAMED_MEDIA_ALT)) {
    const { rows } = await store.list('media', { where: { path, alt: from }, limit: 1 })
    if (!rows[0]) continue
    report.renamed.push(`media ${path}`)
    if (!dryRun) await store.update('media', { id: rows[0].id }, { alt: to })
  }

  // 4. The mandate's content, wherever its address is still free.
  if (dryRun) {
    const taken = new Set((await bySlug(MANDATE_ITEMS.map((item) => item.slug))).map((row) => row.slug))
    report.added = MANDATE_ITEMS.filter((item) => !taken.has(item.slug)).map((item) => item.slug)
  } else {
    report.added = await addMandateItems(store)
  }

  // 5. Settings rows that still hold an old default give way to the new one.
  const { rows } = await store.list('site_settings', { where: { key: Object.keys(OLD_DEFAULTS) } })
  for (const row of rows) {
    const old = OLD_DEFAULTS[row.key]!
    const variants = [old, ...(OLDER_DEFAULTS[row.key] ?? [])]
    if (variants.some((variant) => isDeepStrictEqual(row.value, variant))) {
      report.settingsReset.push(row.key)
      if (!dryRun) await store.remove('site_settings', { key: row.key })
      continue
    }
    const value = row.value ?? {}
    const unchanged = (field: string) => variants.some((variant) => isDeepStrictEqual(value[field], variant[field]))
    const changed = Object.keys(value).filter((field) => !unchanged(field))
    const reset = fields ? Object.keys(value).filter(unchanged) : []
    report.settingsKept.push({ key: row.key, changed, reset })
    if (!dryRun && reset.length) {
      const kept = Object.fromEntries(Object.entries(value).filter(([field]) => !reset.includes(field)))
      await store.update('site_settings', { key: row.key }, { value: kept })
    }
  }
  return report
}
