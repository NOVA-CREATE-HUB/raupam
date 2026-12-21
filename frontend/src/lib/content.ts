import type { ContentItem, ContentType } from './types'

const FOLDERS: Record<ContentType, string> = { initiative: '/initiatives/', story: '/updates/', gallery: '/gallery/', page: '/' }

/** Public address of an item. Must match pathOf in backend/src/site.ts. */
export const pathOf = ({ type, slug }: Pick<ContentItem, 'type' | 'slug'>) => FOLDERS[type] + slug

export const TYPE_NAMES: Record<ContentType, { one: string; many: string }> = {
  initiative: { one: 'Initiative', many: 'Initiatives' },
  story: { one: 'Update', many: 'Updates' },
  gallery: { one: 'Gallery item', many: 'Gallery' },
  page: { one: 'Page', many: 'Pages' },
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
