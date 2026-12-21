import { Link } from 'react-router-dom'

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

/** The address of the list with one filter changed and the others kept. */
export function withParam(pathname: string, params: URLSearchParams, name: string, value: string) {
  const next = new URLSearchParams(params)
  if (value) next.set(name, value)
  else next.delete(name)
  const query = next.toString()
  return query ? `${pathname}?${query}` : pathname
}
