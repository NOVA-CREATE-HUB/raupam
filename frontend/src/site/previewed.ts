import { createContext, useContext } from 'react'
import type { Kind } from '../../../backend/src/shared/kinds'
import { bySiteOrder } from '../lib/content'
import type { ContentItem } from '../lib/types'

/** The item a CMS preview is about. The lists on the page then hold it as it is being written, in the place it will have. */
export const Previewed = createContext<ContentItem | null>(null)

export function useWithPreviewed(type: Kind, items: ContentItem[]): ContentItem[] {
  const item = useContext(Previewed)
  if (item?.type !== type) return items
  return [...items.filter(({ id }) => id !== item.id), item].sort(bySiteOrder)
}
