import { pathwayName, type SubscriberAbout } from '../shared/kinds.js'
import { listAll, type Store } from '../store/types.js'

/** What each of these people told us on their newest join message. Somebody who only signed up in the footer is not in it. */
export async function aboutSubscribers(store: Store, emails: string[]): Promise<Map<string, SubscriberAbout>> {
  const about = new Map<string, SubscriberAbout>()
  if (emails.length === 0) return about
  const messages = await listAll(store, 'submissions', { where: { email: emails }, order: [{ column: 'created_at', ascending: false }, { column: 'id', ascending: false }] })
  for (const { id, email, full_name, phone, category, details } of messages) {
    if (about.has(email)) continue
    const country = typeof details?.country === 'string' ? details.country : ''
    about.set(email, { full_name, phone, country, pathway: pathwayName(category), message_id: id })
  }
  return about
}
