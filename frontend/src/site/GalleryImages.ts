import { useEffect, useState } from 'react'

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

/**
 * Real sizes of images, so that they can be placed at their natural ratio without anything
 * moving afterwards. Content records hold only an address, so the browser has to find out.
 */
export function useImageSizes(urls: string[]) {
  const wanted = urls.filter(Boolean)
  const key = wanted.join('\n')
  const [, refresh] = useState(0)

  useEffect(() => {
    let live = true
    const missing = key.split('\n').filter((url) => url && !sizes.has(url))
    if (missing.length)
      void Promise.all(missing.map(measure)).then(() => {
        if (live) refresh((n) => n + 1)
      })
    return () => {
      live = false
    }
  }, [key])

  return { ready: wanted.every((url) => sizes.has(url)), sizeOf: (url: string) => sizes.get(url) ?? null }
}
