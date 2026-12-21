import { Check } from 'lucide-react'
import { useState } from 'react'
import type { Media } from '../../lib/types'
import { Pagination } from '../ui'
import { fileName, KIND_NAMES } from './files'
import { Preview } from './Preview'

const PAGE = 48

export function MediaGrid({ items, onOpen, selectedUrl, verb }: { items: Media[]; onOpen: (media: Media) => void; selectedUrl?: string; verb: string }) {
  const [offset, setOffset] = useState(0)
  const start = offset < items.length ? offset : 0
  return (
    <>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
        {items.slice(start, start + PAGE).map((media) => (
          <li key={media.id}>
            <button
              type="button"
              onClick={() => onOpen(media)}
              aria-current={selectedUrl === media.url || undefined}
              className="group block w-full text-left"
            >
              <span className="relative block">
                <Preview url={media.url} kind={media.kind} className="aspect-square w-full rounded-lg p-3 shadow-soft transition-transform duration-300 group-hover:-translate-y-1" />
                {selectedUrl === media.url && (
                  <span className="absolute top-2 right-2 grid size-7 place-items-center rounded-full bg-button text-on-button">
                    <Check size={16} />
                  </span>
                )}
              </span>
              <span className="mt-2.5 block truncate text-sm font-medium">
                <span className="sr-only">{verb} </span>
                {fileName(media)}
              </span>
              <span className="block truncate text-xs text-muted">
                {[media.kind === 'image' && media.width ? `${media.width} × ${media.height}` : KIND_NAMES[media.kind].one, media.folder].filter(Boolean).join(', ')}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Pagination offset={start} limit={PAGE} count={items.length} onChange={setOffset} />
    </>
  )
}
