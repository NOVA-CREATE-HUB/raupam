import type { ContentItem } from '../lib/types'
/** Full view of one initiative, update or page. Also used by the CMS preview. */
export function ItemView({ item }: { item: ContentItem }) {
  return <h1>{item.title}</h1>
}
