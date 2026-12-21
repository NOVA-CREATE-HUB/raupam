import { Link } from 'react-router-dom'
import { Markdown } from '../components/Markdown'
import { Reveal } from '../components/Reveal'
import { formatDate, formatEvent } from '../lib/content'
import type { ContentItem, ContentType, WordKey } from '../lib/types'
import { useWords } from '../lib/settings'
import { useImageSizes } from './GalleryImages'
import { ItemMedia, mediaKind } from './ItemMedia'
import { ItemSections } from './ItemSections'
import { SampleTag } from './SectionParts'

const LISTS: Partial<Record<ContentType, { path: string; name: WordKey }>> = {
  initiative: { path: '/programmes', name: 'programmes.back' },
  story: { path: '/publications', name: 'publications.back' },
  gallery: { path: '/library', name: 'library.title' },
  pillar: { path: '/work?tab=pillars', name: 'work.all_pillars' },
}

/** Full view of one initiative, update or page. Also used by the CMS preview, so it only draws what it is given. */
export function ItemView({ item }: { item: ContentItem }) {
  const { type, title, summary, body, image_url, image_alt, sections, tags } = item
  const words = useWords()
  const list = LISTS[type]
  const media = mediaKind(item.media_url)
  const video = media === 'embed' || media === 'video'

  return (
    <article className="pb-20 md:pb-28">
      <header className="frame pt-10 md:pt-16">
        {list && (
          <Link to={list.path} className="inline-flex min-h-11 items-center text-sm font-semibold underline decoration-line underline-offset-8 transition-colors duration-300 hover:decoration-accent">
            {words(list.name)}
          </Link>
        )}
        <h1 dir="auto" className={`mt-4 leading-[0.9] break-words ${title.length > 48 ? 'max-w-[22ch] text-[clamp(2.75rem,6.5vw,6rem)]' : 'max-w-[16ch] text-[clamp(3.25rem,9vw,8.5rem)]'}`}>{title}</h1>
      </header>

      <div className="frame mt-10 grid gap-x-12 gap-y-10 md:mt-14 lg:grid-cols-12">
        {image_url && <LeadImage url={image_url} alt={image_alt} />}
        <div className={`flex flex-col gap-8 ${image_url ? 'lg:col-span-4 lg:col-start-9 lg:justify-end' : 'lg:col-span-7'}`}>
          {summary && <p dir="auto" className="font-display text-2xl leading-snug md:text-[1.75rem]">{summary}</p>}
          <Facts item={item} />
        </div>
      </div>

      {body && (
        <Reveal className="frame mt-16 grid lg:mt-24 lg:grid-cols-12">
          <Markdown className="max-w-[62ch] text-lg lg:col-span-8 lg:col-start-4 [&>p:first-child]:text-xl [&>p:first-child]:md:text-2xl [&>p:first-child]:md:leading-relaxed">
            {body}
          </Markdown>
        </Reveal>
      )}

      {media && (
        <div className="frame mt-16 grid lg:grid-cols-12">
          <ItemMedia item={item} className={video ? 'lg:col-span-10 lg:col-start-2' : 'lg:col-span-6 lg:col-start-4'} />
        </div>
      )}

      {sections.length > 0 && <ItemSections sections={sections} />}

      {tags.length > 0 && (
        <div className="frame mt-14 grid lg:grid-cols-12">
          <p className="text-sm text-muted lg:col-span-8 lg:col-start-4">{words('item.tagged', { tags: tags.map((tag) => tag.name).join(', ') })}</p>
        </div>
      )}
    </article>
  )
}

function LeadImage({ url, alt }: { url: string; alt: string }) {
  const { ready, sizeOf, frameOf } = useImageSizes([url])
  const size = sizeOf(url)
  if (!frameOf(url)) return null
  const tall = size && size.width / size.height < 0.9
  return (
    <div className={tall ? 'max-lg:max-w-md lg:col-span-5' : 'lg:col-span-8'}>
      <div style={size ? { aspectRatio: `${size.width} / ${size.height}`, maxWidth: Math.round(size.width * 1.15) } : { aspectRatio: '3 / 2' }} className={size ? '' : 'bg-line/60'}>
        {ready && (size ? <img src={url} alt={alt} width={size.width} height={size.height} className="h-auto w-full" /> : <img src={url} alt={alt} className="size-full object-contain" />)}
      </div>
    </div>
  )
}

/** The catalogue details that are known for an item. */
export function factsOf({ type, categories, location, event_date, published_at }: ContentItem, words: ReturnType<typeof useWords>): [string, string][] {
  const facts: [string, string][] = []
  if (event_date) facts.push([words('item.when'), formatEvent(event_date, words)])
  if (location) facts.push([words('item.where'), location])
  if (categories.length) facts.push([words('item.category'), categories.map((category) => category.name).join(', ')])
  if (type === 'story' && published_at) facts.push([words('publications.published'), formatDate(published_at)])
  return facts
}

function Facts({ item }: { item: ContentItem }) {
  const facts = factsOf(item, useWords())
  if (facts.length === 0 && !item.is_sample) return null
  return (
    <div className="border-t pt-5 text-sm">
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        {facts.map(([label, value], i) => (
          <div key={i} className="contents">
            <dt className="text-muted">{label}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {item.is_sample && (
        <p className="mt-5">
          <SampleTag />
        </p>
      )}
    </div>
  )
}
