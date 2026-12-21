import { MotionConfig } from 'framer-motion'
import { Suspense, useEffect, useLayoutEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { ErrorBoundary } from '../components/ErrorBoundary'
import { useStill } from '../lib/motion'
import { useSettings, useWords } from '../lib/settings'
import { recall } from '../lib/storage'
import { showDark } from '../lib/theme'
import { CookieBanner } from './CookieBanner'
import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'
import { PageSkeleton } from './SiteSkeleton'

/**
 * theme.js cannot know the site's default on a first visit, so it is applied here unless the visitor has
 * chosen. With the light and dark button switched off, a choice made earlier no longer counts.
 */
function useDefaultTheme(theme: 'system' | 'light' | 'dark', free: boolean) {
  useLayoutEffect(() => {
    const chosen = recall('raupam-theme')
    if (free && chosen) return
    showDark(theme === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : theme === 'dark')
    // Staff keep their own choice in the CMS.
    return () => {
      if (chosen) showDark(chosen === 'dark')
    }
  }, [theme, free])
}

/** The icons in index.html, for when an uploaded one is taken away again. */
const ICONS: Record<string, string> = { icon: '/favicon-32.png', 'apple-touch-icon': '/favicon-180.png' }

function useFavicon(url: string) {
  useEffect(() => {
    document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]').forEach((link) => {
      const wanted = url || ICONS[link.rel]!
      if (link.getAttribute('href') !== wanted) link.href = wanted
    })
  }, [url])
}

/** After a page change, keyboard and screen reader users start at the new content. Library items open over the same page. */
function useFocusOnNavigation() {
  const main = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  const page = pathname.startsWith('/library') ? '/library' : pathname
  const last = useRef(page)
  useEffect(() => {
    if (last.current === page) return
    last.current = page
    main.current?.focus({ preventScroll: true })
  }, [page])
  return main
}

export function SiteLayout() {
  const { brand, notice, features } = useSettings().settings
  const words = useWords()
  const main = useFocusOnNavigation()
  const { pathname } = useLocation()
  // The CMS decides how its previews are lit.
  useDefaultTheme(brand.default_theme, features.theme_switch || pathname.startsWith('/preview/'))
  useFavicon(brand.favicon_url)
  const still = useStill()
  // Only the public site keeps still: the CMS goes on moving as usual.
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('still', !features.motion)
    return () => document.documentElement.classList.remove('still')
  }, [features.motion])

  return (
    <MotionConfig reducedMotion={still ? 'always' : 'user'}>
      <a href="#main" className="fixed top-3 left-3 z-100 -translate-y-24 bg-button px-5 py-3 text-sm font-semibold text-on-button focus:translate-y-0">
        {words('header.skip')}
      </a>
      {notice.enabled && notice.text && (
        <aside aria-label={words('header.notice')} className="border-b bg-surface px-5 py-2 text-center text-xs text-muted">
          {notice.text}
        </aside>
      )}
      <SiteHeader />
      <main ref={main} id="main" tabIndex={-1} className="overflow-x-clip outline-none">
        <ErrorBoundary at={pathname}>
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <SiteFooter />
      <CookieBanner />
    </MotionConfig>
  )
}
