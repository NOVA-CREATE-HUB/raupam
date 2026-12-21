import { Link } from 'react-router-dom'
import type { ContentItem, Term } from '../../lib/types'

export interface Choice {
  key: string
  label: string
  /** Shown before the label, such as a pillar's number. */
  lead?: string
  count: number
  href: string
}

/**
 * One row of filters, as links, so that every choice has its own address and works with the
 * keyboard and the back button. The label names the row for everyone, not just screen readers.
 */
export function Filters({ label, choices, chosen }: { label: string; choices: Choice[]; chosen: string }) {
  return (
    <nav aria-label={label} className="grid gap-x-8 gap-y-2 md:grid-cols-[9rem_1fr] md:items-baseline">
      <p aria-hidden className="text-sm font-semibold text-muted">
        {label}
      </p>
      <ul className="-ml-4 flex flex-wrap gap-y-1">
        {choices.map(({ key, label: name, lead, count, href }) => {
          const active = key === chosen
          return (
            <li key={key}>
              <Link
                to={href}
                replace
                preventScrollReset
                aria-current={active ? 'true' : undefined}
                className={`group flex min-h-11 items-center gap-2 px-4 py-2 text-sm font-semibold transition-colors duration-300 ${active ? 'bg-button text-on-button' : ''}`}
              >
                {lead && <span className={`shrink-0 font-display text-base font-normal lining-nums ${active ? '' : 'text-accent'}`}>{lead}</span>}
                <span className={`underline underline-offset-8 transition-colors duration-300 ${active ? 'decoration-transparent' : 'decoration-transparent group-hover:decoration-accent'}`}>{name}</span>
                <span className={`shrink-0 font-normal tabular-nums ${active ? '' : 'text-muted'} ${count === 0 && !active ? 'opacity-60' : ''}`}>
                  <span className="sr-only">, </span>
                  {count}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** The category in the address, and a choice for each category that these items carry. `counted` are the ones the other filters leave. */
export function categoryFilter(items: ContentItem[], counted: ContentItem[], pathname: string, params: URLSearchParams, all: string) {
  const used = new Map<string, Term>(items.flatMap((item) => item.categories.map((category) => [category.slug, category] as const)))
  const asked = params.get('category') ?? ''
  const chosen = used.has(asked) ? asked : ''
  const choices: Choice[] = [
    { key: '', label: all, count: counted.length, href: withParam(pathname, params, 'category', '') },
    ...[...used.values()]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(({ slug, name }) => ({ key: slug, label: name, count: counted.filter((item) => inCategory(item, slug)).length, href: withParam(pathname, params, 'category', slug) })),
  ]
  return { chosen, choices }
}

/** Whether an item carries the category. With none chosen, every item does. */
export const inCategory = (item: ContentItem, slug: string) => !slug || item.categories.some((category) => category.slug === slug)

/** The address of the list with one filter changed and the others kept. */
export function withParam(pathname: string, params: URLSearchParams, name: string, value: string) {
  const next = new URLSearchParams(params)
  if (value) next.set(name, value)
  else next.delete(name)
  const query = next.toString()
  return query ? `${pathname}?${query}` : pathname
}
