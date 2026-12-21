import type { ContentItem } from '../../../lib/types'

/** How the editor and the preview frame talk. Both sides check that the other has the same origin. */
export const PREVIEW_READY = 'raupam-preview-ready'
export const PREVIEW_ITEM = 'raupam-preview-item'

export interface PreviewMessage {
  kind: typeof PREVIEW_ITEM
  item: ContentItem
  dark: boolean
}
