import type { ReactNode } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Markdown } from '../../components/Markdown'
import { Reveal } from '../../components/Reveal'
import { useWords } from '../../lib/settings'
import type { ContentItem } from '../../lib/types'
import { usePageMeta } from '../../lib/usePageMeta'
import { ProgrammeRow } from '../programmes/ProgrammeRow'
import { PublicationRow } from '../publications/PublicationRow'
import { Blank, Loading, SampleTag } from '../SectionParts'
import { SiteTextLink } from '../SiteTextLink'
import { detailsOf, listOf, numberOf, pathOf, useKind, usePillars, type KindList } from './data'
import { BackLink, ItemGate, LeadImage, useItem } from './Detail'
import { Fact, RuledList } from './Parts'

export default function PillarPage() {
  const state = useItem('pillar')
  return <ItemGate state={state}>{(pillar) => <Pillar key={pillar.id} pillar={pillar} />}</ItemGate>
}

export function Pillar({ pillar }: { pillar: ContentItem }) {
  const words = useWords()
  usePageMeta(pillar.title, pillar.seo_description || detailsOf(pillar, 'pillar').mission || pillar.summary, pillar.seo_title)
  const pillars = usePillars()
  const programmes = useKind('initiative')
  const publications = useKind('story')
  const { mission, deployment, metric, structures } = detailsOf(pillar, 'pillar')
  const number = numberOf(pillar)
  const listed = listOf(structures)
  const mine = (list: KindList) => list.items.filter((item) => item.pillar_id === pillar.id)

  return (
    <article className="pb-20 md:pb-28">
      <header className="frame pt-10 md:pt-16">
        <BackLink to={`/work?tab=pillars#${pillar.slug}`}>{words('work.all_pillars')}</BackLink>
        <div className="mt-10 grid gap-x-12 gap-y-6 md:mt-14 lg:grid-cols-12">
          {number !== null && (
            <p className="flex items-end gap-4 lg:col-span-3 lg:flex-col lg:items-start lg:gap-2">
              <span aria-hidden className="font-display text-[7rem] leading-[0.75] text-accent lining-nums md:text-[11rem]">
                {number}
              </span>
              <span className="text-sm font-semibold text-muted">{words('work.pillar_number', { number })}</span>
            </p>
          )}
          <div className={number !== null ? 'lg:col-span-9' : 'lg:col-span-12'}>
            <h1 dir="auto" className="max-w-[14ch] text-[clamp(3rem,7.5vw,7.5rem)] leading-[0.9] text-balance">
              {pillar.title}
            </h1>
            {(mission || pillar.summary) && (
              <p dir="auto" className="mt-8 max-w-[34ch] font-display text-3xl leading-snug md:text-4xl">
                <span className="sr-only">{words('work.mission')}: </span>
                {mission || pillar.summary}
              </p>
            )}
            {pillar.is_sample && (
              <p className="mt-6">
                <SampleTag />
              </p>
            )}
          </div>
        </div>
      </header>

      {pillar.image_url && (
        <div className="frame mt-14 grid gap-x-12 md:mt-20 lg:grid-cols-12">
          <LeadImage url={pillar.image_url} alt={pillar.image_alt} />
        </div>
      )}

      <Reveal className="frame mt-16 md:mt-24">
        <dl className="grid gap-x-12 gap-y-10 border-t pt-10 md:grid-cols-3">
          <Fact label={words('work.structures')}>{listed.length > 0 && <RuledList items={listed} />}</Fact>
          <Fact label={words('work.deployment')}>{deployment && <p dir="auto" className="text-lg leading-relaxed">{deployment}</p>}</Fact>
          <Fact label={words('work.metric')}>{metric && <p dir="auto" className="border-l-2 border-gold pl-4 font-display text-3xl leading-snug">{metric}</p>}</Fact>
        </dl>
      </Reveal>

      {pillar.body && (
        <Reveal className="frame mt-16 grid lg:mt-24 lg:grid-cols-12">
          <Markdown className="max-w-[62ch] text-lg lg:col-span-8 lg:col-start-4">{pillar.body}</Markdown>
        </Reveal>
      )}

      <section aria-labelledby="pillar-programmes" className="frame mt-24 md:mt-36">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <h2 id="pillar-programmes" className="text-5xl leading-none md:text-6xl">
            {words('work.pillar_programmes')}
          </h2>
          {mine(programmes).length > 0 && <SiteTextLink to={`/programmes?pillar=${pillar.slug}`}>{words('work.pillar_all_programmes')}</SiteTextLink>}
        </div>
        <Listing list={programmes} items={mine(programmes)} none={words('work.pillar_programmes_none')}>
          {(item) => <ProgrammeRow key={item.id} item={item} compact />}
        </Listing>
      </section>

      <section aria-labelledby="pillar-publications" className="frame mt-24 md:mt-32">
        <h2 id="pillar-publications" className="text-5xl leading-none md:text-6xl">
          {words('work.pillar_publications')}
        </h2>
        <Listing list={publications} items={mine(publications)} none={words('work.pillar_publications_none')}>
          {(item) => <PublicationRow key={item.id} item={item} compact />}
        </Listing>
      </section>

      <Neighbours pillar={pillar} pillars={pillars.items} />
    </article>
  )
}

/** A short list under a pillar. Its loading shape is a few ruled lines. */
function Listing({ list, items, none, children }: { list: KindList; items: ContentItem[]; none: string; children: (item: ContentItem) => ReactNode }) {
  const words = useWords()
  if (list.loading)
    return (
      <Loading>
        <div className="mt-10 flex flex-col">
          {[0, 1].map((n) => (
            <div key={n} className="flex flex-col gap-3 parted py-8">
              <Blank className="h-9 w-2/3" />
              <Blank className="h-5 w-1/2" />
            </div>
          ))}
        </div>
      </Loading>
    )
  if (list.error)
    return (
      <div role="alert" className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-8">
        <p className="text-lg text-muted">
          {words('home.error')} {list.error.message}
        </p>
        <button type="button" onClick={list.reload} className="min-h-11 text-sm font-semibold underline decoration-accent underline-offset-8">
          {words('home.retry')}
        </button>
      </div>
    )
  if (items.length === 0) return <p className="mt-8 border-t pt-8 text-lg text-muted">{none}</p>
  return <ol className="mt-10 border-b">{items.map(children)}</ol>
}

function Neighbours({ pillar, pillars }: { pillar: ContentItem; pillars: ContentItem[] }) {
  const words = useWords()
  const at = pillars.findIndex(({ id }) => id === pillar.id)
  if (at < 0 || pillars.length < 2) return null
  const before = pillars[(at - 1 + pillars.length) % pillars.length]!
  const after = pillars[(at + 1) % pillars.length]!
  const side = (item: ContentItem, label: string, forward: boolean) => (
    <Link to={pathOf(item)} className={`group flex flex-col gap-3 py-10 md:py-14 ${forward ? 'md:items-end md:text-right' : ''}`}>
      <span className="flex items-center gap-2 text-sm text-muted">
        {!forward && <ArrowLeft aria-hidden size={16} strokeWidth={1.75} className="text-accent transition-transform duration-300 group-hover:-translate-x-1" />}
        {label}
        {forward && <ArrowRight aria-hidden size={16} strokeWidth={1.75} className="text-accent transition-transform duration-300 group-hover:translate-x-1" />}
      </span>
      <span dir="auto" className="max-w-[18ch] font-display text-3xl leading-[1.05] underline decoration-transparent decoration-1 underline-offset-[0.14em] transition-colors duration-500 group-hover:decoration-accent md:text-5xl">
        {numberOf(item) !== null && <span className="text-accent lining-nums">{numberOf(item)} </span>}
        {item.title}
      </span>
    </Link>
  )
  return (
    <nav aria-label={words('work.all_pillars')} className="frame mt-24 grid border-t md:mt-36 md:grid-cols-2 md:gap-x-12">
      {side(before, words('work.previous_pillar'), false)}
      <div className="max-md:border-t">{side(after, words('work.next_pillar'), true)}</div>
    </nav>
  )
}
