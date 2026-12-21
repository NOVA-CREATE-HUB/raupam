import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { pathOf } from '../../lib/content'
import { useWords } from '../../lib/settings'
import type { PillarDetails } from '../../../../backend/src/shared/kinds'
import { numberOf, PartHead, PartStatus, usePublished } from './parts'

/** The kente dyes in turn, one thread of colour along the top of each pillar. */
const DYES = ['bg-accent', 'bg-gold', 'bg-leaf', 'bg-sun', 'bg-ink', 'bg-accent']

/** Every pillar by number and name, each opening its own page. Each draws the hairlines around it, so a last row that is not full ends where its pillars do. */
export function HomePillars() {
  const { items, loading, error, reload } = usePublished('pillar', 24)
  const words = useWords()
  if (loading || error) return <PartStatus error={error} retry={reload} />
  if (!items.length) return null

  return (
    <section data-part="pillars" id="pillars" aria-labelledby="pillars-title" className="py-20 lg:py-32">
      <div className="frame max-w-none">
        <PartHead
          id="pillars-title"
          title={words('home.pillars_heading', { count: items.length })}
          intro={words('home.pillars_intro')}
          link={{ to: '/work?tab=pillars', label: words('home.pillars_link') }}
        />
        <ul className="mt-12 grid gap-px overflow-clip border-t pb-px sm:grid-cols-2 lg:mt-16 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((pillar, index) => {
            const mission = (pillar.details as Partial<PillarDetails>).mission || pillar.summary
            return (
              <li key={pillar.id} className="shadow-[0_0_0_1px_var(--line)]">
                <Link to={pathOf(pillar)} className="group relative grid h-full grid-cols-[2.5rem_1fr_auto] items-baseline gap-x-2 py-4 sm:flex sm:min-h-56 sm:flex-col sm:items-stretch sm:gap-3 sm:px-6 sm:py-8 xl:min-h-64">
                  <span aria-hidden="true" className={`absolute top-0 left-0 h-0.5 w-0 transition-[width] duration-500 ease-out group-hover:w-full group-focus-visible:w-full ${DYES[index % DYES.length]}`} />
                  <span className="flex items-baseline justify-between gap-4 max-sm:contents">
                    <span className="font-display text-xl text-muted tabular-nums lining-nums">{numberOf(pillar) || index + 1}</span>
                    <ArrowUpRight size={18} strokeWidth={1.5} aria-hidden="true" className="text-muted transition-colors duration-300 group-hover:text-accent max-sm:col-start-3 max-sm:row-start-1 max-sm:self-center" />
                  </span>
                  <span dir="auto" className="font-display text-2xl leading-[1.05] font-medium text-balance max-sm:col-start-2 max-sm:row-start-1 sm:text-[1.75rem] underline decoration-transparent decoration-1 underline-offset-[0.2em] transition-colors duration-300 group-hover:decoration-accent sm:mt-auto">
                    {pillar.title}
                  </span>
                  {mission && <span className="line-clamp-3 text-[0.9375rem] leading-relaxed text-muted max-sm:hidden">{mission}</span>}
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
