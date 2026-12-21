import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { CHAPTER_LEVELS, type ChapterLevel } from '../../../../backend/src/shared/kinds'
import { useWords } from '../../lib/settings'
import type { ContentItem } from '../../lib/types'
import { usePageMeta } from '../../lib/usePageMeta'
import { Blank, LoadError, Loading, Notice, SectionHead } from '../SectionParts'
import { detailsOf, numberOf, pathOf, useKind, usePillars } from '../work/data'
import { Filters, withParam, type Choice } from '../work/Filters'
import { isLevel, ProgrammeRow, useLevelName } from './ProgrammeRow'

const LEVELS = Object.keys(CHAPTER_LEVELS) as ChapterLevel[]

export default function ProgrammesPage() {
  const words = useWords()
  usePageMeta(words('programmes.title'), words('programmes.description'))
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const programmes = useKind('initiative')
  const pillars = usePillars()
  const levelName = useLevelName()

  const all = programmes.items
  const pillar = pillars.items.find((item) => item.slug === params.get('pillar'))
  const pillarSlug = pillar?.slug ?? ''
  const asked = params.get('level')
  const level = isLevel(asked) ? asked : ''
  const levelOf = (item: ContentItem) => detailsOf(item, 'initiative').level
  const inPillar = (item: ContentItem, id: string) => item.pillar_id === id
  const shown = all.filter((item) => (!pillar || inPillar(item, pillar.id)) && (!level || levelOf(item) === level))

  // A choice is offered when something is under it, or when it is the one in the address.
  const pillarChoices: Choice[] = [
    { key: '', label: words('programmes.all_pillars'), count: all.filter((item) => !level || levelOf(item) === level).length, href: withParam(pathname, params, 'pillar', '') },
    ...pillars.items
      .filter((item) => item.slug === pillarSlug || all.some((programme) => inPillar(programme, item.id)))
      .map((item) => ({
        key: item.slug,
        label: item.title,
        lead: String(numberOf(item) ?? ''),
        count: all.filter((programme) => inPillar(programme, item.id) && (!level || levelOf(programme) === level)).length,
        href: withParam(pathname, params, 'pillar', item.slug),
      })),
  ]
  const levelChoices: Choice[] = [
    { key: '', label: words('programmes.all_levels'), count: all.filter((item) => !pillar || inPillar(item, pillar.id)).length, href: withParam(pathname, params, 'level', '') },
    ...LEVELS.filter((key) => key === level || all.some((item) => levelOf(item) === key)).map((key) => ({
      key,
      label: levelName(key),
      count: all.filter((item) => levelOf(item) === key && (!pillar || inPillar(item, pillar.id))).length,
      href: withParam(pathname, params, 'level', key),
    })),
  ]

  const loading = programmes.loading || pillars.loading
  // Without the pillars there is no telling what a programme belongs to, or what the address asks for.
  const error = programmes.error ?? pillars.error
  const reload = () => [programmes, pillars].forEach((list) => list.error && list.reload())
  const filtered = Boolean(pillar || level)

  return (
    <div className="pb-24 md:pb-36">
      <SectionHead title={words('programmes.title')}>{words('programmes.intro')}</SectionHead>
      <div className="frame flex min-h-11 flex-col gap-3 border-t pt-8 md:pt-10">
        {loading ? (
          <Loading>
            <div className="flex flex-col gap-3">
              <Blank className="h-11 max-w-2xl" />
              <Blank className="h-11 max-w-md" />
            </div>
          </Loading>
        ) : (
          !error &&
          all.length > 0 && (
            <>
              {pillarChoices.length > 2 || pillarSlug ? <Filters label={words('programmes.pillar_filter')} choices={pillarChoices} chosen={pillarSlug} /> : null}
              {levelChoices.length > 2 || level ? <Filters label={words('programmes.level_filter')} choices={levelChoices} chosen={level} /> : null}
              <p aria-live="polite" className="mt-2 text-sm text-muted tabular-nums">
                {words('programmes.showing', { shown: shown.length, total: all.length })}
              </p>
            </>
          )
        )}
      </div>

      {loading ? (
        <Loading>
          <ListSkeleton />
        </Loading>
      ) : error ? (
        <LoadError error={error} retry={reload} />
      ) : all.length === 0 ? (
        <Notice title={words('programmes.empty')} />
      ) : shown.length === 0 ? (
        <Notice title={words('programmes.none_match')}>
          <Link to={pathname} replace className="inline-flex min-h-11 items-center underline decoration-accent underline-offset-8">
            {words('programmes.show_all')}
          </Link>
        </Notice>
      ) : filtered && pillar ? (
        <ol className="frame mt-10 border-b md:mt-14">
          {shown.map((item) => (
            <ProgrammeRow key={item.id} item={item} heading="h2" />
          ))}
        </ol>
      ) : (
        <Grouped programmes={shown} pillars={pillars.items} />
      )}
    </div>
  )
}

/** Programmes under their pillars, in the pillars' order; any without a pillar come last. */
function Grouped({ programmes, pillars }: { programmes: ContentItem[]; pillars: ContentItem[] }) {
  const words = useWords()
  const groups = pillars
    .map((pillar) => ({ pillar: pillar as ContentItem | undefined, items: programmes.filter((item) => item.pillar_id === pillar.id) }))
    .filter((group) => group.items.length > 0)
  const loose = programmes.filter((item) => !pillars.some((pillar) => pillar.id === item.pillar_id))
  if (loose.length) groups.push({ pillar: undefined, items: loose })
  return (
    <div className="frame mt-10 flex flex-col gap-16 md:mt-14 md:gap-24">
      {groups.map(({ pillar, items }) => (
        <section key={pillar?.id ?? 'none'} aria-labelledby={`group-${pillar?.slug ?? 'none'}`} className="grid gap-x-12 gap-y-6 lg:grid-cols-12">
          <header className="lg:col-span-3">
            <div className="lg:sticky lg:top-28">
              {pillar && numberOf(pillar) !== null && (
                <p aria-hidden className="font-display text-6xl leading-none text-accent lining-nums">
                  {numberOf(pillar)}
                </p>
              )}
              <h2 id={`group-${pillar?.slug ?? 'none'}`} className="mt-3 text-2xl leading-tight text-balance md:text-3xl">
                {pillar ? (
                  <Link to={pathOf(pillar)} className="underline decoration-transparent decoration-1 underline-offset-[0.14em] transition-colors duration-300 hover:decoration-accent">
                    {numberOf(pillar) !== null && <span className="sr-only">{words('work.pillar_number', { number: numberOf(pillar)! })}: </span>}
                    <span dir="auto">{pillar.title}</span>
                  </Link>
                ) : (
                  words('programmes.no_pillar')
                )}
              </h2>
            </div>
          </header>
          <ol className="border-b lg:col-span-9">
            {items.map((item) => (
              <ProgrammeRow key={item.id} item={item} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}

function ListSkeleton() {
  return (
    <div className="frame mt-14 flex min-h-dvh flex-col gap-16">
      {[0, 1].map((n) => (
        <div key={n} className="grid gap-12 lg:grid-cols-12">
          <div className="flex flex-col gap-3 lg:col-span-3">
            <Blank className="h-14 w-12" />
            <Blank className="h-8" />
          </div>
          <div className="flex flex-col gap-4 lg:col-span-9">
            <Blank className="h-14 w-3/4" />
            <Blank className="h-5" />
            <Blank className="h-5 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  )
}
