import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ApiError } from '../../lib/api'
import type { Submission, Subscriber } from '../../lib/types'
import { loadAll } from './data'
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
}

/** Everyone a broadcast may go to, each address once, leaving out people who said no. */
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
    for (const { full_name, email, phone, category, sms_consent } of data.people) {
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
