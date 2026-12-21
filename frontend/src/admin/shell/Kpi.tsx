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

const BOX = 'flex h-full flex-col rounded-lg bg-surface p-4 shadow-soft sm:p-5 md:p-6'

export function Kpi({ label, value, note, to, waiting }: KpiProps) {
  const body = (
    <>
      <span className="flex items-start justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-medium text-muted">
          {waiting && <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-accent" />}
          {label}
        </span>
        {to && (
          <ArrowUpRight
            size={18}
            strokeWidth={1.6}
            aria-hidden="true"
            className="-mt-0.5 -mr-1 shrink-0 text-muted transition-[color,translate] duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
          />
        )}
      </span>
      <span className="mt-3 block font-display text-[2.75rem] leading-none font-medium lining-nums tabular-nums sm:mt-5 sm:text-5xl md:text-6xl">{value.toLocaleString('en-GB')}</span>
      <span className="mt-auto block pt-2.5 text-sm text-muted sm:pt-4">{note}</span>
    </>
  )
  return (
    <li>
      {to ? (
        <Link to={to} className={`group ${BOX} transition-shadow duration-300 hover:ring-1 hover:ring-line`}>
          {body}
        </Link>
      ) : (
        <div className={BOX}>{body}</div>
      )}
    </li>
  )
}

/** Four across for four cards and three for three or six, so that no row is left half empty. */
const COLUMNS: Record<number, string> = {
  3: 'sm:grid-cols-3',
  4: 'sm:grid-cols-2 xl:grid-cols-4',
  6: 'sm:grid-cols-2 xl:grid-cols-3',
}

export function KpiGrid({ label, cards }: { label: string; cards: KpiProps[] }) {
  return (
    <ul aria-label={label} className={`grid grid-cols-1 gap-3 sm:gap-4 md:gap-5 ${COLUMNS[cards.length] ?? 'sm:grid-cols-2 xl:grid-cols-3'}`}>
      {cards.map((card) => (
        <Kpi key={card.label} {...card} />
      ))}
    </ul>
  )
}

export function KpiSkeleton({ count }: { count: number }) {
  return (
    <div aria-busy="true" aria-label="Loading" className={`grid animate-pulse grid-cols-1 gap-3 sm:gap-4 md:gap-5 ${COLUMNS[count] ?? 'sm:grid-cols-2 xl:grid-cols-3'}`}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="h-36 rounded-lg sm:h-44 bg-surface shadow-soft" />
      ))}
    </div>
  )
}
