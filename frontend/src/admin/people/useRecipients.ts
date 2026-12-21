import { useCallback, useEffect, useMemo, useState } from 'react'
import { pathwayName } from '../../../../backend/src/shared/kinds'
import type { ApiError } from '../../lib/api'
import type { Submission, Subscriber } from '../../lib/types'
import { loadAll } from './data'
import { isMinor } from './pathway'
import type { Channel } from './useSender'

export type Source = 'subscribers' | 'people'

export interface Recipient {
  address: string
  name: string
  categories: string[]
}

interface Loaded {
  subscribers: Subscriber[]
  people: Submission[]
  /** Email addresses and phone numbers given on an under-18 form, in the archive too. */
  minors: Set<string>
}

/** Everyone a broadcast may go to, each address once, leaving out people who said no and anyone under 18. */
export function useRecipients(channel: Channel, source: Source) {
  const [data, setData] = useState<Loaded>()
  const [error, setError] = useState<ApiError>()
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      loadAll<Subscriber>('/subscribers', {}, controller.signal),
      loadAll<Submission>('/submissions', {}, controller.signal),
      loadAll<Submission>('/submissions', { status: 'archived' }, controller.signal),
    ])
      .then(([subscribers, people, archived]) => {
        const minors = new Set([...people, ...archived].filter(isMinor).flatMap(({ email, phone }) => [email, phone].filter(Boolean)))
        setData({ subscribers, people, minors })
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
    // A broadcast is news, so nobody who applied as an under-18 gets one, whatever else they sent.
    const { minors } = data
    if (channel === 'email' && source === 'subscribers') {
      const subscribed = data.subscribers.filter(({ status }) => status === 'subscribed')
      for (const { email } of subscribed) if (!minors.has(email)) found.set(email, { address: email, name: '', categories: [] })
      return { recipients: [...found.values()], leftOut: subscribed.length - found.size }
    }
    const refused = new Set(data.subscribers.filter(({ status }) => status === 'unsubscribed').map(({ email }) => email))
    const excluded = new Set<string>()
    for (const person of data.people) {
      const { full_name, email, phone, sms_consent } = person
      const category = pathwayName(person.category)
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
