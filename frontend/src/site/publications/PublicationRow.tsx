import { Link } from 'react-router-dom'
import { PUBLICATION_TYPES, type PublicationType } from '../../../../backend/src/shared/kinds'
import { Reveal } from '../../components/Reveal'
import { formatDate } from '../../lib/content'
import { useWords } from '../../lib/settings'
import type { ContentItem } from '../../lib/types'
import { useImageSizes, useNear } from '../GalleryImages'
import { SampleTag } from '../SectionParts'
import { detailsOf, pathOf } from '../work/data'

export const isPublicationType = (value: unknown): value is PublicationType => typeof value === 'string' && value in PUBLICATION_TYPES

export const publishedOf = (item: ContentItem) => item.published_at ?? item.created_at
export const newestFirst = (items: ContentItem[]) => [...items].sort((a, b) => publishedOf(b).localeCompare(publishedOf(a)))
export const isFlagship = (item: ContentItem) => detailsOf(item, 'story').flagship === true

/** A publication's type as worded in the CMS, or nothing. */
export function useTypeName() {
  const words = useWords()
  return (kind: unknown) => (isPublicationType(kind) ? words(`publications.type_${kind}` as const) : '')
}

/** One publication in a list: type and date on the left, title and summary beside them. */
export function PublicationRow({ item, compact = false, heading = 'h3' }: { item: ContentItem; compact?: boolean; heading?: 'h2' | 'h3' }) {
  const words = useWords()
  const typeName = useTypeName()(detailsOf(item, 'story').kind)
  const [ref, near] = useNear<HTMLLIElement>()
  const pictured = Boolean(item.image_url) && !compact
  const { ready, frameOf } = useImageSizes([item.image_url], near && pictured)
  const frame = pictured ? frameOf(item.image_url) : null
  const Heading = heading
  return (
    <li ref={ref} className="border-t">
      <Reveal>
        <Link to={pathOf(item)} className={`group grid gap-x-12 gap-y-4 md:grid-cols-12 ${compact ? 'py-8 md:py-10' : 'py-10 md:py-14'}`}>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-2 self-start text-sm md:col-span-3 md:flex-col md:items-start md:pt-2 lg:col-span-2">
            {typeName && (
              <span className="font-semibold">
                <span className="sr-only">{words('publications.type')}: </span>
                {typeName}
              </span>
            )}
            <time dateTime={publishedOf(item)} className="text-muted">
              {formatDate(publishedOf(item))}
            </time>
            {item.is_sample && <SampleTag />}
          </p>
          <div className={frame ? 'md:col-span-6 lg:col-span-7' : 'md:col-span-9 lg:col-span-8'}>
            <Heading dir="auto" className={`leading-[1.02] text-balance ${compact ? 'text-3xl md:text-4xl' : 'text-4xl md:text-5xl xl:text-6xl'}`}>
              <span className="underline decoration-transparent decoration-1 underline-offset-[0.12em] transition-colors duration-500 group-hover:decoration-accent">{item.title}</span>
            </Heading>
            {item.summary && (
              <p dir="auto" className="mt-4 max-w-[56ch] text-lg leading-relaxed text-muted">
                {item.summary}
              </p>
            )}
          </div>
          {frame && (
            <div className="self-start overflow-hidden bg-line/60 max-md:order-first max-md:max-w-72 md:col-span-3" style={{ aspectRatio: `${frame.width} / ${frame.height}` }}>
              {near && ready && <img src={item.image_url} alt={item.image_alt} className="size-full object-cover transition-transform duration-1000 ease-out group-hover:scale-[1.025]" />}
            </div>
          )}
        </Link>
      </Reveal>
    </li>
  )
}
