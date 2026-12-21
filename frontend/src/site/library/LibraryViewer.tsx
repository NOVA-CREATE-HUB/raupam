import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useEffect, useRef, type ReactNode, type TouchEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Markdown } from '../../components/Markdown'
import { Dialog } from '../../components/ui/Dialog'
import { useWords } from '../../lib/settings'
import type { ContentItem } from '../../lib/types'
import { useImageSizes } from '../GalleryImages'
import { ItemMedia, mediaKind } from '../ItemMedia'
import { SampleTag } from '../SectionParts'
import { pathOf } from '../work/data'

export const isVideo = (item: ContentItem) => ['embed', 'video'].includes(mediaKind(item.media_url) ?? '')

/** A work and what is written about it. Also what the CMS preview of a library item shows. */
export function Work({ item, children }: { item: ContentItem; children?: ReactNode }) {
  const words = useWords()
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-10">
      <Stage key={item.id} item={item} />
      <div className="flex flex-col gap-5 lg:justify-end">
        {item.summary && (
          <p dir="auto" className="text-lg">
            {item.summary}
          </p>
        )}
        {item.body && <Markdown className="text-sm text-muted">{item.body}</Markdown>}
        {item.categories.length > 0 && <p className="text-sm text-muted">{item.categories.map((category) => category.name).join(', ')}</p>}
        {item.tags.length > 0 && <p className="text-sm text-muted">{words('item.tagged', { tags: item.tags.map((tag) => tag.name).join(', ') })}</p>}
        {item.is_sample && (
          <p>
            <SampleTag />
          </p>
        )}
        {children}
      </div>
    </div>
  )
}

/** One work, as large as fits, with the works beside it a key or a swipe away. */
export function Viewer({ item, items, onClose }: { item: ContentItem; items: ContentItem[]; onClose: () => void }) {
  const words = useWords()
  const navigate = useNavigate()
  const { search, state } = useLocation()
  const at = Math.max(0, items.indexOf(item))
  const beside = (step: number) => items[(at + step + items.length) % items.length]!
  const go = (step: number) => navigate(pathOf(beside(step)) + search, { replace: true, state })
  const several = items.length > 1

  const latest = useRef(go)
  useEffect(() => {
    latest.current = go
  })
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
      <div {...swipe}>
        <Work item={item}>
          {several && (
            <div className="flex items-center gap-2 border-t pt-4">
              <Step label={words('library.previous', { title: beside(-1).title })} onClick={() => go(-1)}>
                <ArrowLeft size={20} strokeWidth={1.5} />
              </Step>
              <Step label={words('library.next', { title: beside(1).title })} onClick={() => go(1)}>
                <ArrowRight size={20} strokeWidth={1.5} />
              </Step>
              <p aria-live="polite" className="ml-auto text-sm text-muted tabular-nums">
                <span className="sr-only">{item.title}, </span>
                {words('library.position', { at: at + 1, total: items.length })}
              </p>
            </div>
          )}
        </Work>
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
  if (isVideo(item)) return <ItemMedia item={item} className="max-h-[calc(100dvh-11rem)]" />
  return (
    <div className="flex min-h-0 flex-col gap-4">
      {item.image_url && (
        <div aria-busy={!ready} className={`grid place-items-center [--tallest:62dvh] lg:[--tallest:min(50rem,calc(100dvh-11rem))] ${ready ? '' : 'min-h-[42dvh]'}`}>
          {size && (
            <img src={item.image_url} alt={item.image_alt} width={size.width} height={size.height} className="h-auto" style={{ width: `min(100%, ${Math.round(size.width * 1.5)}px, calc(var(--tallest) * ${(size.width / size.height).toFixed(4)}))` }} />
          )}
          {ready && !size && !failed && <img src={item.image_url} alt={item.image_alt} className="max-h-(--tallest) max-w-full" />}
          {failed && <p className="text-sm text-muted">{item.image_alt}</p>}
        </div>
      )}
      {kind && <ItemMedia item={item} />}
    </div>
  )
}
