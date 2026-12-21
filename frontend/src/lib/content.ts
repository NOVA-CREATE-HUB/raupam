import { itemPath, KINDS } from '../../../backend/src/shared/kinds'
import type { useWords } from './settings'
import type { ContentItem, ContentType } from './types'

/** Public address of an item. Must match pathOf in backend/src/site.ts. */
export const pathOf = ({ type, slug }: Pick<ContentItem, 'type' | 'slug'>) => itemPath(type, slug)

export const TYPE_NAMES: Record<ContentType, { one: string; many: string }> = KINDS

/** Files are served beside the pages, but the router knows nothing of them. */
const isFile = (href: string) => /^\/(uploads|images|api)\//.test(href)

/** Whether an address belongs to one of the site's own pages, which open without loading the site again. */
export const isPage = (href: string) => /^\/(?!\/)/.test(href) && !isFile(href)

/** Other sites open in a new tab. Mail, telephone and files on this site do not. */
export const linkTarget = (href: string) => (/^https?:/.test(href) ? { target: '_blank', rel: 'noreferrer' } : {})

/**
 * When something takes place. Events are in Ghana, so the hour is always the one on the clocks there,
 * wherever it is read. `words` gives the sentence around it.
 */
export const formatEvent = (iso: string, words: ReturnType<typeof useWords>) => {
  const at = new Date(iso)
  const day = at.toLocaleDateString('en-GB', { timeZone: 'Africa/Accra', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const time = at.toLocaleTimeString('en-GB', { timeZone: 'Africa/Accra', hour: '2-digit', minute: '2-digit' })
  return words('item.event_time', { date: day, time })
}

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** Turns a YouTube or Vimeo link, in any of the forms their Share buttons give, into its privacy-friendly embed address, or returns null. */
export function embedUrl(url: string): string | null {
  if (!URL.canParse(url)) return null
  const { protocol, hostname, pathname, searchParams } = new URL(url)
  if (protocol !== 'https:') return null
  const host = hostname.replace(/^(www|m|music)\./, '')
  if (host === 'youtu.be' || host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const path = host === 'youtu.be' ? pathname.slice(1) : pathname.replace(/^\/(shorts|live|embed)\//, '')
    const id = pathname === '/watch' ? (searchParams.get('v') ?? '') : path
    return /^[\w-]{11}\/?$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id.slice(0, 11)}` : null
  }
  if (host !== 'vimeo.com' && host !== 'player.vimeo.com') return null
  // An unlisted film needs the code that follows its number.
  const [, id, code] = pathname.match(/^\/(?:video\/|channels\/[^/]+\/)?(\d+)(?:\/(\w+))?\/?$/) ?? []
  const hash = code ?? searchParams.get('h')
  return id ? `https://player.vimeo.com/video/${id}${hash ? `?h=${encodeURIComponent(hash)}` : ''}` : null
}

/** The order the API gives visitors: featured first, then by order number, then the newest. An item that is not live yet counts as published now. */
export function bySiteOrder(a: ContentItem, b: ContentItem) {
  const time = (item: ContentItem) => (item.published_at ? Date.parse(item.published_at) : Infinity)
  return Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order || (time(a) === time(b) ? 0 : time(b) - time(a)) || (a.id < b.id ? -1 : 1)
}
