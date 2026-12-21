import { Link } from 'react-router-dom'
import { formatEvent } from '../../lib/content'
import { useWords } from '../../lib/settings'
import type { ContentItem } from '../../lib/types'
import { detailsOf, numberOf, pathOf, pillarOf, useKind, usePillars } from '../work/data'
import { Detail, ItemGate, NextItem, useItem, type FactRow } from '../work/Detail'
import { useLevelName } from './ProgrammeRow'

export default function ProgrammePage() {
  const state = useItem('initiative')
  return <ItemGate state={state}>{(item) => <Programme key={item.id} item={item} />}</ItemGate>
}

export function Programme({ item }: { item: ContentItem }) {
  const words = useWords()
  const levelName = useLevelName()
  const pillars = usePillars()
  const programmes = useKind('initiative')
  const pillar = pillarOf(item, pillars.items)
  const number = pillar ? numberOf(pillar) : null
  const facts: FactRow[] = [
    [words('programmes.level'), levelName(detailsOf(item, 'initiative').level)],
    [words('item.when'), item.event_date && formatEvent(item.event_date, words)],
    [words('item.where'), item.location],
  ]
  const kicker = pillar && (
    <Link to={pathOf(pillar)} className="group inline-flex min-h-11 items-baseline gap-3">
      <span className="sr-only">{words('programmes.pillar')}: </span>
      {number !== null && <span aria-hidden className="font-display text-3xl leading-none text-accent lining-nums">{number}</span>}
      <span className="font-semibold underline decoration-transparent underline-offset-8 transition-colors duration-300 group-hover:decoration-accent">{pillar.title}</span>
    </Link>
  )
  return (
    <>
      <Detail item={item} back={{ to: '/programmes', label: words('programmes.back') }} kicker={kicker} facts={facts} />
      <NextItem item={item} items={programmes.items} label={words('programmes.next')} />
    </>
  )
}
