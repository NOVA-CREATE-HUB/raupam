import { ArrowUpRight, X } from 'lucide-react'
import { pathOf } from '../../lib/content'
import type { ContentItem } from '../../lib/types'

/** Stays on the page after publishing, so the way to the live page does not vanish with the toast. */
export function LiveNotice({ item, onClose }: { item: ContentItem; onClose: () => void }) {
  return (
    <div role="status" className="mb-5 flex items-center gap-4 rounded-lg bg-good-fill py-1.5 pr-1.5 pl-5 text-sm text-good">
      <p className="flex-1">
        <span className="font-semibold">“{item.title}”</span> is live.{' '}
        <a href={pathOf(item)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 font-semibold underline underline-offset-4">
          View on site
          <ArrowUpRight size={16} aria-hidden />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </p>
      <button type="button" onClick={onClose} aria-label="Dismiss" className="grid size-11 shrink-0 place-items-center rounded-md">
        <X size={16} />
      </button>
    </div>
  )
}
