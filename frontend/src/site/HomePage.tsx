import { Fragment, type ReactNode } from 'react'
import { useSettings } from '../lib/settings'
import type { HomePart } from '../lib/types'
import { usePageMeta } from '../lib/usePageMeta'
import { HomeHero } from './HomeHero'
import { HomeCounts } from './home/HomeCounts'
import { HomeEngines } from './home/HomeEngines'
import { HomeJoin } from './home/HomeJoin'
import { HomePillars } from './home/HomePillars'
import { HomePublications } from './home/HomePublications'
import { HomeRhythm } from './home/HomeRhythm'
import { HomeSymbol } from './home/HomeSymbol'

const PARTS: Record<HomePart, () => ReactNode> = {
  counts: HomeCounts,
  engines: HomeEngines,
  pillars: HomePillars,
  rhythm: HomeRhythm,
  publications: HomePublications,
  symbol: HomeSymbol,
  join: HomeJoin,
}

/** The opening, then the parts in the order chosen in the CMS. How neighbours meet is settled in styles.css, by `data-part`. */
export function HomePage() {
  usePageMeta()
  const { sections } = useSettings().settings
  return (
    <>
      <HomeHero />
      {sections.order.map((part) => {
        const Part = PARTS[part]
        return <Fragment key={part}>{Part && sections[part] && <Part />}</Fragment>
      })}
    </>
  )
}
