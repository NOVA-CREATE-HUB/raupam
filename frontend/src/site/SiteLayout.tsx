import { Suspense, useEffect, useLayoutEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useSettings } from '../lib/settings'
import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'

/** theme.js cannot know the site's default on a first visit, so it is applied here unless the visitor has chosen. */
function useDefaultTheme(theme: 'system' | 'light' | 'dark') {
  useLayoutEffect(() => {
    if (localStorage.getItem('raupam-theme')) return
    const dark = theme === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : theme === 'dark'
    document.documentElement.classList.toggle('dark', dark)
  }, [theme])
}

function useFavicon(url: string) {
  useEffect(() => {
    if (url) document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]').forEach((link) => (link.href = url))
  }, [url])
}

/** After a page change, keyboard and screen reader users start at the new content. Gallery items open over the same page. */
function useFocusOnNavigation() {
  const main = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  const page = pathname.startsWith('/gallery') ? '/gallery' : pathname
  const last = useRef(page)
  useEffect(() => {
    if (last.current === page) return
    last.current = page
    main.current?.focus({ preventScroll: true })
  }, [page])
  return main
}

export function SiteLayout() {
  const { brand, notice } = useSettings().settings
  const main = useFocusOnNavigation()
  useDefaultTheme(brand.default_theme)
  useFavicon(brand.favicon_url)

  return (
    <>
      <a href="#main" className="fixed top-3 left-3 z-100 -translate-y-24 bg-button px-5 py-3 text-sm font-semibold text-on-button focus:translate-y-0">
        Skip to content
      </a>
      {notice.enabled && notice.text && (
        <aside aria-label="Site notice" className="border-b bg-surface px-5 py-2 text-center text-xs text-muted">
          {notice.text}
        </aside>
      )}
      <SiteHeader />
      <main ref={main} id="main" tabIndex={-1} className="overflow-x-clip outline-none">
        <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}>
          <Outlet />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  )
}
