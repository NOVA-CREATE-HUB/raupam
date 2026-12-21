import { Link } from 'react-router-dom'
import { useSettings, useWords } from '../../lib/settings'
import { Blank } from '../SectionParts'
import { usePublished } from './parts'

/** The mandate's four numbers, counted from what is published, each a way into its part. */
export function HomeCounts() {
  const { story, sections } = useSettings().settings
  const words = useWords()
  const engines = usePublished('engine')
  const pillars = usePublished('pillar')

  const counts = [
    { key: 'engines', count: engines.loading ? null : engines.items.length, label: words('home.count_engines'), to: sections.engines ? '#engines' : '/work' },
    { key: 'layers', count: story.structure.length, label: words('home.count_layers'), to: '/about#structure' },
    { key: 'stages', count: story.pipeline.length, label: words('home.count_stages'), to: '/about#pipeline' },
    { key: 'pillars', count: pillars.loading ? null : pillars.items.length, label: words('home.count_pillars'), to: sections.pillars ? '#pillars' : '/work?tab=pillars' },
  ].filter(({ count }) => count !== 0)
  if (!counts.length) return null

  return (
    <section data-part="counts" aria-label={words('home.counts_label')} className="border-y">
      <ul className="frame grid max-w-none grid-cols-2 lg:grid-cols-4">
        {counts.map(({ key, count, label, to }, i) => (
          <li key={key} className={`border-line ${i % 2 ? 'border-l' : ''} ${i > 1 ? 'border-t lg:border-t-0' : ''} ${i === 2 ? 'lg:border-l' : ''}`}>
            <Link to={to} className={`group flex h-full flex-col gap-2 py-7 pr-4 sm:py-9 lg:py-11 ${i % 2 ? 'pl-5' : 'pl-0'} ${i ? 'lg:pl-8' : 'lg:pl-0'}`}>
              {count === null ? (
                <Blank className="h-[clamp(3.5rem,7vw,6.5rem)] w-20 animate-pulse" />
              ) : (
                <span className="font-display text-[clamp(3.5rem,7vw,6.5rem)] leading-none font-medium tabular-nums lining-nums">{count}</span>
              )}
              <span className="text-sm font-semibold underline decoration-transparent underline-offset-8 transition-colors duration-300 group-hover:decoration-accent sm:text-base">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
