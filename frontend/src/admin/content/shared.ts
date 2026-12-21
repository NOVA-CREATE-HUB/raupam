import { TYPE_NAMES } from '../../lib/content'
import type { ContentItem, ContentStatus, ContentType, Profile } from '../../lib/types'

export const TYPES = Object.keys(TYPE_NAMES) as ContentType[]

export const isAdmin = (staff: Profile) => staff.role !== 'editor'

/** Editors may only change work that is still being written or reviewed. */
export const canEdit = (staff: Profile, status: ContentStatus) => isAdmin(staff) || status === 'draft' || status === 'pending'

/** Must match slugify in the backend, so the address shown is the address given. */
export const slugify = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 80)
    .replace(/^-+|-+$/g, '')

export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

/** The value a datetime-local input needs, in this browser's time zone. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

export const fromLocalInput = (value: string): string | null => (value ? new Date(value).toISOString() : null)

/** For example "Africa/Accra, GMT". Shown beside every time that people type in. */
export function timeZoneName(at = new Date()): string {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone.replaceAll('_', ' ')
  const short = new Intl.DateTimeFormat('en-GB', { timeZoneName: 'short' }).formatToParts(at).find((part) => part.type === 'timeZoneName')?.value
  return short && short !== zone ? `${zone}, ${short}` : zone
}

const relative = new Intl.RelativeTimeFormat('en-GB', { numeric: 'auto' })

/** "5 minutes ago" for the last week, then a plain date. */
export function timeAgo(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return relative.format(-minutes, 'minute')
  if (minutes < 60 * 24) return relative.format(-Math.round(minutes / 60), 'hour')
  if (minutes < 60 * 24 * 7) return relative.format(-Math.round(minutes / 60 / 24), 'day')
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** The fields the API accepts for a copy of an item. The server gives it a new address. */
export const copyOf = (item: ContentItem) => ({
  type: item.type,
  title: `${item.title} (copy)`.slice(0, 200),
  slug: '',
  summary: item.summary,
  body: item.body,
  sections: item.sections,
  category_ids: item.categories.map((term) => term.id),
  tag_ids: item.tags.map((term) => term.id),
  image_url: item.image_url,
  image_alt: item.image_alt,
  media_url: item.media_url,
  location: item.location,
  event_date: item.event_date,
  is_sample: item.is_sample,
  sort_order: item.sort_order,
  seo_title: item.seo_title,
  seo_description: item.seo_description,
  status: 'draft' as const,
})
