import type { ReactNode } from 'react'
import { LoadError, Loading, Notice } from '../SectionParts'
import type { KindList } from './data'

/**
 * Loading, error and empty states for a part built from one or more lists. The skeleton holds the
 * part's shape until every list has answered, so nothing jumps in later.
 */
export function ListsState({ lists, empty, skeleton, children }: { lists: KindList[]; empty: string; skeleton: ReactNode; children: ReactNode }) {
  if (lists.some((list) => list.loading)) return <Loading>{skeleton}</Loading>
  const failed = lists.find((list) => list.error)
  if (failed?.error) return <LoadError error={failed.error} retry={() => lists.forEach((list) => list.error && list.reload())} />
  if (lists.every((list) => list.items.length === 0)) return <Notice title={empty} />
  return <>{children}</>
}

/** A small label above a value, as in a catalogue entry. */
export function Label({ children, as: Tag = 'dt' }: { children: ReactNode; as?: 'dt' | 'p' | 'h3' | 'h4' }) {
  return <Tag className="text-sm font-semibold text-muted">{children}</Tag>
}

/** A short list set between hairlines. */
export function RuledList({ items, className = '' }: { items: string[]; className?: string }) {
  return (
    <ul className={`border-t text-[0.9375rem] leading-snug ${className}`}>
      {items.map((entry, i) => (
        <li key={i} dir="auto" className="border-b py-2.5">
          {entry}
        </li>
      ))}
    </ul>
  )
}

/** A label and its value, for a <dl>. Nothing is drawn when there is no value. */
export function Fact({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  if (children === null || children === undefined || children === '' || children === false) return null
  return (
    <div className={className}>
      <Label>{label}</Label>
      <dd className="mt-3">{children}</dd>
    </div>
  )
}
