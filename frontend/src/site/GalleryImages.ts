import { useEffect, useRef, useState, type RefObject } from 'react'

export interface Size {
  width: number
  height: number
}

/** null means the image could not be loaded. */
const sizes = new Map<string, Size | null>()

const measure = (url: string) =>
  new Promise<void>((resolve) => {
    const image = new Image()
    image.onload = () => {
      sizes.set(url, { width: image.naturalWidth || 3, height: image.naturalHeight || 2 })
      resolve()
    }
    image.onerror = () => {
      sizes.set(url, null)
      resolve()
    }
    image.src = url
  })

/** Room kept for a picture whose size is not known yet. */
const GUESS: Size = { width: 1200, height: 800 }
/** How long to wait for a size before settling for the guess. */
const PATIENCE = 1500

/**
 * Real sizes of images, so that they can be placed at their natural ratio. Content records hold only
 * an address, so the browser has to find out. A picture that takes too long keeps the guessed frame,
 * because nothing should move once somebody is reading.
 */
export function useImageSizes(urls: string[], wanted = true) {
  const key = urls.filter(Boolean).join('\n')
  const [, refresh] = useState(0)
  const [late, setLate] = useState({ key: '', urls: [] as string[] })

  useEffect(() => {
    const missing = key.split('\n').filter((url) => url && !sizes.has(url))
    if (!wanted || !missing.length) return
    let live = true
    const timer = setTimeout(() => setLate({ key, urls: missing.filter((url) => !sizes.has(url)) }), PATIENCE)
    for (const url of missing)
      void measure(url).then(() => {
        if (live) refresh((n) => n + 1)
      })
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [key, wanted])

  const tooLate = (url: string) => late.key === key && late.urls.includes(url)
  /** The size, or null while it is unknown and when the picture cannot be loaded. */
  const sizeOf = (url: string) => (tooLate(url) ? null : (sizes.get(url) ?? null))
  return {
    /** Every picture can be drawn now: its size is known, or it has had its chance. */
    ready: urls.every((url) => !url || sizes.has(url) || tooLate(url)),
    sizeOf,
    /** The room to keep for a picture, or null when there is none to show. */
    frameOf: (url: string): Size | null => (!url || sizes.get(url) === null ? null : (sizeOf(url) ?? GUESS)),
  }
}

/** True from the moment an element is within a screen or so of the window. */
export function useNear<T extends Element>(): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!element || near) return
    const watch = new IntersectionObserver(([entry]) => entry?.isIntersecting && setNear(true), { rootMargin: '900px 0px' })
    watch.observe(element)
    return () => watch.disconnect()
  }, [near])
  return [ref, near]
}

/** Width over height of a picture chosen in the CMS, kept within limits. `otherwise` is used for the supplied artwork. */
export function usePictureRatio(url: string, otherwise: number, [least, most]: [number, number]) {
  const size = useImageSizes([url]).sizeOf(url)
  return url && size ? Math.min(most, Math.max(least, size.width / size.height)) : otherwise
}
