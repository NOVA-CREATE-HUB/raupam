import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useSettings } from './settings'

/** Keeps the tab title and description right as people move around. The server sets both on first load. */
export function usePageMeta(title?: string, description?: string) {
  const { settings } = useSettings()
  const { pathname } = useLocation()
  const { seo, brand } = settings
  const custom = seo.pages.find((page) => page.path === pathname)
  const fullTitle = custom?.title || (title ? `${title} | ${brand.name}` : seo.title)
  const fullDescription = custom?.description || description || seo.description

  useEffect(() => {
    document.title = fullTitle
    document.querySelector('meta[name="description"]')?.setAttribute('content', fullDescription)
  }, [fullTitle, fullDescription])
}
