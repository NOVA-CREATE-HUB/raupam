import { useParams } from 'react-router-dom'
import { Markdown } from '../components/Markdown'
import { formatDate } from '../lib/content'
import { useSettings, useWords } from '../lib/settings'
import type { ContentItem } from '../lib/types'
import { useApi } from '../lib/useApi'
import { usePageMeta } from '../lib/usePageMeta'
import { ItemMedia, mediaKind } from './ItemMedia'
import { ItemSections } from './ItemSections'
import { Emblem } from './Logo'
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
      <header className="frame flex flex-col items-center pt-14 text-center md:pt-24">
        <Emblem width={160} className="w-16" />
        <p className="mt-6 max-w-md text-sm font-semibold text-balance text-muted">{brand.full_name}</p>
        <h1 dir="auto" className={`mt-5 max-w-[16ch] leading-[0.92] tracking-[-0.025em] ${title.length > 40 ? 'text-[clamp(2.75rem,6vw,5.5rem)]' : 'text-[clamp(3.25rem,8.4vw,8rem)]'}`}>
          {title}
        </h1>
        {summary && <p dir="auto" className="mt-8 max-w-xl font-display text-2xl leading-snug text-balance">{summary}</p>}
        <div aria-hidden="true" className="mt-12 flex w-full max-w-[40rem] items-center gap-4">
          <span className="h-px flex-1 bg-gold" />
          <span className="size-2 rotate-45 bg-gold" />
          <span className="h-px flex-1 bg-gold" />
        </div>
        {is_sample && (
          <p className="mt-6">
            <SampleTag />
          </p>
        )}
      </header>

      {image_url && (
        <div className="frame mt-14 md:mt-20">
          <img src={image_url} alt={image_alt} className="mx-auto h-auto w-full max-w-5xl" />
        </div>
      )}

      {body && (
        <div className="frame mt-14 md:mt-20">
          <Markdown className="prose-document mx-auto max-w-[38rem]">{body}</Markdown>
        </div>
      )}

      {media && (
        <div className="frame mt-14 md:mt-20">
          <ItemMedia item={item} className={`mx-auto ${video ? 'max-w-5xl' : 'max-w-[38rem]'}`} />
        </div>
      )}

      {sections.length > 0 && <ItemSections sections={sections} />}

      {filed.length > 0 && (
        <div className="frame mt-16">
          <div className="mx-auto max-w-[38rem] border-t pt-5 text-sm text-muted">
            {filed.map((line) => (
              <p key={String(line)}>{line}</p>
            ))}
          </div>
        </div>
      )}
    </article>
  )
}

function PageSkeleton() {
  return (
    <Loading>
      <div className="frame flex min-h-dvh flex-col items-center pt-14 md:pt-24">
        <Blank className="size-16" />
        <Blank className="mt-8 h-20 w-full max-w-xl md:h-28" />
        <div className="mt-20 grid w-full max-w-[38rem] gap-4">
          <Blank className="h-5" />
          <Blank className="h-5" />
          <Blank className="h-5 w-4/5" />
          <Blank className="mt-6 h-5" />
          <Blank className="h-5 w-3/5" />
        </div>
      </div>
    </Loading>
  )
}
