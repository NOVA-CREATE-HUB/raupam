import { ChevronDown, Menu, X } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Band } from '../components/Cloth'
import { ThemeToggle } from '../components/ThemeToggle'
import { ButtonLink } from '../components/ui/Button'
import { isPage } from '../lib/content'
import { useSettings, useWords } from '../lib/settings'
import type { Settings } from '../lib/types'
import { Logo } from './Logo'

type Item = Settings['navigation']['items'][number]

const linkStyle =
  'inline-flex min-h-11 items-center text-sm font-medium underline decoration-transparent decoration-1 underline-offset-[10px] transition-colors duration-300 hover:decoration-accent aria-[current=page]:decoration-accent aria-[current=page]:decoration-2'

export function SiteNavLink({ item, className }: { item: Item; className: string }) {
  const { pathname, search } = useLocation()
  const [path, query] = item.href.split('?')
  // A link to one tab is only the current one while that tab is open.
  if (query && isPage(item.href) && !item.href.includes('#')) {
    const open = new URLSearchParams(search)
    const current = path === pathname && [...new URLSearchParams(query)].every(([name, value]) => open.get(name) === value)
    return (
      <Link to={item.href} aria-current={current ? 'page' : undefined} className={className}>
        {item.label}
      </Link>
    )
  }
  return isPage(item.href) && !item.href.includes('#') ? (
    <NavLink to={item.href} end={item.href === '/'} className={className}>
      {item.label}
    </NavLink>
  ) : (
    <a href={item.href} className={className}>
      {item.label}
    </a>
  )
}

/** The pixels there are for links beside the logo on a small laptop, and on a wider screen. */
export const MENU_ROOM = { lg: 480, xl: 640 }

/** How many links fit in this many pixels, leaving room for "More" when it is needed. */
export function countThatFit(items: Pick<Item, 'label'>[], room: number) {
  const widths = items.map((item) => item.label.length * 7.4 + 22)
  const total = widths.reduce((sum, width) => sum + width, 0)
  if (total < room) return items.length
  let used = 72
  return widths.findIndex((width) => (used += width) > room)
}

/** The brand on the left, the sections beside the button to join. On a phone the menu opens over the page. */
export function SiteHeader() {
  const { brand, navigation, features } = useSettings().settings
  const words = useWords()
  const [open, setOpen] = useState(false)
  const { items } = navigation
  const fits = { lg: countThatFit(items, MENU_ROOM.lg), xl: countThatFit(items, MENU_ROOM.xl) }

  return (
    <header className="sticky top-0 z-40 border-b bg-bg transition-colors duration-400">
      <div className="frame relative flex h-18 max-w-none items-center gap-4">
        <button onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={words('header.open_menu')} className="-ml-3 grid size-11 place-items-center lg:hidden">
          <Menu size={22} strokeWidth={1.5} />
        </button>
        <Link to="/" aria-label={words('header.home', { name: `${brand.name} ${brand.full_name}`.trim() })} className="flex min-h-11 items-center max-lg:absolute max-lg:left-1/2 max-lg:-translate-x-1/2">
          <Logo full />
        </Link>
        <nav aria-label={words('header.menu')} className={`ml-auto hidden gap-5 lg:flex ${items.length === fits.xl ? 'xl:gap-7' : ''}`}>
          {items.slice(0, fits.xl).map((item, i) => (
            <SiteNavLink key={item.label + item.href} item={item} className={`${linkStyle} whitespace-nowrap ${i < fits.lg ? '' : 'max-xl:hidden'}`} />
          ))}
          {fits.lg < items.length && <More items={items} fits={fits} />}
        </nav>
        <div className="ml-auto flex items-center justify-end gap-2 sm:gap-4 lg:ml-4">
          {features.theme_switch && <ThemeToggle className="-mr-3 sm:mr-0" />}
          {navigation.cta_label && (
            <div className="hidden sm:block">
              <ButtonLink to={navigation.cta_href}>{navigation.cta_label}</ButtonLink>
            </div>
          )}
        </div>
      </div>
      {/* Too narrow for them beside the logo, so the full name and strapline stand under it. */}
      {brand.full_name && (
        <p className="frame -mt-2.5 pb-2.5 text-center text-[0.6875rem] leading-snug text-balance text-muted md:hidden">
          <span className="line-clamp-2 font-medium">{brand.full_name}</span>
          {brand.strapline && <span className="line-clamp-2">{brand.strapline}</span>}
        </p>
      )}
      {open && <Drawer onClose={() => setOpen(false)} />}
    </header>
  )
}

/** The links there is no room for. */
function More({ items, fits }: { items: Item[]; fits: { lg: number; xl: number } }) {
  const words = useWords()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const { pathname } = useLocation()
  const id = useId()

  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const outside = (event: Event) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={box} className={`relative ${fits.xl === items.length ? 'xl:hidden' : ''}`}>
      <button ref={button} type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className={`${linkStyle} gap-1`}>
        {words('header.more')} <ChevronDown size={15} strokeWidth={1.75} aria-hidden="true" className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>
      <ul id={id} hidden={!open} className="absolute top-full left-0 mt-3 min-w-52 border border-line bg-bg px-5 py-2">
        {items.slice(fits.lg).map((item, i) => (
          <li key={item.label + item.href} className={i + fits.lg < fits.xl ? 'xl:hidden' : ''}>
            <SiteNavLink item={item} className={`${linkStyle} w-full`} />
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The browser's own modal dialog keeps focus inside, closes on Escape and gives focus back. */
function Drawer({ onClose }: { onClose: () => void }) {
  const { navigation, contact, features, brand } = useSettings().settings
  const words = useWords()
  const ref = useRef<HTMLDialogElement>(null)
  const { pathname } = useLocation()
  const [openedAt] = useState(pathname)

  // A layout effect, because focus can only go back while the dialog is still in the page.
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    document.documentElement.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.documentElement.style.overflow = ''
    }
  }, [])

  useEffect(() => {
    if (pathname !== openedAt) onClose()
  }, [pathname, openedAt, onClose])

  return (
    <dialog
      ref={ref}
      aria-label={words('header.menu')}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-bg text-ink"
    >
      <div className="flex min-h-full flex-col">
        <div className="frame flex h-18 shrink-0 items-center justify-between border-b">
          <button onClick={onClose} aria-label={words('header.close_menu')} className="-ml-3 grid size-11 place-items-center">
            <X size={22} strokeWidth={1.5} />
          </button>
          {features.theme_switch && <ThemeToggle className="-mr-3" />}
        </div>
        {/* A tap on the page you are already on should close the menu too. */}
        <nav aria-label={words('header.menu')} className="frame flex-1 py-4" onClick={(event) => (event.target as Element).closest('a') && onClose()}>
          <ul>
            {navigation.items.map((item) => (
              <li key={item.label + item.href} className="border-b">
                <SiteNavLink item={item} className="flex min-h-16 items-center border-l-2 border-transparent font-display text-[2.5rem] leading-none font-medium aria-[current=page]:border-accent aria-[current=page]:pl-4" />
              </li>
            ))}
          </ul>
          {navigation.cta_label && (
            <ButtonLink to={navigation.cta_href} className="mt-8 w-full">
              {navigation.cta_label}
            </ButtonLink>
          )}
          {contact.email && (
            <a href={`mailto:${contact.email}`} className="mt-4 flex min-h-11 items-center justify-center text-sm break-all">
              {contact.email}
            </a>
          )}
          {brand.full_name && <p className="mt-8 text-center text-sm text-balance text-muted">{brand.full_name}</p>}
        </nav>
        <Band />
      </div>
    </dialog>
  )
}
