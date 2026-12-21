import { motion } from 'framer-motion'
import { ArrowUpRight, Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { ThemeToggle } from '../../components/ThemeToggle'
import type { Stats } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { onRefreshCounts, useStaff } from '../session'
import { Skeleton } from '../ui'
import { AlertBell } from './AlertBell'
import { allows, titleOf } from './navigation'
import { Drawer, Sidebar, type Counts } from './Sidebar'
import { UserMenu } from './UserMenu'
import { useTitle } from './useTitle'

const NARROW_KEY = 'raupam-admin-menu'

/** Figures beside the menu items. They keep their last value while a new one loads. */
function useCounts(section: string): Counts {
  const { role } = useStaff()
  const { data, reload } = useApi<Stats>(allows(role, 'admin') ? '/stats?days=7' : null)
  const first = useRef(true)

  useEffect(() => {
    if (!first.current) reload()
    first.current = false
  }, [section, reload])
  useEffect(() => {
    const stop = onRefreshCounts(reload)
    window.addEventListener('focus', reload)
    return () => {
      stop()
      window.removeEventListener('focus', reload)
    }
  }, [reload])

  return data ? { messages: data.unread_messages, review: data.content.pending } : {}
}

export function Shell({ onSignOut }: { onSignOut: () => void }) {
  const { role } = useStaff()
  const { pathname, search, key } = useLocation()
  const [narrow, setNarrow] = useState(() => localStorage.getItem(NARROW_KEY) === 'narrow')
  const [drawer, setDrawer] = useState(false)
  const main = useRef<HTMLElement>(null)

  // New content keeps its screen when its first save gives it an address, so both editor routes share a key.
  const [, , section = 'dashboard', item] = pathname.split('/')
  const screen = item ? `${section}/item` : section
  const counts = useCounts(section)
  useTitle(titleOf(pathname, search))

  const shownScreen = useRef(screen)
  useEffect(() => {
    if (shownScreen.current === screen) return
    shownScreen.current = screen
    main.current?.focus({ preventScroll: true })
  }, [screen])
  // By visit, not by address: the lists of content differ only in their query.
  useEffect(() => setDrawer(false), [key])
  const closeDrawer = useCallback(() => setDrawer(false), [])

  const toggleNarrow = () => {
    localStorage.setItem(NARROW_KEY, narrow ? 'wide' : 'narrow')
    setNarrow(!narrow)
  }

  const bar = 'size-11 place-items-center rounded-md text-muted transition-colors hover:bg-line/60 hover:text-ink'
  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        onClick={(event) => {
          event.preventDefault()
          main.current?.focus()
        }}
        className="fixed top-3 left-3 z-70 -translate-y-20 rounded-md bg-ink px-5 py-3 text-sm font-semibold text-bg focus:translate-y-0"
      >
        Skip to the page
      </a>
      <Sidebar role={role} counts={counts} narrow={narrow} />
      <Drawer open={drawer} onClose={closeDrawer} role={role} counts={counts} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center gap-1 border-b bg-bg px-3 md:px-6">
          <button onClick={() => setDrawer(true)} aria-label="Open menu" aria-haspopup="dialog" className={`grid lg:hidden ${bar}`}>
            <Menu size={20} strokeWidth={1.6} />
          </button>
          <button
            onClick={(event) => {
              toggleNarrow()
              // As with the theme switch: a click lets go of the focus, so later typing cannot press it again.
              if (event.detail > 0) event.currentTarget.blur()
            }}
            aria-label={narrow ? 'Widen the menu' : 'Narrow the menu'} className={`hidden lg:-ml-2 lg:grid ${bar}`}>
            {narrow ? <PanelLeftOpen size={19} strokeWidth={1.6} /> : <PanelLeftClose size={19} strokeWidth={1.6} />}
          </button>
          <a
            href="/"
            target="_blank"
            rel="noopener"
            className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted transition-colors hover:bg-line/60 hover:text-ink"
          >
            View site
            <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <AlertBell />
          <ThemeToggle className="rounded-md text-muted transition-colors hover:bg-line/60 hover:text-ink" />
          <UserMenu onSignOut={onSignOut} />
        </header>
        <main ref={main} id="main" tabIndex={-1} className="mx-auto w-full max-w-[96rem] flex-1 px-4 pt-7 pb-20 focus-visible:outline-none md:px-8 md:pt-10 2xl:px-12">
          <motion.div key={screen} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, ease: 'easeOut' }}>
            <Suspense fallback={<Skeleton />}>
              <Outlet />
            </Suspense>
          </motion.div>
        </main>
      </div>
    </div>
  )
}
