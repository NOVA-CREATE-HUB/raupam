import { ArrowRight } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { PUBLICATION_TYPES, type PublicationType } from '../../../../backend/src/shared/kinds'
import { Reveal } from '../../components/Reveal'
import { formatDate } from '../../lib/content'
import { useSettings, useWords } from '../../lib/settings'
import type { ContentItem } from '../../lib/types'
import { usePageMeta } from '../../lib/usePageMeta'
import { useImageSizes } from '../GalleryImages'
import { Blank, LoadError, Loading, Notice, SampleTag, SectionHead } from '../SectionParts'
import { detailsOf, pathOf, useKind } from '../work/data'
import { Tag } from '../work/Detail'
import { categoryFilter, Filters, inCategory, withParam, type Choice } from '../work/Filters'
import { isFlagship, isPublicationType, newestFirst, PublicationRow, publishedOf, useTypeName } from './PublicationRow'

const loadBoard = () => import('../../effects/SplitFlap')
const SplitFlap = lazy(() => loadBoard().then((module) => ({ default: module.SplitFlap })))

const TYPES = Object.keys(PUBLICATION_TYPES) as PublicationType[]

export default function PublicationsPage() {
  const words = useWords()
  usePageMeta(words('publications.title'), words('publications.description'))
  const { split_flap } = useSettings().settings.features
  // Asked for now, so that it is here by the time the list is.
  if (split_flap) void loadBoard()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const typeName = useTypeName()
  const list = useKind('story')

  const all = newestFirst(list.items)
  const kindOf = (item: ContentItem) => detailsOf(item, 'story').kind
  const asked = params.get('type')
  const type = isPublicationType(asked) ? asked : ''
  const ofType = all.filter((item) => !type || kindOf(item) === type)
  const category = categoryFilter(all, ofType, pathname, params, words('publications.all_categories'))
  const inChosen = all.filter((item) => inCategory(item, category.chosen))
  const flagship = all.find(isFlagship)
  const filtered = Boolean(type || category.chosen)
  // The flagship stands above the list; it joins the list only when a filter is chosen.
  const shown = ofType.filter((item) => inCategory(item, category.chosen) && (filtered || item !== flagship))
  const latest = all.filter((item) => item !== flagship).slice(0, 5)

  const choices: Choice[] = [
    { key: '', label: words('publications.all_types'), count: inChosen.length, href: withParam(pathname, params, 'type', '') },
    ...TYPES.filter((key) => key === type || all.some((item) => kindOf(item) === key)).map((key) => ({
      key,
      label: typeName(key),
      count: inChosen.filter((item) => kindOf(item) === key).length,
      href: withParam(pathname, params, 'type', key),
    })),
  ]

  return (
    <div className="pb-24 md:pb-36">
      <SectionHead title={words('publications.title')}>{words('publications.intro')}</SectionHead>
      {list.loading ? (
        <Loading>
          <PublicationsSkeleton board={split_flap} />
        </Loading>
      ) : list.error ? (
        <LoadError error={list.error} retry={list.reload} />
      ) : all.length === 0 ? (
        <Notice title={words('publications.empty')} />
      ) : (
        <>
          {split_flap && latest.length > 0 && <Board items={latest} />}
          {flagship && !filtered && <Flagship item={flagship} />}
          <div className="frame mt-16 mb-4 flex flex-col gap-3 md:mt-24">
            {choices.length > 2 || type ? <Filters label={words('publications.type_filter')} choices={choices} chosen={type} /> : null}
            {category.choices.length > 2 || category.chosen ? <Filters label={words('publications.category_filter')} choices={category.choices} chosen={category.chosen} /> : null}
          </div>
          {shown.length === 0 ? (
            <Notice title={words(category.chosen ? 'publications.none_in_category' : 'publications.none_match')}>
              <Link to={pathname} replace className="inline-flex min-h-11 items-center underline decoration-accent underline-offset-8">
                {words('publications.show_all')}
              </Link>
            </Notice>
          ) : (
            <div className="frame">
              <ol className="border-b">
                {shown.map((item) => (
                  <PublicationRow key={item.id} item={item} heading="h2" />
                ))}
              </ol>
            </div>
          )}
        </>
      )}
    </div>
  )
}

/** A station board that turns through the newest titles, with a link to whichever one is showing. */
function Board({ items }: { items: ContentItem[] }) {
  const [index, setIndex] = useState(0)
  const words = useWords()
  const shown = items[index] ?? items[0]!
  return (
    <section aria-label={words('publications.board_label')} className="frame flex flex-col gap-4 pb-6">
      <Suspense fallback={<div className="min-h-24 bg-ink md:min-h-16" />}>
        <SplitFlap lines={items.map((item) => item.title)} onIndex={setIndex} className="w-full" />
      </Suspense>
      <Link to={pathOf(shown)} className="inline-flex min-h-11 flex-wrap items-center gap-x-6 gap-y-1 self-start">
        <span className="font-semibold underline decoration-accent underline-offset-8">
          {words('publications.read')}
          <span className="sr-only">: {shown.title}</span>
        </span>
        <span className="text-sm text-muted">{formatDate(publishedOf(shown))}</span>
      </Link>
    </section>
  )
}

/** The flagship, set large above everything else. */
function Flagship({ item }: { item: ContentItem }) {
  const words = useWords()
  const typeName = useTypeName()(detailsOf(item, 'story').kind)
  const { ready, frameOf } = useImageSizes([item.image_url])
  const frame = frameOf(item.image_url)
  return (
    <Reveal className="frame mt-10 md:mt-16">
      <Link to={pathOf(item)} className="group grid gap-x-12 gap-y-8 border-t-2 border-gold pt-8 md:pt-12 lg:grid-cols-12">
        <div className={frame ? 'lg:col-span-7' : 'lg:col-span-10'}>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <Tag>{words('publications.flagship')}</Tag>
            {typeName && <span className="font-semibold">{typeName}</span>}
            <time dateTime={publishedOf(item)} className="text-muted">
              {formatDate(publishedOf(item))}
            </time>
            {item.is_sample && <SampleTag />}
          </p>
          <h2 dir="auto" className="mt-6 max-w-[16ch] text-[clamp(3rem,8vw,8.5rem)] leading-[0.9] tracking-[-0.01em] text-balance wrap-anywhere">
            {item.title}
          </h2>
          {item.summary && (
            <p dir="auto" className="mt-6 max-w-[52ch] text-lg leading-relaxed text-muted md:text-xl">
              {item.summary}
            </p>
          )}
          <span className="mt-8 inline-flex min-h-11 items-center gap-2 font-semibold">
            <span className="underline decoration-accent underline-offset-8">{words('publications.read')}</span>
            <ArrowRight aria-hidden size={18} strokeWidth={1.75} className="text-accent transition-transform duration-300 group-hover:translate-x-1" />
          </span>
        </div>
        {frame && (
          <div className="self-end overflow-hidden bg-line/60 lg:col-span-5" style={{ aspectRatio: `${frame.width} / ${frame.height}` }}>
            {ready && <img src={item.image_url} alt={item.image_alt} className="size-full object-cover transition-transform duration-1000 ease-out group-hover:scale-[1.025]" />}
          </div>
        )}
      </Link>
    </Reveal>
  )
}

function PublicationsSkeleton({ board }: { board: boolean }) {
  return (
    <div className="frame min-h-dvh">
      {board && <Blank className="h-16" />}
      <div className="mt-12 flex flex-col gap-5 border-t-2 border-line pt-10">
        <Blank className="h-5 w-48" />
        <Blank className="h-24 max-w-3xl" />
        <Blank className="h-5 max-w-xl" />
      </div>
      {[0, 1].map((n) => (
        <div key={n} className="mt-14 grid gap-x-12 gap-y-4 border-t pt-10 md:grid-cols-12">
          <Blank className="h-5 w-28 md:col-span-2" />
          <div className="md:col-span-8">
            <Blank className="h-12" />
            <Blank className="mt-4 h-5 w-3/4" />
          </div>
        </div>
      ))}
    </div>
  )
}
