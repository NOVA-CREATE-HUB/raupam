import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ApiError } from '../../lib/api'
import type { Submission, Subscriber } from '../../lib/types'
import { loadAll } from './data'
import { isMinor, pathwayOf } from './pathway'
import type { Channel } from './useSender'

export type Source = 'subscribers' | 'people'

/** How the recipient list groups people by the pathway they wrote about. */
const PATHWAY_NAMES: Record<string, string> = { chapter: 'Chapter', academy: 'Leadership Academy', fund: 'Cooperative Fund', policy: 'Policy, partnership or press' }
export interface Recipient {
  address: string
  name: string
  categories: string[]
}

interface Loaded {
  subscribers: Subscriber[]
  people: Submission[]
}

/** Everyone a broadcast may go to, each address once, leaving out people who said no and anyone under 18. */
export function useRecipients(channel: Channel, source: Source) {
  const [data, setData] = useState<Loaded>()
  const [error, setError] = useState<ApiError>()
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([loadAll<Subscriber>('/subscribers', {}, controller.signal), loadAll<Submission>('/submissions', {}, controller.signal)])
      .then(([subscribers, people]) => {
        setData({ subscribers, people })
        setError(undefined)
      })
      .catch((problem) => {
        if (!controller.signal.aborted) setError(problem)
      })
    return () => controller.abort()
  }, [version])

  const { recipients, leftOut } = useMemo(() => {
    const found = new Map<string, Recipient>()
    if (!data) return { recipients: [], leftOut: 0 }
    if (channel === 'email' && source === 'subscribers') {
      for (const { email, status } of data.subscribers) if (status === 'subscribed') found.set(email, { address: email, name: '', categories: [] })
      return { recipients: [...found.values()], leftOut: 0 }
    }
    const refused = new Set(data.subscribers.filter(({ status }) => status === 'unsubscribed').map(({ email }) => email))
    const excluded = new Set<string>()
    // A broadcast is news, so nobody who applied as an under-18 gets one, whatever else they sent.
    const minors = new Set(data.people.filter(isMinor).flatMap(({ email, phone }) => [email, phone].filter(Boolean)))
    for (const person of data.people) {
      const { full_name, email, phone, sms_consent } = person
      const category = PATHWAY_NAMES[pathwayOf(person) ?? ''] ?? person.category
      if (minors.has(email) || (phone && minors.has(phone))) {
        excluded.add(email)
        continue
      }
      // Newest first, so the latest answer about texts is the one that counts, as it is on the server.
      if (channel === 'sms' && phone && !sms_consent && !found.has(phone)) refused.add(phone)
      const allowed = channel === 'sms' ? phone && !refused.has(phone) : !refused.has(email)
      if (!allowed) {
        excluded.add(email)
        continue
      }
      const address = channel === 'sms' ? phone : email
      const known = found.get(address)
      if (!known) found.set(address, { address, name: full_name, categories: [category] })
      else if (!known.categories.includes(category)) known.categories.push(category)
    }
    return { recipients: [...found.values()], leftOut: excluded.size }
  }, [data, channel, source])

  const reload = useCallback(() => {
    setError(undefined)
    setVersion((v) => v + 1)
  }, [])
  return { recipients, leftOut, error, loading: !data && !error, reload }
}
