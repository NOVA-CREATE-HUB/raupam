import { ArrowUpRight, Download } from 'lucide-react'
import { embedUrl } from '../lib/content'
import { useWords } from '../lib/settings'
import type { ContentItem } from '../lib/types'

export type MediaKind = 'embed' | 'video' | 'document' | 'link'

const hostOf = (url: string) => (URL.canParse(url, window.location.origin) ? new URL(url, window.location.origin).hostname : '')

/** The document's own name. Files uploaded in the CMS are stored under a code, which tells nobody anything. */
function fileName(url: string) {
  const name = new URL(url, window.location.origin).pathname.split('/').pop() ?? ''
  if (/^[0-9a-f-]{32,}\.pdf$/i.test(name)) return ''
  try {
    return decodeURIComponent(name)
  } catch {
    return name
  }
}

export function mediaKind(url: string): MediaKind | null {
  // A half-written address such as "https://" has nothing to show.
  if (!url || !hostOf(url)) return null
  if (embedUrl(url)) return 'embed'
  const path = url.split(/[?#]/)[0] ?? ''
  if (/\.(mp4|webm)$/i.test(path)) return 'video'
  return /\.pdf$/i.test(path) ? 'document' : 'link'
}

/** The video, document or link attached to an item. */
export function ItemMedia({ item, className = '' }: { item: Pick<ContentItem, 'media_url' | 'title' | 'image_url'>; className?: string }) {
  const { media_url: url, title } = item
  const words = useWords()
  const kind = mediaKind(url)
  if (kind === 'embed')
    return (
      <iframe
        src={embedUrl(url)!}
        title={`Video: ${title}`}
        loading="lazy"
        allow="fullscreen; picture-in-picture; encrypted-media"
        referrerPolicy="strict-origin-when-cross-origin"
        className={`aspect-video w-full bg-ink ${className}`}
      />
    )
  if (kind === 'video')
    return (
      <video src={url} controls playsInline preload="metadata" poster={item.image_url || undefined} aria-label={title} className={`w-full bg-ink ${className}`} />
    )
  if (kind === 'document' || kind === 'link') {
    const Icon = kind === 'document' ? Download : ArrowUpRight
    return (
      <a
        href={url}
        {...(kind === 'document' ? { download: '' } : {})}
        target="_blank"
        rel="noreferrer"
        className={`group flex min-h-16 items-center justify-between gap-6 border-y py-4 ${className}`}
      >
        <span className="font-display text-2xl underline decoration-transparent underline-offset-8 transition-colors duration-300 group-hover:decoration-accent">
          {kind === 'document' ? words('item.document') : words('item.link')}
        </span>
        <span className="flex items-center gap-3 text-sm text-muted">
          <span className="wrap-anywhere">{kind === 'document' ? fileName(url) || 'PDF' : hostOf(url)}</span>
          <Icon size={20} strokeWidth={1.5} className="text-accent" />
        </span>
      </a>
    )
  }
  return null
}
