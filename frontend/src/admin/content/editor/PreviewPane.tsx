import { ArrowUpRight, Monitor, Smartphone } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useWatch, type Control } from 'react-hook-form'
import { useTheme } from '../../../lib/theme'
import type { ContentItem } from '../../../lib/types'
import { PREVIEW_ITEM, PREVIEW_READY, type PreviewMessage } from './previewChannel'
import { toPreview, type Values } from './values'

const DEVICES = [
  { name: 'Phone', width: 390, icon: Smartphone },
  { name: 'Desktop', width: 1280, icon: Monitor },
] as const

/**
 * The real public page in a frame, fed with what is being typed. A frame gives it its own width,
 * so phone and desktop layouts are both true, and keeps the CMS styles out.
 */
export function PreviewPane({ control, saved }: { control: Control<Values>; saved: ContentItem | undefined }) {
  const values = useWatch({ control }) as Values
  const { dark } = useTheme()
  const frame = useRef<HTMLIFrameElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const [device, setDevice] = useState<(typeof DEVICES)[number]>(() => DEVICES[window.innerWidth < 768 ? 0 : 1])
  const [size, setSize] = useState({ width: 0, height: 0 })

  const post = useCallback(() => {
    const message: PreviewMessage = { kind: PREVIEW_ITEM, item: toPreview(values, saved), dark }
    frame.current?.contentWindow?.postMessage(message, window.location.origin)
  }, [values, saved, dark])

  useEffect(() => {
    const timer = setTimeout(post, 120)
    const onMessage = (event: MessageEvent) => {
      if (event.source === frame.current?.contentWindow && event.origin === window.location.origin && event.data === PREVIEW_READY) post()
    }
    window.addEventListener('message', onMessage)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('message', onMessage)
    }
  }, [post])

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry!.contentRect.width, height: entry!.contentRect.height }))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])

  const scale = Math.min(1, size.width / device.width)

  return (
    <section aria-label="Live preview" className="sticky top-(--editor-bar) flex h-[calc(100dvh-var(--editor-bar)-1rem)] min-h-96 flex-col overflow-hidden rounded-lg bg-surface shadow-soft">
      <div className="flex items-center gap-1 border-b px-2 py-1">
        {DEVICES.map((option) => (
          <button
            key={option.name}
            type="button"
            aria-pressed={device === option}
            onClick={() => setDevice(option)}
            className="inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-semibold text-muted transition-colors hover:text-ink focus-visible:-outline-offset-2 aria-pressed:text-ink aria-pressed:underline aria-pressed:decoration-accent aria-pressed:decoration-2 aria-pressed:underline-offset-8"
          >
            <option.icon size={17} aria-hidden />
            {option.name}
          </button>
        ))}
        {saved && (
          <a href={`/preview/${saved.id}`} target="_blank" rel="noopener" className="ml-auto inline-flex min-h-11 whitespace-nowrap items-center gap-1.5 rounded-md px-3 text-sm text-muted hover:text-ink focus-visible:-outline-offset-2">
            Saved version
            <ArrowUpRight size={16} aria-hidden />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        )}
      </div>
      <div ref={box} className="relative flex-1 overflow-hidden bg-bg">
        <iframe
          ref={frame}
          src="/preview/unsaved?embed"
          title="How this will look on the site"
          className="absolute top-0 origin-top-left"
          style={{
            width: device.width,
            height: size.height / (scale || 1),
            left: Math.max(0, (size.width - device.width * scale) / 2),
            transform: `scale(${scale})`,
          }}
        />
      </div>
    </section>
  )
}
