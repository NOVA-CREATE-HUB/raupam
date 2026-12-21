import { formatDateTime, TYPE_NAMES } from '../../lib/content'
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

export const plural = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString('en-GB')} ${count === 1 ? one : many}`

/** The value a datetime-local input needs, in this browser's time zone. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

/** Null for an empty input, and for a date nobody can mean, such as one in the year 20275. */
export function fromLocalInput(value: string): string | null {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

/** The latest a date input takes. Without it, browsers accept years of five and six digits. */
export const LAST_DATE = '9999-12-31T23:59'

/** For example "Africa/Accra, GMT". Shown beside every time that people type in. */
export function timeZoneName(at = new Date()): string {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone.replaceAll('_', ' ')
  const short = new Intl.DateTimeFormat('en-GB', { timeZoneName: 'short' }).formatToParts(at).find((part) => part.type === 'timeZoneName')?.value
  return short && short !== zone ? `${zone}, ${short}` : zone
}

/** "16:08", or with its date when that was not today. */
export function clockTime(iso: string): string {
  const date = new Date(iso)
  const today = date.toDateString() === new Date().toDateString()
  return today ? date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : formatDateTime(iso)
}

/** Asked before something visitors can see leaves the site. */
export const TAKE_DOWN = {
  draft: { title: 'Take this off the site?', confirmLabel: 'Unpublish' },
  archived: { title: 'Archive this?', confirmLabel: 'Archive' },
} as const
export const TAKE_DOWN_EFFECT = 'Its page will stop working for visitors, and links to it in the menu and at the foot of the site are hidden until you publish it again.'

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
  // A copy is never the flagship: saving it as one would take the flag from the original.
  details: item.type === 'story' ? { ...item.details, flagship: false } : item.details,
  pillar_id: item.pillar_id ?? null,
  status: 'draft' as const,
})
