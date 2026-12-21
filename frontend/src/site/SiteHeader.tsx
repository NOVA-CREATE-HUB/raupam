import { Menu, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Band } from '../components/Cloth'
import { ThemeToggle } from '../components/ThemeToggle'
import { ButtonLink } from '../components/ui/Button'
import { useSettings } from '../lib/settings'
import type { Settings } from '../lib/types'
import { Logo } from './Logo'

type Item = Settings['navigation']['items'][number]

const linkStyle =
  'inline-flex min-h-11 items-center text-sm font-medium underline decoration-transparent decoration-1 underline-offset-[10px] transition-colors duration-300 hover:decoration-accent aria-[current=page]:decoration-accent aria-[current=page]:decoration-2'

export function SiteNavLink({ item, className }: { item: Item; className: string }) {
  return item.href.startsWith('/') && !item.href.includes('#') ? (
    <NavLink to={item.href} end={item.href === '/'} className={className}>
      {item.label}
    </NavLink>
  ) : (
    <a href={item.href} className={className}>
      {item.label}
    </a>
  )
}

/** Navigation comes from the CMS, so the row opens up only where its labels fit beside the centred logo. */
function rowFrom(items: Item[]) {
  const length = items.reduce((sum, item) => sum + item.label.length * 7.4 + 20, 0)
  if (length < 390) return { row: 'lg:flex', menu: 'lg:hidden', gap: 'gap-5 xl:gap-8' }
  if (length < 500) return { row: 'xl:flex', menu: 'xl:hidden', gap: 'gap-5' }
  return { row: 'hidden', menu: '', gap: '' }
}

export function SiteHeader() {
  const { brand, navigation } = useSettings().settings
  const [open, setOpen] = useState(false)
  const { row, menu, gap } = rowFrom(navigation.items)

  return (
    <header className="sticky top-0 z-40 border-b bg-bg transition-colors duration-400">
      <div className="frame grid h-18 max-w-none grid-cols-[1fr_auto_1fr] items-center gap-4">
        <div className="flex items-center">
          <button onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label="Open menu" className={`-ml-3 grid size-11 place-items-center ${menu}`}>
            <Menu size={22} strokeWidth={1.5} />
          </button>
          <nav aria-label="Main" className={`hidden ${row} ${gap}`}>
            {navigation.items.map((item) => (
              <SiteNavLink key={item.label + item.href} item={item} className={linkStyle} />
            ))}
          </nav>
        </div>
        <Link to="/" aria-label={`${brand.name} home`} className="flex min-h-11 items-center">
          <Logo />
        </Link>
        <div className="flex items-center justify-end gap-2 sm:gap-4">
          <ThemeToggle className="-mr-3 sm:mr-0" />
          <div className="hidden sm:block">
            <ButtonLink to={navigation.cta_href}>{navigation.cta_label}</ButtonLink>
          </div>
        </div>
      </div>
      {open && <Drawer onClose={() => setOpen(false)} />}
    </header>
  )
}

/** The browser's own modal dialog keeps focus inside, closes on Escape and gives focus back. */
function Drawer({ onClose }: { onClose: () => void }) {
  const { navigation, contact } = useSettings().settings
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
      aria-label="Menu"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-bg text-ink"
    >
      <div className="flex min-h-full flex-col">
        <div className="frame flex h-18 shrink-0 items-center justify-between border-b">
          <button onClick={onClose} aria-label="Close menu" className="-ml-3 grid size-11 place-items-center">
            <X size={22} strokeWidth={1.5} />
          </button>
          <ThemeToggle className="-mr-3" />
        </div>
        {/* A tap on the page you are already on should close the menu too. */}
        <nav aria-label="Main" className="frame flex-1 py-4" onClick={(event) => (event.target as Element).closest('a') && onClose()}>
          <ul>
            {navigation.items.map((item) => (
              <li key={item.label + item.href} className="border-b">
                <SiteNavLink item={item} className="flex min-h-19 items-center border-l-2 border-transparent font-display text-5xl font-medium aria-[current=page]:border-accent aria-[current=page]:pl-4" />
              </li>
            ))}
          </ul>
          <ButtonLink to={navigation.cta_href} className="mt-8 w-full">
            {navigation.cta_label}
          </ButtonLink>
          {contact.email && (
            <a href={`mailto:${contact.email}`} className="mt-4 flex min-h-11 items-center justify-center text-sm break-all">
              {contact.email}
            </a>
          )}
        </nav>
        <Band />
      </div>
    </dialog>
  )
}
