import { ChevronRight, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Band } from '../../components/Cloth'
import { useSettings } from '../../lib/settings'
import type { Role } from '../../lib/types'
import { allows, isCurrent, NAVIGATION, useEditingKind, type NavItem } from './navigation'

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

/**
 * The logo, or the one uploaded in Brand settings. The emblem's figures are nearly black and the rail is
 * dark in both themes, so it stands on a linen plate.
 */
function BrandMark({ narrow }: { narrow?: boolean }) {
  const { brand } = useSettings().settings
  const plate = 'grid shrink-0 place-items-center rounded-md bg-on-rail'
  const lettering = !narrow && !brand.logo_url
  return (
    <Link to="/admin" className="flex min-h-12 min-w-0 items-center gap-3 rounded-md">
      {brand.logo_url ? (
        <span className={`${plate} h-12 px-2 ${narrow ? 'w-12' : 'max-w-48'}`}>
          <img src={brand.logo_url} alt={brand.name} className="max-h-9 w-auto max-w-full object-contain" />
        </span>
      ) : (
        <span className={`${plate} size-12`}>
          <img src="/images/derived/emblem-160.webp" alt={brand.name} width={40} height={32} />
        </span>
      )}
      {lettering && (
        <span className="flex min-w-0 flex-col gap-1.5">
          <span aria-hidden="true" className="block aspect-[800/161] w-28 bg-on-rail" style={{ mask: 'url(/images/derived/wordmark.webp) left center / contain no-repeat' }} />
          <span className="text-xs font-medium tracking-wide text-on-rail/65">Admin</span>
        </span>
      )}
      <span className="sr-only">, dashboard</span>
    </Link>
  )
}

const FOLDED_KEY = 'raupam-admin-folded'

/** Groups folded away by hand. A group with the current page in it always shows. */
function useFolded() {
  const [folded, setFolded] = useState<ReadonlySet<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(FOLDED_KEY) ?? '["Our work"]') as string[])
    } catch {
      return new Set(['Our work'])
    }
  })
  const toggle = useCallback(
    (heading: string) =>
      setFolded((current) => {
        const next = new Set(current)
        if (!next.delete(heading)) next.add(heading)
        localStorage.setItem(FOLDED_KEY, JSON.stringify([...next]))
        return next
      }),
    [],
  )
  return [folded, toggle] as const
}

function NavLink({ item, current, waiting, narrow }: { item: NavItem; current: boolean; waiting?: number; narrow?: boolean }) {
  const { to, label, icon: Icon, count } = item
  return (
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
            narrow ? 'absolute top-2 right-2 size-2 rounded-full bg-gold' : 'min-w-6 rounded-full bg-on-rail px-1.5 text-center text-xs leading-5 font-semibold text-rail'
          }
        >
          <span className={narrow ? 'sr-only' : ''}>{waiting > 99 ? '99+' : waiting}</span>
          <span className="sr-only"> {COUNT_LABELS[count]}</span>
        </span>
      ) : null}
    </Link>
  )
}

function Navigation({ role, counts, narrow }: SidebarProps) {
  const { pathname, search } = useLocation()
  const editing = useEditingKind()
  const [folded, toggle] = useFolded()
  const groups = NAVIGATION.map((group) => {
    const shown = group.items.filter((item) => allows(role, item.role))
    const currents = shown.map((item) => isCurrent(item, pathname, search, editing))
    return { ...group, shown, currents, hasCurrent: currents.some(Boolean) }
  })
  // Arriving on a page inside a folded group opens the group, so the current page is in view. It can be folded again.
  const unfold = groups.find(({ heading, folds, hasCurrent }) => folds && heading && hasCurrent && folded.has(heading))?.heading
  const place = `${pathname}${search}${editing ?? ''}`
  const unfolded = useRef('')
  useEffect(() => {
    if (!unfold || unfolded.current === place) return
    unfolded.current = place
    toggle(unfold)
  }, [unfold, place, toggle])

  return (
    <nav aria-label="CMS" className="flex-1 overflow-y-auto overflow-x-hidden px-3 pt-5 pb-6">
      {groups.map(({ heading, folds, shown, currents }) => {
        if (shown.length === 0) return null
        const open = !folds || !heading || !folded.has(heading)
        const listId = `menu-${(heading ?? 'top').replaceAll(' ', '-').toLowerCase()}`
        const FoldIcon = folds?.icon
        return (
          <div key={heading ?? 'top'} className="mb-6">
            {heading &&
              (folds ? (
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={listId}
                  onClick={() => toggle(heading)}
                  title={narrow ? heading : undefined}
                  className={`group mb-1.5 flex w-full items-center gap-2 rounded-md text-xs font-medium text-on-rail/60 transition-colors hover:text-on-rail ${
                    narrow ? 'min-h-11 justify-center' : 'min-h-8 px-3'
                  }`}
                >
                  {narrow && FoldIcon ? (
                    <>
                      <FoldIcon size={18} strokeWidth={1.6} aria-hidden="true" className={open ? 'hidden' : ''} />
                      {open && <hr className="w-full border-on-rail/15" />}
                      <span className="sr-only">{heading}</span>
                    </>
                  ) : (
                    <>
                      <span className="flex-1 text-left">{heading}</span>
                      <ChevronRight size={14} aria-hidden="true" className={`transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
                    </>
                  )}
                </button>
              ) : narrow ? (
                <hr className="mx-3 mb-4 border-on-rail/15" />
              ) : (
                <p className="mb-1.5 px-3 text-xs font-medium text-on-rail/60">{heading}</p>
              ))}
            <ul id={listId} hidden={!open} className="flex flex-col gap-0.5">
              {shown.map((item, i) => (
                <li key={item.to}>
                  <NavLink item={item} current={currents[i]!} waiting={item.count ? counts[item.count] : 0} narrow={narrow} />
                </li>
              ))}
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
      <div className={`flex h-20 shrink-0 items-center ${props.narrow ? 'justify-center' : 'px-5'}`}>
        <BrandMark narrow={props.narrow} />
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
      className="m-0 h-dvh max-h-none w-[min(19rem,86vw)] max-w-none bg-rail text-on-rail transition-transform duration-300 ease-out backdrop:bg-[#1a0403]/60 open:flex open:flex-col starting:open:-translate-x-full"
    >
      <RailBand />
      <div className="flex h-20 shrink-0 items-center justify-between gap-3 pr-3 pl-5">
        <BrandMark />
        <button onClick={onClose} aria-label="Close menu" className="grid size-11 place-items-center rounded-md hover:bg-on-rail/10">
          <X size={20} strokeWidth={1.6} />
        </button>
      </div>
      <Navigation {...props} narrow={false} />
    </dialog>
  )
}
