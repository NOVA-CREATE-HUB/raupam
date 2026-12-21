import { ArrowUpRight, Download, Play } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useCookieChoice } from '../lib/consent'
import { embedUrl } from '../lib/content'
import { useSettings, useWords } from '../lib/settings'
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

/** A YouTube or Vimeo player sets that site's own cookies, so it waits for the visitor's word. */
function OutsideVideo({ url, title, image, className }: { url: string; title: string; image: string; className: string }) {
  const words = useWords()
  const { features } = useSettings().settings
  const choice = useCookieChoice()
  const { pathname } = useLocation()
  const [played, setPlayed] = useState(false)
  const src = embedUrl(url)!
  const allowed = played || choice === 'all' || !features.cookie_banner || pathname.startsWith('/preview/')
  if (allowed)
    return (
      <iframe
        src={played && choice !== 'all' ? `${src}${src.includes('?') ? '&' : '?'}autoplay=1` : src}
        title={`Video: ${title}`}
        loading="lazy"
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
        referrerPolicy="strict-origin-when-cross-origin"
        className={`aspect-video w-full bg-ink ${className}`}
      />
    )
  const host = /vimeo/.test(src) ? 'Vimeo' : 'YouTube'
  return (
    <div className={`relative isolate flex aspect-video w-full items-center justify-center overflow-hidden bg-ink p-6 text-center text-bg ${className}`}>
      {image && <img src={image} alt="" loading="lazy" className="absolute inset-0 -z-10 size-full object-cover opacity-35" />}
      <div className="max-w-md">
        <button
          type="button"
          onClick={() => setPlayed(true)}
          className="mx-auto flex min-h-11 items-center gap-3 bg-button px-6 py-3 text-sm font-semibold text-on-button transition-colors duration-300 hover:bg-bg hover:text-ink"
        >
          <Play size={18} aria-hidden="true" />
          {words('cookies.video_button')}
          <span className="sr-only">: {title}</span>
        </button>
        <p className="mt-4 text-xs leading-relaxed text-bg/80">{words('cookies.video_note', { host })}</p>
      </div>
    </div>
  )
}

/** The video, document or link attached to an item. */
export function ItemMedia({ item, className = '' }: { item: Pick<ContentItem, 'media_url' | 'title' | 'image_url'>; className?: string }) {
  const { media_url: url, title } = item
  const words = useWords()
  const kind = mediaKind(url)
  if (kind === 'embed') return <OutsideVideo url={url} title={title} image={item.image_url} className={className} />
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
