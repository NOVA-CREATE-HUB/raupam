import { itemPath, KINDS } from '../../../backend/src/shared/kinds'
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
 * wherever it is read.
 */
export const formatEvent = (iso: string) => {
  const at = new Date(iso)
  const day = at.toLocaleDateString('en-GB', { timeZone: 'Africa/Accra', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const time = at.toLocaleTimeString('en-GB', { timeZone: 'Africa/Accra', hour: '2-digit', minute: '2-digit' })
  return `${day}, ${time} in Accra (GMT)`
}

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** Turns a YouTube or Vimeo link into its privacy-friendly embed address, or returns null. */
export function embedUrl(url: string): string | null {
  const youtube = url.match(/^https:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/)
  if (youtube) return `https://www.youtube-nocookie.com/embed/${youtube[1]}`
  const vimeo = url.match(/^https:\/\/(?:www\.)?vimeo\.com\/(\d+)/)
  return vimeo ? `https://player.vimeo.com/video/${vimeo[1]}` : null
}

/** The order the API gives visitors: featured first, then by order number, then the newest. An item that is not live yet counts as published now. */
export function bySiteOrder(a: ContentItem, b: ContentItem) {
  const time = (item: ContentItem) => (item.published_at ? Date.parse(item.published_at) : Date.now())
  return Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order || time(b) - time(a) || (a.id < b.id ? -1 : 1)
}
