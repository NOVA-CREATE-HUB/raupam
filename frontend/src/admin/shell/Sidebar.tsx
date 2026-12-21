import { X } from 'lucide-react'
import { useEffect, useRef, type CSSProperties } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Band } from '../../components/Cloth'
import { useSettings } from '../../lib/settings'
import type { Role } from '../../lib/types'
import { allows, isCurrent, NAVIGATION } from './navigation'

export type Counts = Partial<Record<'messages' | 'review', number>>
const COUNT_LABELS = { messages: 'unread', review: 'awaiting review' }

interface SidebarProps {
  role: Role
  counts: Counts
  /** Icons only. */
  narrow?: boolean
}

/** Keeps its light-theme colours, because the rail is dark in both themes. */
const RailBand = () => (
  <div className="shrink-0" style={{ '--ink': 'var(--rail)' } as CSSProperties}>
    <Band className="block" />
  </div>
)

/** The supplied lettering, used as a mask so that it takes the rail's text colour. */
function Wordmark() {
  const { brand } = useSettings().settings
  return (
    <Link to="/admin" aria-label={`${brand.name} admin, dashboard`} className="inline-flex min-h-11 items-center">
      <span
        className="block aspect-[800/161] w-32 bg-on-rail"
        style={{ mask: 'url(/images/derived/wordmark.webp) left center / contain no-repeat' }}
      />
    </Link>
  )
}

function Navigation({ role, counts, narrow }: SidebarProps) {
  const { pathname } = useLocation()
  return (
    <nav aria-label="CMS" className="flex-1 overflow-y-auto overflow-x-hidden px-3 pt-5 pb-6">
      {NAVIGATION.map(({ heading, items }) => {
        const shown = items.filter((item) => allows(role, item.role))
        if (shown.length === 0) return null
        return (
          <div key={heading ?? 'top'} className="mb-6">
            {heading && (narrow ? <hr className="mx-3 mb-4 border-on-rail/15" /> : <p className="mb-1.5 px-3 text-xs font-medium text-on-rail/60">{heading}</p>)}
            <ul className="flex flex-col gap-0.5">
              {shown.map(({ to, label, icon: Icon, count }) => {
                const current = isCurrent(to, pathname)
                const waiting = count ? counts[count] : 0
                return (
                  <li key={to}>
                    <Link
                      to={to}
                      aria-current={current ? 'page' : undefined}
                      title={narrow ? label : undefined}
                      className={`relative flex min-h-11 items-center gap-3 rounded-md px-3 text-sm transition-colors duration-200 ${
                        current ? 'bg-on-rail/12 font-semibold text-on-rail' : 'font-medium text-on-rail/75 hover:bg-on-rail/7 hover:text-on-rail'
                      } ${narrow ? 'justify-center' : ''}`}
                    >
                      {current && <span className="absolute inset-y-2.5 -left-3 w-1 bg-gold" />}
                      <Icon size={18} strokeWidth={current ? 2 : 1.6} aria-hidden="true" className="shrink-0" />
                      <span className={narrow ? 'sr-only' : 'min-w-0 flex-1 truncate'}>{label}</span>
                      {count && waiting ? (
                        <span
                          className={
                            narrow
                              ? 'absolute top-2 right-2 size-2 rounded-full bg-gold'
                              : 'min-w-6 rounded-full bg-on-rail px-1.5 text-center text-xs leading-5 font-semibold text-rail'
                          }
                        >
                          <span className={narrow ? 'sr-only' : ''}>{waiting > 99 ? '99+' : waiting}</span>
                          <span className="sr-only"> {COUNT_LABELS[count]}</span>
                        </span>
                      ) : null}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}

export function Sidebar(props: SidebarProps) {
  return (
    <aside
      aria-label="Menu"
      className={`sticky top-0 hidden h-dvh shrink-0 flex-col overflow-hidden bg-rail text-on-rail transition-[width] duration-300 ease-out lg:flex ${props.narrow ? 'w-[4.75rem]' : 'w-64'}`}
    >
      <RailBand />
      <div className={`flex h-16 shrink-0 items-center ${props.narrow ? 'justify-center' : 'px-6'}`}>
        {props.narrow ? (
          <Link to="/admin" aria-label="Dashboard" className="grid size-11 place-items-center rounded-md bg-on-rail">
            <img src="/images/derived/emblem-160.webp" alt="" width={36} height={28} />
          </Link>
        ) : (
          <Wordmark />
        )}
      </div>
      <Navigation {...props} />
    </aside>
  )
}

/** The same menu on small screens. The browser's own dialog keeps focus inside, and closes on Escape. */
export function Drawer({ open, onClose, ...props }: SidebarProps & { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!open || !dialog) return
    const opener = document.activeElement as HTMLElement | null
    dialog.showModal()
    document.documentElement.style.overflow = 'hidden'
    const wide = matchMedia('(min-width: 64rem)')
    const closeWhenWide = () => wide.matches && onClose()
    wide.addEventListener('change', closeWhenWide)
    return () => {
      dialog.close()
      document.documentElement.style.overflow = ''
      wide.removeEventListener('change', closeWhenWide)
      opener?.focus({ preventScroll: true })
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <dialog
      ref={ref}
      aria-label="Menu"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => event.target === ref.current && onClose()}
      className="m-0 h-dvh max-h-none w-[min(19rem,86vw)] max-w-none bg-rail text-on-rail transition-transform duration-300 ease-out backdrop:bg-[#12100e]/60 open:flex open:flex-col starting:open:-translate-x-full"
    >
      <RailBand />
      <div className="flex h-16 shrink-0 items-center justify-between pr-3 pl-6">
        <Wordmark />
        <button onClick={onClose} aria-label="Close menu" className="grid size-11 place-items-center rounded-md hover:bg-on-rail/10">
          <X size={20} strokeWidth={1.6} />
        </button>
      </div>
      <Navigation {...props} narrow={false} />
    </dialog>
  )
}
