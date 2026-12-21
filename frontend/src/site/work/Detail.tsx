import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { Kind } from '../../../../backend/src/shared/kinds'
import { Markdown } from '../../components/Markdown'
import { Reveal } from '../../components/Reveal'
import { useWords } from '../../lib/settings'
import type { ContentItem } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { usePageMeta } from '../../lib/usePageMeta'
import { useImageSizes } from '../GalleryImages'
import { ItemMedia, mediaKind } from '../ItemMedia'
import { ItemSections } from '../ItemSections'
import NotFoundPage from '../NotFoundPage'
import { Blank, LoadError, Loading, SampleTag } from '../SectionParts'
import { pathOf } from './data'

/** One published item of a kind, by the slug in the address. */
export function useItem(type: Kind) {
  const { slug = '' } = useParams()
  const { data, error, reload } = useApi<ContentItem>(`/content/${encodeURIComponent(slug)}`)
  const missing = error?.status === 404 || (data !== undefined && data.type !== type)
  return { item: missing ? undefined : data, missing, error: missing ? undefined : error, reload }
}

/** What to show while an item loads, if it cannot be found, or if it did not load. */
export function ItemGate({ state, children }: { state: ReturnType<typeof useItem>; children: (item: ContentItem) => ReactNode }) {
  if (state.missing) return <NotFoundPage />
  if (state.error) return <LoadError error={state.error} retry={state.reload} />
  if (!state.item) return <DetailSkeleton />
  return <>{children(state.item)}</>
}

export type FactRow = [label: string, value: ReactNode]

/** The page of one programme or publication. */
export function Detail({ item, back, kicker, facts }: { item: ContentItem; back: { to: string; label: string }; kicker?: ReactNode; facts: FactRow[] }) {
  usePageMeta(item.title, item.seo_description || item.summary, item.seo_title)
  const words = useWords()
  const { title, summary, body, image_url, image_alt, sections } = item
  const media = mediaKind(item.media_url)
  const video = media === 'embed' || media === 'video'
  const shown = facts.filter(([, value]) => value !== null && value !== undefined && value !== '' && value !== false)
  return (
    <article className="pb-20 md:pb-28">
      <header className="frame pt-10 md:pt-16">
        <BackLink to={back.to}>{back.label}</BackLink>
        {kicker && <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm md:mt-10">{kicker}</div>}
        <h1 dir="auto" className={`mt-4 leading-[0.92] text-balance break-words ${title.length > 48 ? 'max-w-[22ch] text-[clamp(2.75rem,6.5vw,6rem)]' : 'max-w-[16ch] text-[clamp(3.25rem,9vw,8rem)]'}`}>
          {title}
        </h1>
      </header>

      <div className="frame mt-10 grid gap-x-12 gap-y-10 md:mt-14 lg:grid-cols-12">
        {image_url && <LeadImage url={image_url} alt={image_alt} />}
        <div className={`flex flex-col gap-8 ${image_url ? 'lg:col-span-4 lg:col-start-9 lg:justify-end' : 'lg:col-span-7'}`}>
          {summary && (
            <p dir="auto" className="font-display text-2xl leading-snug md:text-[1.75rem]">
              {summary}
            </p>
          )}
          {(shown.length > 0 || item.is_sample) && (
            <div className="border-t pt-5 text-sm">
              {shown.length > 0 && (
                <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5">
                  {shown.map(([label, value], i) => (
                    <div key={i} className="contents">
                      <dt className="text-muted">{label}</dt>
                      <dd className="font-semibold">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {item.is_sample && (
                <p className="mt-5">
                  <SampleTag />
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {body && (
        <Reveal className="frame mt-16 grid lg:mt-24 lg:grid-cols-12">
          <Markdown className="max-w-[62ch] text-lg lg:col-span-8 lg:col-start-4 [&>p:first-child]:text-xl [&>p:first-child]:md:text-2xl [&>p:first-child]:md:leading-relaxed">{body}</Markdown>
        </Reveal>
      )}

      {media && (
        <div className="frame mt-16 grid lg:grid-cols-12">
          <ItemMedia item={item} className={video ? 'lg:col-span-10 lg:col-start-2' : 'lg:col-span-6 lg:col-start-4'} />
        </div>
      )}

      {sections.length > 0 && <ItemSections sections={sections} />}

      {item.tags.length > 0 && (
        <div className="frame mt-14 grid lg:grid-cols-12">
          <p className="text-sm text-muted lg:col-span-8 lg:col-start-4">{words('item.tagged', { tags: item.tags.map((tag) => tag.name).join(', ') })}</p>
        </div>
      )}
    </article>
  )
}

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="group inline-flex min-h-11 items-center gap-2 text-sm font-semibold">
      <ArrowLeft aria-hidden size={16} strokeWidth={1.75} className="text-accent transition-transform duration-300 group-hover:-translate-x-1" />
      <span className="underline decoration-line underline-offset-8 transition-colors duration-300 group-hover:decoration-accent">{children}</span>
    </Link>
  )
}

/** A small framed mark, such as "Flagship". */
export function Tag({ children }: { children: ReactNode }) {
  return <span className="inline-block bg-ink px-2 py-0.5 text-xs leading-5 font-semibold text-bg">{children}</span>
}

export function LeadImage({ url, alt }: { url: string; alt: string }) {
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

/** The way on to the next item of the same kind, at the foot of an item. */
export function NextItem({ item, items, label }: { item: ContentItem; items: ContentItem[]; label: string }) {
  const next = items[(items.findIndex(({ id }) => id === item.id) + 1) % items.length]
  if (!next || next.id === item.id) return null
  return (
    <nav aria-label={label} className="border-t">
      <Link to={pathOf(next)} className="group frame grid items-center gap-x-12 gap-y-8 py-14 md:grid-cols-12 md:py-20">
        <span className="md:col-span-8">
          <span className="block text-sm text-muted">{label}</span>
          <span dir="auto" className="mt-3 block font-display text-5xl leading-[0.95] underline decoration-transparent decoration-1 underline-offset-[0.14em] transition-colors duration-500 group-hover:decoration-accent md:text-7xl">
            {next.title}
          </span>
        </span>
        {next.image_url && (
          <span className="block aspect-3/2 overflow-hidden max-md:max-w-56 md:col-span-3 md:col-start-10">
            <img src={next.image_url} alt="" loading="lazy" className="size-full object-cover" />
          </span>
        )}
      </Link>
    </nav>
  )
}

export function DetailSkeleton() {
  return (
    <Loading>
      <div className="frame min-h-dvh pt-10 md:pt-16">
        <Blank className="h-6 w-32" />
        <Blank className="mt-10 h-20 max-w-2xl md:h-28" />
        <div className="mt-14 grid gap-12 lg:grid-cols-12">
          <div className="flex flex-col gap-3 lg:col-span-7">
            <Blank className="h-8" />
            <Blank className="h-8 w-4/5" />
            <Blank className="mt-6 h-24" />
          </div>
        </div>
      </div>
    </Loading>
  )
}
