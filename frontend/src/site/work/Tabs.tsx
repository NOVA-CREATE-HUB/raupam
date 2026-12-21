import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'

export interface Tab<K extends string> {
  key: K
  label: string
  /** Where the tab leads. A real address, so that each tab can be shared and reloaded. */
  href: string
  count?: number
}

const tabId = (base: string, key: string) => `${base}-tab-${key}`
export const panelId = (base: string) => `${base}-panel`

/**
 * Tabs that are links. They follow the tab pattern for screen readers and the keyboard: one stop in the
 * tab order, arrow keys, Home and End move between them and open the one they reach.
 */
export function Tabs<K extends string>({ id, label, tabs, current }: { id: string; label: string; tabs: Tab<K>[]; current: K }) {
  const navigate = useNavigate()
  const links = useRef<(HTMLAnchorElement | null)[]>([])

  const onKeyDown = (event: KeyboardEvent) => {
    const at = tabs.findIndex((tab) => tab.key === current)
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[event.key]
    if (to === undefined || event.altKey || event.metaKey || event.ctrlKey) return
    event.preventDefault()
    const next = (to + tabs.length) % tabs.length
    links.current[next]?.focus()
    navigate(tabs[next]!.href, { replace: true })
  }

  return (
    <div className="frame">
      <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="grid grid-cols-2 border-t md:flex md:gap-x-8 md:border-t-0 md:border-b">
        {tabs.map((tab, i) => {
          const active = tab.key === current
          return (
            <Link
              key={tab.key}
              ref={(element) => {
                links.current[i] = element
              }}
              to={tab.href}
              replace
              preventScrollReset
              role="tab"
              id={tabId(id, tab.key)}
              aria-selected={active}
              aria-controls={active ? panelId(id) : undefined}
              tabIndex={active ? 0 : -1}
              className={`group relative flex min-h-13 items-center gap-2 border-b text-sm font-semibold transition-colors duration-300 max-md:odd:border-r max-md:odd:pr-3 max-md:even:pl-4 md:min-h-14 md:border-b-0 md:text-base md:whitespace-nowrap ${active ? 'text-ink' : 'text-muted hover:text-ink'}`}
            >
              {tab.label}
              {tab.count !== undefined && <span className="font-normal text-muted tabular-nums">{tab.count}</span>}
              <span aria-hidden className={`absolute right-0 -bottom-px h-0.5 transition-colors duration-300 md:left-0 ${i % 2 ? 'left-4' : 'left-0'} ${active ? 'bg-accent' : 'bg-transparent group-hover:bg-line'}`} />
            </Link>
          )
        })}
      </div>
    </div>
  )
}

/** The part a tab shows. Labelled by its tab and reachable with the keyboard, as the pattern asks. */
export function TabPanel({ id, current, children }: { id: string; current: string; children: ReactNode }) {
  return (
    <div role="tabpanel" id={panelId(id)} aria-labelledby={tabId(id, current)} tabIndex={0} className="focus-visible:outline-offset-[-2px]">
      {children}
    </div>
  )
}
