import { ArrowRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Reveal } from '../../components/Reveal'
import { useWords } from '../../lib/settings'
import type { ContentItem } from '../../lib/types'
import { Blank, SampleTag } from '../SectionParts'
import { detailsOf, listOf, numberOf, pathOf, type KindList } from './data'
import { Fact, ListsState, RuledList } from './Parts'

/** The 12 pillars, with an index that follows the reader down the page. */
export function PillarsPanel({ list }: { list: KindList }) {
  const words = useWords()
  const pillars = list.items
  const seen = useSeen(pillars.map((pillar) => pillar.slug))
  return (
    <ListsState lists={[list]} empty={words('work.pillars_empty')} skeleton={<PillarsSkeleton />}>
      <div className="frame grid gap-x-12 gap-y-10 lg:grid-cols-12">
        <PillarIndex pillars={pillars} seen={seen} />
        <div className="lg:col-span-9">
          {words('work.pillars_intro') && <p className="mb-10 max-w-[46ch] font-display text-2xl leading-snug md:mb-14 md:text-3xl">{words('work.pillars_intro')}</p>}
          <ol>
            {pillars.map((pillar) => (
              <PillarEntry key={pillar.id} pillar={pillar} />
            ))}
          </ol>
        </div>
      </div>
    </ListsState>
  )
}

/** Which entry is being read: the last one whose top has passed a line a third of the way down the window. */
function useSeen(slugs: string[]) {
  const [seen, setSeen] = useState('')
  const key = slugs.join(' ')
  useEffect(() => {
    const entries = key
      .split(' ')
      .map((slug) => document.getElementById(slug))
      .filter((element): element is HTMLElement => Boolean(element))
    if (!entries.length) return
    let frame = 0
    const look = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const line = window.innerHeight / 3
        const passed = entries.filter((element) => element.getBoundingClientRect().top <= line)
        setSeen(passed.at(-1)?.id ?? '')
      })
    }
    look()
    window.addEventListener('scroll', look, { passive: true })
    window.addEventListener('resize', look)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', look)
      window.removeEventListener('resize', look)
    }
  }, [key])
  return seen
}

function PillarIndex({ pillars, seen }: { pillars: ContentItem[]; seen: string }) {
  const words = useWords()
  const { search } = useLocation()
  return (
    <nav aria-label={words('work.index_label')} className="lg:col-span-3">
      <ol className="grid grid-cols-1 border-t sm:grid-cols-2 sm:gap-x-8 lg:sticky lg:top-28 lg:grid-cols-1 lg:border-t-0">
        {pillars.map((pillar) => {
          const active = pillar.slug === seen
          return (
            <li key={pillar.id} className="border-b lg:border-b-0">
              <Link
                to={{ search, hash: `#${pillar.slug}` }}
                aria-current={active ? 'location' : undefined}
                className={`group flex min-h-11 items-baseline gap-3 py-2 text-sm leading-snug transition-colors duration-300 lg:py-1.5 ${active ? 'text-ink' : 'text-muted hover:text-ink'}`}
              >
                <span aria-hidden className={`w-5 shrink-0 text-right font-display text-lg lining-nums tabular-nums transition-colors duration-300 ${active ? 'text-accent' : ''}`}>
                  {numberOf(pillar) ?? ''}
                </span>
                <span dir="auto" className={`underline decoration-1 underline-offset-4 transition-colors duration-300 ${active ? 'font-semibold decoration-accent' : 'decoration-transparent group-hover:decoration-accent'}`}>
                  {pillar.title}
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function PillarEntry({ pillar }: { pillar: ContentItem }) {
  const words = useWords()
  const { mission, deployment, metric, structures } = detailsOf(pillar, 'pillar')
  const number = numberOf(pillar)
  const listed = listOf(structures)
  return (
    <li id={pillar.slug} className="scroll-mt-28 parted py-12 first:border-t-0 first:pt-0 max-lg:first:bg-none md:py-16 lg:first:border-t lg:first:pt-12">
      <Reveal className="grid gap-x-10 gap-y-8 md:grid-cols-9">
        <div className="md:col-span-5">
          <div className="flex items-start gap-5 md:gap-7">
            {number !== null && (
              <span aria-hidden className="-mt-1 w-[1.1em] shrink-0 font-display whitespace-nowrap text-6xl leading-none text-accent lining-nums md:text-7xl">
                {number}
              </span>
            )}
            <div className="min-w-0">
              <h2 className="text-[2rem] leading-[1.02] text-balance md:text-5xl">
                <Link to={pathOf(pillar)} className="underline decoration-transparent decoration-1 underline-offset-[0.14em] transition-colors duration-500 hover:decoration-accent">
                  {number !== null && <span className="sr-only">{words('work.pillar_number', { number })}: </span>}
                  <span dir="auto">{pillar.title}</span>
                </Link>
              </h2>
              {(mission || pillar.summary) && (
                <p dir="auto" className="mt-5 max-w-[40ch] text-lg leading-relaxed text-muted md:text-xl">
                  <span className="sr-only">{words('work.mission')}: </span>
                  {mission || pillar.summary}
                </p>
              )}
              {pillar.is_sample && (
                <p className="mt-5">
                  <SampleTag />
                </p>
              )}
              <Link to={pathOf(pillar)} className="group mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold">
                <span className="underline decoration-ink/35 underline-offset-8 transition-colors duration-300 group-hover:decoration-accent">
                  {words('work.pillar_link')}
                  <span className="sr-only">: {pillar.title}</span>
                </span>
                <ArrowRight aria-hidden size={16} strokeWidth={1.75} className="text-accent transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </div>
          </div>
        </div>
        <dl className="flex flex-col gap-7 md:col-span-4">
          <Fact label={words('work.structures')}>{listed.length > 0 && <RuledList items={listed} />}</Fact>
          <Fact label={words('work.deployment')}>{deployment && <p dir="auto" className="leading-relaxed">{deployment}</p>}</Fact>
          <Fact label={words('work.metric')}>{metric && <p dir="auto" className="border-l-2 border-gold pl-4 font-display text-2xl leading-snug">{metric}</p>}</Fact>
        </dl>
      </Reveal>
    </li>
  )
}

function PillarsSkeleton() {
  return (
    <div className="frame grid min-h-dvh gap-12 lg:grid-cols-12">
      <div className="hidden flex-col gap-3 lg:col-span-3 lg:flex">
        {Array.from({ length: 12 }, (_, i) => (
          <Blank key={i} className="h-5" />
        ))}
      </div>
      <div className="flex flex-col gap-16 lg:col-span-9">
        {[0, 1].map((n) => (
          <div key={n} className="grid gap-10 md:grid-cols-9">
            <div className="flex flex-col gap-4 md:col-span-5">
              <Blank className="h-14" />
              <Blank className="h-5" />
              <Blank className="h-5 w-3/4" />
            </div>
            <div className="flex flex-col gap-3 md:col-span-4">
              <Blank className="h-4 w-24" />
              <Blank className="h-24" />
              <Blank className="h-12" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
