import { useSyncExternalStore } from 'react'
import { themeCss } from './colour'
import { remember } from './storage'
import type { Settings } from './types'

const root = document.documentElement
const listeners = new Set<() => void>()

const isDark = () => root.classList.contains('dark')

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Colours the browser's own bars like the page. */
const colourBrowser = () => document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim())

export function showDark(dark: boolean) {
  root.classList.toggle('dark', dark)
  colourBrowser()
  listeners.forEach((listener) => listener())
}

/** The first theme is set by public/theme.js, before React loads. */
export function useTheme() {
  const dark = useSyncExternalStore(subscribe, isDark)
  const toggle = () => {
    remember('raupam-theme', dark ? 'light' : 'dark')
    showDark(!dark)
  }
  return { dark, toggle }
}

/** The two original typefaces come with styles.css. */
const DISPLAY_FONTS = {
  cormorant: undefined,
  playfair: () => import('../fonts/playfair.css'),
  lora: () => import('../fonts/lora.css'),
  jakarta: () => import('../fonts/jakarta.css'),
}
const BODY_FONTS = {
  jakarta: undefined,
  inter: () => import('@fontsource-variable/inter/index.css'),
  source: () => import('../fonts/source.css'),
}

let declared: Promise<unknown> = Promise.resolve()
/** Settles once the chosen typefaces have been declared, so that effects measure the right letters. */
export const fontsDeclared = () => declared

/** The sheet public/theme.js made from the last visit's copy. Nothing else adopts one, and it wins over styles.css. */
function ownSheet() {
  const [made] = document.adoptedStyleSheets
  if (made) return made
  const sheet = new CSSStyleSheet()
  document.adoptedStyleSheets = [sheet]
  return sheet
}

/** Puts the colours and typefaces from the CMS on the page, and keeps what public/theme.js needs next time. */
export function applyTheme({ theme, brand, features }: Pick<Settings, 'theme' | 'brand' | 'features'>) {
  const css = themeCss(theme)
  ownSheet().replaceSync(css)
  colourBrowser()
  remember('raupam-theme-css', css)
  remember('raupam-default-theme', brand.default_theme)
  remember('raupam-theme-switch', features.theme_switch ? 'on' : 'off')
  declared = Promise.allSettled([DISPLAY_FONTS[theme.display_font]?.(), BODY_FONTS[theme.body_font]?.()])
}
