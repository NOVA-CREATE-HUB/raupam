import { ArrowUpRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

export interface KpiProps {
  label: string
  value: number
  /** One short line that says what the number means today. */
  note: ReactNode
  /** The screen that lists what it counts, when this role may open it. */
  to?: string
  /** Something is waiting on a person. */
  waiting?: boolean
}

/** Rounded like the bell's panel and the chart, with a hairline edge. */
const BOX = 'flex h-full flex-col rounded-xl border bg-surface px-4 pt-3 pb-3.5 shadow-soft'

export function Kpi({ label, value, note, to, waiting }: KpiProps) {
  const body = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-[0.8125rem] leading-snug font-medium text-muted">
          {waiting && <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-accent" />}
          <span className="min-w-0">{label}</span>
        </span>
        {to && (
          <ArrowUpRight
            size={16}
            strokeWidth={1.6}
            aria-hidden="true"
            className="-mr-0.5 shrink-0 text-muted transition-[color,translate] duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
          />
        )}
      </span>
      {/* The number and its note side by side keep the card short and wide. */}
      <span className="mt-auto flex items-end gap-3 pt-2">
        <span className="shrink-0 font-display text-[2.25rem] leading-[0.85] font-medium lining-nums tabular-nums sm:text-[2.5rem]">{value.toLocaleString('en-GB')}</span>
        <span className="min-w-0 pb-px text-xs leading-snug text-muted">{note}</span>
      </span>
    </>
  )
  return (
    <li>
      {to ? (
        <Link to={to} className={`group ${BOX} transition-colors duration-300 hover:border-muted/45`}>
          {body}
        </Link>
      ) : (
        <div className={BOX}>{body}</div>
      )}
    </li>
  )
}

/**
 * Landscape cards: one across on phones, two on tablets and four from laptops up, whatever the sidebar's
 * width. Six cards make a full row of four and two more on the left of the next; no card is hidden.
 */
const GRID = 'grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4 lg:gap-4'

export function KpiGrid({ label, cards }: { label: string; cards: KpiProps[] }) {
  return (
    <ul aria-label={label} className={GRID}>
      {cards.map((card) => (
        <Kpi key={card.label} {...card} />
      ))}
    </ul>
  )
}

export function KpiSkeleton({ count }: { count: number }) {
  return (
    <div aria-busy="true" aria-label="Loading" className={`${GRID} animate-pulse`}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="h-[5.5rem] rounded-xl border bg-surface shadow-soft" />
      ))}
    </div>
  )
}
