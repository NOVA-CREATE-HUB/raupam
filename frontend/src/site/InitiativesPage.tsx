import { Link } from 'react-router-dom'
import { Reveal } from '../components/Reveal'
import { pathOf } from '../lib/content'
import type { ContentItem } from '../lib/types'
import { usePageMeta } from '../lib/usePageMeta'
import { useImageSizes, type Size } from './GalleryImages'
import { factsOf } from './ItemView'
import { Blank, CollectionBody, FilterNav, SampleTag, SectionHead, useCollection } from './SectionParts'

export default function InitiativesPage() {
  usePageMeta('Initiatives', 'Ways to practise unity with other people: conversations, shared work, reading and meals.')
  const collection = useCollection('initiative')
  const { items } = collection
  const { ready, sizeOf } = useImageSizes(collection.all.map((item) => item.image_url))
  // The filters wait for the pictures too, so that everything settles in one step.
  const loading = collection.loading || !ready
  const lead = items.find((item) => item.is_featured) ?? items[0]
  const rest = items.filter((item) => item !== lead)

  return (
    <div className="pb-24 md:pb-36">
      <SectionHead title="Initiatives">Unity is something people do together. These are ways to begin.</SectionHead>
      <div className="frame mb-12 min-h-11 md:mb-16">
        {!loading && <FilterNav collection={collection} label="Filter initiatives by category" />}
      </div>
      <CollectionBody collection={{ ...collection, loading }} empty="The first initiatives are still being prepared." skeleton={<Skeleton />}>
        {lead && <Lead key={lead.id} item={lead} size={sizeOf(lead.image_url)} />}
        <ol className="frame mt-24 flex flex-col gap-24 md:mt-36 md:gap-36">
          {rest.map((item, i) => (
            <Entry key={item.id} item={item} size={sizeOf(item.image_url)} place={PLACES[i % PLACES.length]!} />
          ))}
        </ol>
      </CollectionBody>
    </div>
  )
}

const titleLine = 'underline decoration-transparent decoration-1 underline-offset-[0.12em] transition-colors duration-500 group-hover:decoration-accent'

function Lead({ item, size }: { item: ContentItem; size: Size | null }) {
  const ratio = size ? size.width / size.height : 1.5
  const tall = ratio < 1.2
  return (
    <Reveal className="frame">
      <Link to={pathOf(item)} className="group grid gap-x-12 gap-y-8 lg:grid-cols-12 lg:items-end">
        {item.image_url && (
          <div className={tall ? 'max-lg:max-w-lg lg:col-span-5' : 'lg:col-span-8'} style={size ? { maxWidth: size.width * 1.15 } : undefined}>
            <Picture item={item} ratio={ratio} />
          </div>
        )}
        <div className={item.image_url && !tall ? 'lg:col-span-4' : 'lg:col-span-7'}>
          <h2 className="text-6xl leading-[0.9] md:text-7xl xl:text-8xl">
            <span className={titleLine}>{item.title}</span>
          </h2>
          <p className="mt-6 text-lg text-muted">{item.summary}</p>
          <Details item={item} />
        </div>
      </Link>
    </Reveal>
  )
}

/** Where the picture and the words hang. Three placements in turn, all on the same twelve columns. */
const PLACES = [
  { picture: 'md:col-span-5 md:col-start-1', words: 'md:col-span-6 md:col-start-7 md:self-end' },
  { picture: 'md:col-span-4 md:col-start-9 md:row-start-1', words: 'md:col-span-6 md:col-start-2 md:row-start-1 md:self-center' },
  { picture: 'md:col-span-4 md:col-start-3', words: 'md:col-span-5 md:col-start-8 md:self-start' },
]

function Entry({ item, size, place }: { item: ContentItem; size: Size | null; place: (typeof PLACES)[number] }) {
  return (
    <li>
      <Reveal>
        <Link to={pathOf(item)} className="group grid gap-x-12 gap-y-6 md:grid-cols-12">
          {item.image_url && (
            <div className={place.picture}>
              <Picture item={item} ratio={size ? size.width / size.height : undefined} />
            </div>
          )}
          <div className={item.image_url ? place.words : 'md:col-span-9 md:col-start-2'}>
            <h2 className="text-4xl leading-[0.95] md:text-5xl xl:text-6xl">
              <span className={titleLine}>{item.title}</span>
            </h2>
            <p className="mt-5 max-w-[44ch] text-lg text-muted">{item.summary}</p>
            <Details item={item} />
          </div>
        </Link>
      </Reveal>
    </li>
  )
}

function Picture({ item, ratio = 1.5 }: { item: ContentItem; ratio?: number }) {
  return (
    <div className="overflow-hidden bg-line/60" style={{ aspectRatio: ratio }}>
      <img src={item.image_url} alt={item.image_alt} className="size-full object-cover transition-transform duration-1000 ease-out group-hover:scale-[1.025]" />
    </div>
  )
}

function Details({ item }: { item: ContentItem }) {
  const facts = factsOf(item)
  return (
    <p className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
      {facts.map(([label, value]) => (
        <span key={label}>
          <span className="sr-only">{label}: </span>
          <span className="font-semibold">{value}</span>
        </span>
      ))}
      {item.is_sample && <SampleTag />}
    </p>
  )
}

function Skeleton() {
  return (
    <div className="frame grid min-h-dvh content-start gap-12 lg:grid-cols-12">
      <Blank className="aspect-3/2 md:aspect-2/1 lg:col-span-8" />
      <div className="flex flex-col justify-end gap-4 lg:col-span-4">
        <Blank className="h-20" />
        <Blank className="h-5" />
        <Blank className="h-5 w-3/5" />
      </div>
    </div>
  )
}
