import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import { Reveal } from '../components/Reveal'
import { formatDate, pathOf } from '../lib/content'
import type { ContentItem } from '../lib/types'
import { useSettings, useWords } from '../lib/settings'
import { usePageMeta } from '../lib/usePageMeta'
import { useImageSizes, useNear } from './GalleryImages'
import { Blank, CollectionBody, FilterNav, SampleTag, SectionHead, useCollection } from './SectionParts'

const loadBoard = () => import('../effects/SplitFlap')
const SplitFlap = lazy(() => loadBoard().then((module) => ({ default: module.SplitFlap })))

const published = (item: ContentItem) => item.published_at ?? item.created_at

export default function UpdatesPage() {
  const words = useWords()
  usePageMeta(words('updates.title'), words('updates.description'))
  const { split_flap } = useSettings().settings.features
  // Asked for now, so that it is here by the time the list is.
  if (split_flap) void loadBoard()
  const collection = useCollection('story')
  const newestFirst = (items: ContentItem[]) => [...items].sort((a, b) => published(b).localeCompare(published(a)))
  const { loading } = collection
  const latest = newestFirst(collection.all).slice(0, 5)
  // Without the board the newest update stands on its own above the others, rather than twice.
  const lead = split_flap || collection.chosen ? undefined : latest[0]

  return (
    <div className="pb-24 md:pb-36">
      <SectionHead title={words('updates.title')}>{words('updates.intro')}</SectionHead>
      {!loading && split_flap && latest.length > 0 && <Board items={latest} />}
      {!loading && lead && <Lead item={lead} />}
      <div className="frame mt-12 mb-6 min-h-11 md:mt-16">
        {!loading && <FilterNav collection={collection} label="Filter updates by category" />}
      </div>
      <CollectionBody collection={collection} empty={words('updates.empty')} skeleton={<Skeleton />}>
        <ol className="frame">
          {newestFirst(collection.items).filter((item) => item !== lead).map((item, i) => (
            <Row key={item.id} item={item} pictured={i % 3 !== 1 && Boolean(item.image_url)} />
          ))}
        </ol>
      </CollectionBody>
    </div>
  )
}

/** A station board that turns through the newest titles, with a link to whichever one is showing. */
function Board({ items }: { items: ContentItem[] }) {
  const [index, setIndex] = useState(0)
  const words = useWords()
  const shown = items[index] ?? items[0]!
  return (
    <section aria-label="Latest updates" className="frame flex flex-col gap-4 pt-4">
      <Suspense fallback={<div className="min-h-48" />}>
        <SplitFlap lines={items.map((item) => item.title)} onIndex={setIndex} className="w-full" />
      </Suspense>
      <Link to={pathOf(shown)} className="inline-flex min-h-11 flex-wrap items-center gap-x-6 gap-y-1 self-start">
        <span className="font-semibold underline decoration-accent underline-offset-8">
          {words('updates.read')}
          <span className="sr-only">: {shown.title}</span>
        </span>
        <span className="text-sm text-muted">{formatDate(published(shown))}</span>
      </Link>
    </section>
  )
}

/** The newest update, set large. */
function Lead({ item }: { item: ContentItem }) {
  const words = useWords()
  return (
    <div className="frame">
      <Link to={pathOf(item)} className="group block border-t border-gold pt-8 md:pt-12">
        <p className="flex items-center gap-4 text-sm text-muted">
          <time dateTime={published(item)}>{formatDate(published(item))}</time>
          {item.is_sample && <SampleTag />}
        </p>
        <h2 dir="auto" className="mt-5 max-w-[18ch] text-[clamp(3rem,8vw,9rem)] leading-[0.9] tracking-[-0.02em] wrap-anywhere">{item.title}</h2>
        {item.summary && <p dir="auto" className="mt-6 max-w-[52ch] text-lg text-muted">{item.summary}</p>}
        <span className="mt-6 inline-flex min-h-11 items-center font-semibold underline decoration-accent underline-offset-8">{words('updates.read')}</span>
      </Link>
    </div>
  )
}

function Row({ item, pictured }: { item: ContentItem; pictured: boolean }) {
  const [ref, near] = useNear<HTMLLIElement>()
  const { ready, frameOf } = useImageSizes([item.image_url], near && pictured)
  const size = pictured ? frameOf(item.image_url) : null
  return (
    <li ref={ref} className="border-b last:border-b-0">
      <Reveal>
        <Link to={pathOf(item)} className="group grid grid-cols-1 gap-x-12 gap-y-4 py-10 md:grid-cols-12 md:py-14">
          <p className="flex items-center gap-4 self-start text-sm text-muted md:col-span-2 md:flex-col md:items-start md:pt-3">
            <time dateTime={published(item)}>{formatDate(published(item))}</time>
            {item.is_sample && <SampleTag />}
          </p>
          <div className={size ? 'md:col-span-6' : 'md:col-span-8'}>
            <h2 className={`leading-[0.98] ${size ? 'text-4xl md:text-6xl' : 'text-4xl md:text-7xl'}`}>
              <span dir="auto" className="underline decoration-transparent decoration-1 underline-offset-[0.12em] transition-colors duration-500 group-hover:decoration-accent">{item.title}</span>
            </h2>
            <p dir="auto" className="mt-5 max-w-[52ch] text-lg text-muted">{item.summary}</p>
            {item.categories.length > 0 && <p className="mt-5 text-sm font-semibold">{item.categories.map((category) => category.name).join(', ')}</p>}
          </div>
          {size && (
            <div className="overflow-hidden self-start bg-line/60 max-md:order-first max-md:max-w-72 md:col-span-3 md:col-start-10" style={{ aspectRatio: `${size.width} / ${size.height}` }}>
              {near && ready && <img src={item.image_url} alt={item.image_alt} className="size-full object-cover transition-transform duration-1000 ease-out group-hover:scale-[1.025]" />}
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
