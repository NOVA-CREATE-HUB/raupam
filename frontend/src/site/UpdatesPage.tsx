import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Reveal } from '../components/Reveal'
import { SplitFlap } from '../effects/SplitFlap'
import { formatDate, pathOf } from '../lib/content'
import type { ContentItem } from '../lib/types'
import { usePageMeta } from '../lib/usePageMeta'
import { useImageSizes, type Size } from './GalleryImages'
import { Blank, CollectionBody, FilterNav, SampleTag, SectionHead, useCollection } from './SectionParts'

const published = (item: ContentItem) => item.published_at ?? item.created_at

export default function UpdatesPage() {
  usePageMeta('Updates', 'News and notes from RAU-PAM, newest first.')
  const collection = useCollection('story')
  const newestFirst = (items: ContentItem[]) => [...items].sort((a, b) => published(b).localeCompare(published(a)))
  const { ready, sizeOf } = useImageSizes(collection.all.map((item) => item.image_url))
  // The board and filters wait for the pictures too, so that everything settles in one step.
  const loading = collection.loading || !ready
  const latest = newestFirst(collection.all).slice(0, 5)

  return (
    <div className="pb-24 md:pb-36">
      <SectionHead title="Updates">News, notes and things worth a second look, newest first.</SectionHead>
      {!loading && latest.length > 0 && <Board items={latest} />}
      <div className="frame mt-12 mb-6 min-h-11 md:mt-16">
        {!loading && <FilterNav collection={collection} label="Filter updates by category" />}
      </div>
      <CollectionBody collection={{ ...collection, loading }} empty="No updates yet. The first will appear here." skeleton={<Skeleton />}>
        <ol className="frame">
          {newestFirst(collection.items).map((item, i) => (
            <Row key={item.id} item={item} size={i % 3 === 1 ? null : sizeOf(item.image_url)} />
          ))}
        </ol>
      </CollectionBody>
    </div>
  )
}

/** A station board that turns through the newest titles, with a link to whichever one is showing. */
function Board({ items }: { items: ContentItem[] }) {
  const [index, setIndex] = useState(0)
  const shown = items[index] ?? items[0]!
  return (
    <section aria-label="Latest updates" className="frame flex flex-col gap-4 pt-4">
      <SplitFlap lines={items.map((item) => item.title)} onIndex={setIndex} className="w-full" />
      <Link to={pathOf(shown)} aria-label={`Read this update: ${shown.title}`} className="inline-flex min-h-11 flex-wrap items-center gap-x-6 gap-y-1 self-start">
        <span className="font-semibold underline decoration-accent underline-offset-8">Read this update</span>
        <span className="text-sm text-muted">{formatDate(published(shown))}</span>
      </Link>
    </section>
  )
}

function Row({ item, size }: { item: ContentItem; size: Size | null }) {
  return (
    <li className="border-b last:border-b-0">
      <Reveal>
        <Link to={pathOf(item)} className="group grid gap-x-12 gap-y-4 py-10 md:grid-cols-12 md:py-14">
          <p className="flex items-center gap-4 self-start text-sm text-muted md:col-span-2 md:flex-col md:items-start md:pt-3">
            <time dateTime={published(item)}>{formatDate(published(item))}</time>
            {item.is_sample && <SampleTag />}
          </p>
          <div className={size ? 'md:col-span-6' : 'md:col-span-8'}>
            <h2 className={`leading-[0.98] ${size ? 'text-4xl md:text-6xl' : 'text-4xl md:text-7xl'}`}>
              <span className="underline decoration-transparent decoration-1 underline-offset-[0.12em] transition-colors duration-500 group-hover:decoration-accent">{item.title}</span>
            </h2>
            <p className="mt-5 max-w-[52ch] text-lg text-muted">{item.summary}</p>
            {item.categories.length > 0 && <p className="mt-5 text-sm font-semibold">{item.categories.map((category) => category.name).join(', ')}</p>}
          </div>
          {size && (
            <div className="overflow-hidden self-start max-md:order-first max-md:max-w-72 md:col-span-3 md:col-start-10" style={{ aspectRatio: `${size.width} / ${size.height}` }}>
              <img src={item.image_url} alt={item.image_alt} className="size-full object-cover transition-transform duration-1000 ease-out group-hover:scale-[1.025]" />
            </div>
          )}
        </Link>
      </Reveal>
    </li>
  )
}

function Skeleton() {
  return (
    <div className="frame min-h-dvh">
      {[0, 1, 2].map((n) => (
        <div key={n} className="grid gap-x-12 gap-y-4 border-b py-14 md:grid-cols-12">
          <Blank className="h-5 w-28 md:col-span-2" />
          <div className="md:col-span-7">
            <Blank className="h-14" />
            <Blank className="mt-5 h-5 w-3/4" />
          </div>
        </div>
      ))}
    </div>
  )
}
