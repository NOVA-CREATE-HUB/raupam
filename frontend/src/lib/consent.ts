import { useSyncExternalStore } from 'react'
import { recall, remember } from './storage'

/** "all" lets YouTube and Vimeo players load. "essential" keeps to what the site itself needs. */
export type CookieChoice = 'all' | 'essential'

export const COOKIE_KEY = 'raupam-cookies'
const listeners = new Set<() => void>()
let asking = false

const read = (): CookieChoice | null => {
  const kept = recall(COOKIE_KEY)
  return kept === 'all' || kept === 'essential' ? kept : null
}
const tell = () => listeners.forEach((listener) => listener())
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function chooseCookies(choice: CookieChoice) {
  remember(COOKIE_KEY, choice)
  asking = false
  tell()
}

/** The footer link: shows the banner again, so a choice can be changed. */
export function askAboutCookies() {
  asking = true
  tell()
}

export const useCookieChoice = () => useSyncExternalStore(subscribe, read, () => null)
export const useAskingAboutCookies = () => useSyncExternalStore(subscribe, () => asking, () => false)
