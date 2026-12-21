import { FileText, Play } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import type { LibraryCollection } from '../../../../backend/src/shared/kinds'
import { useWords } from '../../lib/settings'
import type { ContentItem } from '../../lib/types'
import { GalleryRows, WallSkeleton } from '../GalleryRows'
import { mediaKind } from '../ItemMedia'
import { LoadError, Notice, SampleTag } from '../SectionParts'
import { pathOf, type KindList } from '../work/data'
import { isVideo } from './LibraryViewer'

/** Films, field photographs or the mural, hung as a gallery wall. Each work opens over the wall. */
export function WallPanel({ collection, list, items, intro, empty }: { collection: LibraryCollection; list: KindList; items: ContentItem[]; intro: string; empty: string }) {
  const words = useWords()
  const { search } = useLocation()
  if (list.loading)
    return (
      <div className="frame">
        <WallSkeleton />
      </div>
    )
  if (list.error) return <LoadError error={list.error} retry={list.reload} />
  if (items.length === 0) return <Notice title={empty} />
  return (
    <div className="frame">
      {intro && <p className="mb-12 max-w-[40ch] font-display text-2xl leading-snug md:mb-16 md:text-3xl">{intro}</p>}
      <GalleryRows
        works={items.map((item) => ({
          key: item.id,
          url: item.image_url,
          alt: item.image_alt || item.title,
          cover: <Cover item={item} />,
          caption: <Caption item={item} />,
          wrap: (picture) => (
            <Link id={`work-${item.slug}`} to={pathOf(item) + (search || `?tab=${collection}`)} state={{ fromWall: true }} aria-label={words('library.open', { title: item.title })} className="relative block">
              {picture}
              <KindMark item={item} />
            </Link>
          ),
        }))}
      />
    </div>
  )
}

function Caption({ item }: { item: ContentItem }) {
  return (
    <>
      <p dir="auto" className="font-display text-2xl leading-tight">
        {item.title}
      </p>
      {(item.categories.length > 0 || item.is_sample) && (
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          {item.categories.map((category) => category.name).join(', ')}
          {item.is_sample && <SampleTag />}
        </p>
      )}
    </>
  )
}

/** Says what opens, on works that are more than a picture. */
function KindMark({ item }: { item: ContentItem }) {
  const words = useWords()
  const kind = mediaKind(item.media_url)
  if (!kind || kind === 'link') return null
  const video = isVideo(item)
  return (
    <span className="absolute bottom-0 left-0 flex items-center gap-2 bg-bg py-2 pr-4 pl-3 text-sm font-semibold text-ink">
      {video ? <Play aria-hidden size={15} strokeWidth={1.75} /> : <FileText aria-hidden size={15} strokeWidth={1.75} />}
      {video ? words('library.video') : words('library.document')}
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
