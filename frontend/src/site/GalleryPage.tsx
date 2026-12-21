import { ArrowLeft, ArrowRight, FileText, Play } from 'lucide-react'
import { useEffect, useRef, type ReactNode, type TouchEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Dialog } from '../components/ui/Dialog'
import { Markdown } from '../components/Markdown'
import { pathOf } from '../lib/content'
import type { ContentItem } from '../lib/types'
import { useWords } from '../lib/settings'
import { useApi } from '../lib/useApi'
import { usePageMeta } from '../lib/usePageMeta'
import { GalleryRows, WallSkeleton } from './GalleryRows'
import { useImageSizes } from './GalleryImages'
import { ItemMedia, mediaKind } from './ItemMedia'
import NotFoundPage from './NotFoundPage'
import { CollectionBody, FilterNav, LoadError, SampleTag, SectionHead, useCollection } from './SectionParts'

export default function GalleryPage() {
  const { slug } = useParams()
  const words = useWords()
  const { search, state } = useLocation()
  const navigate = useNavigate()
  const collection = useCollection('gallery')
  const { items, all, loading, error } = collection
  const listed = all.find((item) => item.slug === slug)
  // The list has a limit, so an older work is asked for by name.
  const older = useApi<ContentItem>(slug && !listed && !loading && !error ? `/content/${encodeURIComponent(slug)}` : null)
  const open = listed ?? (older.data?.type === 'gallery' ? older.data : undefined)
  // A shared link may point outside the chosen category, and should still open.
  const wall = !open || items.includes(open) ? items : listed ? all : [open]

  usePageMeta(open?.title ?? words('gallery.title'), open ? open.seo_description || open.summary : words('gallery.description'), open?.seo_title)
  useReturn(slug)

  if (slug && !open && (older.error || older.data)) return older.error && older.error.status !== 404 ? <LoadError error={older.error} retry={older.reload} /> : <NotFoundPage />

  const close = () => (state?.fromWall ? navigate(-1) : navigate(`/gallery${search}`, { replace: true }))

  return (
    <div className="pb-24 md:pb-36">
      <SectionHead title={words('gallery.title')}>{words('gallery.intro')}</SectionHead>
      <div className="frame mb-10 min-h-11 md:mb-14">
        {!loading && <FilterNav collection={collection} label="Filter the gallery by category" />}
      </div>
      <CollectionBody
        collection={collection}
        empty={words('gallery.empty')}
        skeleton={
          <div className="frame">
            <WallSkeleton />
          </div>
        }
      >
        <div className="frame">
          <GalleryRows
            works={items.map((item) => ({
              key: item.id,
              url: item.image_url,
              alt: item.image_alt || item.title,
              cover: <Cover item={item} />,
              caption: <Caption item={item} />,
              wrap: (picture) => (
                <Link id={`work-${item.slug}`} to={pathOf(item) + search} state={{ fromWall: true }} aria-label={`Open ${item.title}`} className="relative block">
                  {picture}
                  <KindMark item={item} />
                </Link>
              ),
            }))}
          />
        </div>
      </CollectionBody>
      {open && <Viewer item={open} items={wall} onClose={close} />}
    </div>
  )
}

/**
 * Opening and closing a work changes the address, which scrolls the site to the top. This puts
 * the wall back where it was, and returns the keyboard to the work seen last.
 */
function useReturn(slug: string | undefined) {
  const position = useRef(0)
  const seen = useRef<string | undefined>(undefined)
  useEffect(() => {
    const remember = () => {
      position.current = window.scrollY
    }
    window.addEventListener('scroll', remember, { passive: true })
    return () => window.removeEventListener('scroll', remember)
  }, [])
  useEffect(() => {
    window.scrollTo({ top: position.current, behavior: 'instant' })
    if (!slug && seen.current) document.getElementById(`work-${seen.current}`)?.focus({ preventScroll: true })
    seen.current = slug
  }, [slug])
}

function Caption({ item }: { item: ContentItem }) {
  return (
    <>
      <p dir="auto" className="font-display text-2xl leading-tight">{item.title}</p>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
        {item.categories.map((category) => category.name).join(', ')}
        {item.is_sample && <SampleTag />}
      </p>
    </>
  )
}

const isVideo = (item: ContentItem) => ['embed', 'video'].includes(mediaKind(item.media_url) ?? '')

/** Says what opens, on works that are more than a picture. */
function KindMark({ item }: { item: ContentItem }) {
  const kind = mediaKind(item.media_url)
  if (!kind || kind === 'link') return null
  return (
    <span className="absolute bottom-0 left-0 flex items-center gap-2 bg-bg py-2 pr-4 pl-3 text-sm font-semibold text-ink">
      {isVideo(item) ? <Play size={15} strokeWidth={1.75} /> : <FileText size={15} strokeWidth={1.75} />}
      {isVideo(item) ? 'Video' : 'Document'}
    </span>
  )
}

function Cover({ item }: { item: ContentItem }) {
  return (
    <span className="dark flex size-full items-start bg-surface p-6 text-ink md:p-8">
      <span className="font-display text-3xl leading-none text-balance">{item.title}</span>
    </span>
  )
}

function Viewer({ item, items, onClose }: { item: ContentItem; items: ContentItem[]; onClose: () => void }) {
  const navigate = useNavigate()
  const { search, state } = useLocation()
  const at = items.indexOf(item)
  const beside = (step: number) => items[(at + step + items.length) % items.length]!
  const go = (step: number) => navigate(pathOf(beside(step)) + search, { replace: true, state })
  const several = items.length > 1

  const latest = useRef(go)
  latest.current = go
  useEffect(() => {
    if (!several) return
    const onKey = (event: KeyboardEvent) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
      // In a video the arrow keys already move through time.
      if (!step || event.target instanceof HTMLVideoElement || event.altKey || event.metaKey || event.ctrlKey) return
      event.preventDefault()
      latest.current(step)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [several])

  const start = useRef<{ x: number; y: number } | null>(null)
  const swipe = {
    onTouchStart: ({ touches }: TouchEvent) => {
      start.current = touches.length === 1 ? { x: touches[0]!.clientX, y: touches[0]!.clientY } : null
    },
    onTouchEnd: ({ changedTouches }: TouchEvent) => {
      if (!start.current || !several) return
      const x = changedTouches[0]!.clientX - start.current.x
      const y = changedTouches[0]!.clientY - start.current.y
      if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y) * 1.5) go(x < 0 ? 1 : -1)
    },
  }

  return (
    <Dialog open onClose={onClose} title={item.title} shape="wide">
      <div {...swipe} className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-10">
        <Stage key={item.id} item={item} />
        <div className="flex flex-col gap-5 lg:justify-end">
          {item.summary && <p dir="auto" className="text-lg">{item.summary}</p>}
          {item.body && <Markdown className="text-sm text-muted">{item.body}</Markdown>}
          {item.categories.length > 0 && <p className="text-sm text-muted">{item.categories.map((category) => category.name).join(', ')}</p>}
          {item.is_sample && (
            <p>
              <SampleTag />
            </p>
          )}
          {several && (
            <div className="flex items-center gap-2 border-t pt-4">
              <Step label={`Previous: ${beside(-1).title}`} onClick={() => go(-1)}>
                <ArrowLeft size={20} strokeWidth={1.5} />
              </Step>
              <Step label={`Next: ${beside(1).title}`} onClick={() => go(1)}>
                <ArrowRight size={20} strokeWidth={1.5} />
              </Step>
              <p aria-live="polite" className="ml-auto text-sm text-muted tabular-nums">
                <span className="sr-only">{item.title}, </span>
                {at + 1} of {items.length}
              </p>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  )
}

function Step({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} className="grid size-12 place-items-center border border-ink transition-colors duration-300 hover:bg-ink hover:text-bg">
      {children}
    </button>
  )
}

/** The work itself, as large as fits. Small pictures are not enlarged until they blur. */
function Stage({ item }: { item: ContentItem }) {
  const { ready, sizeOf, frameOf } = useImageSizes([item.image_url])
  const size = sizeOf(item.image_url)
  const failed = !frameOf(item.image_url)
  const kind = mediaKind(item.media_url)
  if (isVideo(item))
    return (
      <ItemMedia item={item} className="max-h-[calc(100dvh-11rem)]" />
    )
  return (
    <div className="flex min-h-0 flex-col gap-4">
      {item.image_url && (
        <div aria-busy={!ready} className={`grid place-items-center [--tallest:62dvh] lg:[--tallest:min(50rem,calc(100dvh-11rem))] ${ready ? '' : 'min-h-[42dvh]'}`}>
          {size && (
            <img src={item.image_url} alt={item.image_alt} width={size.width} height={size.height} className="h-auto" style={{ width: `min(100%, ${Math.round(size.width * 1.5)}px, calc(var(--tallest) * ${(size.width / size.height).toFixed(4)}))` }} />
          )}
          {ready && !size && !failed && <img src={item.image_url} alt={item.image_alt} className="max-h-(--tallest) max-w-full" />}
          {failed && <p className="text-sm text-muted">This picture did not load. {item.image_alt}</p>}
        </div>
      )}
      {kind && <ItemMedia item={item} />}
    </div>
  )
}
