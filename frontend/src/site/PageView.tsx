import { useParams } from 'react-router-dom'
import { Markdown } from '../components/Markdown'
import { formatDate } from '../lib/content'
import { useSettings, useWords } from '../lib/settings'
import type { ContentItem } from '../lib/types'
import { useApi } from '../lib/useApi'
import { usePageMeta } from '../lib/usePageMeta'
import { ItemMedia, mediaKind } from './ItemMedia'
import { ItemSections } from './ItemSections'
import NotFoundPage from './NotFoundPage'
import { Blank, LoadError, Loading, SampleTag } from './SectionParts'

/** A page made in the CMS, such as the Constitution, set for long reading. */
export default function PageView() {
  const { slug = '' } = useParams()
  const { data: item, error, reload } = useApi<ContentItem>(`/content/${encodeURIComponent(slug)}`)

  if (error?.status === 404 || (item && item.type !== 'page')) return <NotFoundPage />
  if (error) return <LoadError error={error} retry={reload} />
  if (!item) return <PageSkeleton />
  return <Document key={item.id} item={item} />
}

/** On a wide screen a narrow column of notes and headings, and the words beside it. The same columns as .prose-document. */
const BESIDE = 'max-lg:flex max-lg:flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-x-16'

/** Also used by the CMS preview of a page. */
export function Document({ item }: { item: ContentItem }) {
  const { brand } = useSettings().settings
  const words = useWords()
  usePageMeta(item.title, item.seo_description || item.summary, item.seo_title)
  const { title, summary, body, image_url, image_alt, sections, is_sample, updated_at, categories, tags } = item
  const media = mediaKind(item.media_url)
  const video = media === 'embed' || media === 'video'
  const filed = [
    categories.length > 0 && `${words('item.category')}: ${categories.map(({ name }) => name).join(', ')}`,
    tags.length > 0 && words('item.tagged', { tags: tags.map(({ name }) => name).join(', ') }),
    words('page.updated', { date: formatDate(updated_at) }),
  ].filter(Boolean)

  return (
    <article className="pb-20 md:pb-32">
      <header className="frame max-w-none pt-12 md:pt-20">
        <p className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-muted">
          {brand.full_name}
          {is_sample && <SampleTag />}
        </p>
        <h1 dir="auto" className={`mt-5 -ml-[0.04em] leading-[0.9] tracking-[-0.03em] text-balance ${title.length > 24 ? 'max-w-[18ch] text-[clamp(2.75rem,7.6vw,7.5rem)]' : 'text-[clamp(3.25rem,12vw,12rem)]'}`}>
          {title}
        </h1>
        <div className={`mt-10 border-t border-gold pt-6 md:mt-14 ${BESIDE}`}>
          <div className="text-sm text-muted max-lg:order-last max-lg:mt-6">
            {filed.map((line) => (
              <p key={String(line)}>{line}</p>
            ))}
          </div>
          {summary && <p dir="auto" className="max-w-[34ch] font-display text-[clamp(1.6rem,2.5vw,2.5rem)] leading-[1.15] text-pretty">{summary}</p>}
        </div>
      </header>

      {image_url && (
        <div className="frame mt-14 max-w-none md:mt-20">
          <img src={image_url} alt={image_alt} className="max-h-[85svh] w-full object-cover" />
        </div>
      )}

      {body && (
        <div className="frame mt-14 max-w-none md:mt-24">
          <Markdown className="prose-document">{body}</Markdown>
        </div>
      )}

      {media && (
        <div className={`frame mt-14 max-w-none md:mt-20 ${video ? '' : BESIDE}`}>
          <ItemMedia item={item} className={video ? '' : 'lg:col-start-2'} />
        </div>
      )}

      {sections.length > 0 && <ItemSections sections={sections} />}
    </article>
  )
}

function PageSkeleton() {
  return (
    <Loading>
      <div className="frame min-h-dvh max-w-none pt-12 md:pt-20">
        <Blank className="h-5 w-64" />
        <Blank className="mt-6 h-20 w-full max-w-4xl md:h-40" />
        <div className={`mt-24 ${BESIDE}`}>
          <Blank className="h-8 w-40" />
          <div className="grid gap-4 max-lg:mt-6">
            <Blank className="h-5" />
            <Blank className="h-5" />
            <Blank className="h-5 w-4/5" />
            <Blank className="mt-6 h-5" />
            <Blank className="h-5 w-3/5" />
          </div>
        </div>
      </div>
    </Loading>
  )
}
