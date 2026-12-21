import { itemPath, type DetailsByKind, type Kind } from '../../../../backend/src/shared/kinds'
import type { ContentItem, Page } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { useWithPreviewed } from '../previewed'

/** The API's largest page. Every collection here is far smaller. */
const LIMIT = 200

/** Everything published of one kind, in the order the CMS gave it. */
export function useKind(type: Kind) {
  const list = useApi<Page<ContentItem>>(`/content?type=${type}&limit=${LIMIT}`)
  const items = useWithPreviewed(type, list.data?.items ?? [])
  return { items, loading: list.loading, error: list.error, reload: list.reload }
}

export type KindList = ReturnType<typeof useKind>

/** An item's own fields, typed for its kind. Older items may have none, so every field may be missing. */
export const detailsOf = <K extends Kind>(item: ContentItem, _type: K) => (item.details ?? {}) as Partial<DetailsByKind[K]>

/** A list field that may be missing or, in an older record, not a list at all. */
export const listOf = (value: unknown): string[] => (Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string' && entry.trim() !== '') : [])

/** An item's summary, when it says more than the longer text that stands above it. */
export const summaryBeside = (item: ContentItem, main = '') => (main && item.summary.trim() !== main.trim() ? item.summary : '')

export const numberOf = (pillar: ContentItem) => {
  const number = detailsOf(pillar, 'pillar').number
  return typeof number === 'number' && Number.isFinite(number) ? number : null
}

/** Pillars in their own order, 1 to 12. Any without a number go last, in the CMS order. */
export function usePillars() {
  const list = useKind('pillar')
  const items = list.items
    .map((item, at) => ({ item, at }))
    .sort((a, b) => (numberOf(a.item) ?? 1000 + a.at) - (numberOf(b.item) ?? 1000 + b.at))
    .map(({ item }) => item)
  return { ...list, items }
}

export const pathOf = (item: Pick<ContentItem, 'type' | 'slug'>) => itemPath(item.type, item.slug)

/** The pillar an item belongs to, from a list of pillars. */
export const pillarOf = (item: ContentItem, pillars: ContentItem[]) => (item.pillar_id ? pillars.find((pillar) => pillar.id === item.pillar_id) : undefined)

/** Splits words written one to a line, or separated by commas. */
export const linesOf = (text: string) =>
  text
    .split(/\n/)
    .map((line) => line.trim())
    .filter(Boolean)
export const stepsOf = (text: string) =>
  text
    .split(/,|→|->/)
    .map((step) => step.trim())
    .filter(Boolean)
