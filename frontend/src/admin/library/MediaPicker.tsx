import type { Media } from '../../lib/types'
/** Labelled field that shows the current file and lets staff choose or upload another. */
export function MediaPicker(_: { label: string; value: string; onChange: (url: string, media?: Media) => void; kinds?: Media['kind'][]; hint?: string; error?: string }) {
  return null
}
