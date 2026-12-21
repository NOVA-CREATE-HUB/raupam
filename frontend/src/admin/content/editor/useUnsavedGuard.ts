import { useContext, useEffect, useRef, useState } from 'react'
import { UNSAFE_NavigationContext as NavigationContext, useLocation } from 'react-router-dom'

/**
 * Stops people leaving with unsaved work: links, the back button, and closing or reloading the tab.
 *
 * React Router's own useBlocker needs a data router, and this app uses BrowserRouter. So links are
 * held back at the router's push and replace. The back button cannot be held back: by the time a
 * page hears of it, the router has already moved. Instead a copy of the current history entry is
 * added on top, so the first step back lands on the same page, and the question is asked there.
 *
 * `pending` is true while somebody is being asked; call `leave` or `stay` with their answer.
 */
export function useUnsavedGuard(dirty: boolean) {
  const { navigator } = useContext(NavigationContext)
  const { pathname } = useLocation()
  const [pending, setPending] = useState<{ go: () => void }>()
  const guard = useRef({ released: false, copied: false })

  useEffect(() => {
    if (!dirty) return
    const state = guard.current
    const { push, replace } = navigator
    const { history } = window
    const opensHistory = history.length === 1

    const addCopy = () => {
      history.pushState(history.state, '')
      state.copied = true
    }
    state.released = false
    history.scrollRestoration = 'manual' // stepping off the copy must not move the page
    addCopy()

    navigator.push = (to, value, options) => {
      if (state.released) push.call(navigator, to, value, options)
      // Taking the copy's place leaves the history as it would have been without it.
      else setPending({ go: () => replace.call(navigator, to, value, options) })
    }
    navigator.replace = (to, value, options) => {
      if (state.released) replace.call(navigator, to, value, options)
      else setPending({ go: () => replace.call(navigator, to, value, options) })
    }
    const onPopState = () => {
      if (state.released) return
      addCopy()
      setPending({ go: () => (opensHistory ? replace.call(navigator, '/admin/content') : history.go(-2)) })
    }
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault()

    window.addEventListener('popstate', onPopState)
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      navigator.push = push
      navigator.replace = replace
      window.removeEventListener('popstate', onPopState)
      window.removeEventListener('beforeunload', onBeforeUnload)
      if (state.copied) void removeCopy(state)
      else history.scrollRestoration = 'auto'
    }
  }, [dirty, navigator, pathname])

  return {
    pending: Boolean(pending),
    stay: () => setPending(undefined),
    leave: () => {
      Object.assign(guard.current, { released: true, copied: false })
      setPending(undefined)
      pending?.go()
    },
    /** Lets the page navigate without asking. Wait for it, so the history is tidy first. */
    release: async () => {
      guard.current.released = true
      if (guard.current.copied) await removeCopy(guard.current)
    },
    /** The same, for when something else is about to navigate and will not wait. */
    releaseNow: () => {
      guard.current.released = true
      guard.current.copied = false
    },
  }
}

function removeCopy(state: { copied: boolean }) {
  state.copied = false
  return new Promise<void>((resolve) => {
    const done = () => {
      window.history.scrollRestoration = 'auto'
      resolve()
    }
    window.addEventListener('popstate', done, { once: true })
    window.history.back()
  })
}
