import { useEffect, useEffectEvent } from 'react'
import { api } from '../../../lib/api'
import type { ContentItem } from '../../../lib/types'
import { changedKeys, toValues } from './values'

/** The server publishes due items every 30 seconds, so an item can be a little late. */
const ASK_AGAIN_MS = 5_000
/** Browsers run a longer timer at once. */
const LONGEST_TIMER_MS = 2 ** 31 - 1

/** Whether the only thing that happened to an item since is that its time came. */
export const wentLive = (before: ContentItem, now: ContentItem) =>
  before.status === 'scheduled' && now.status === 'published' && changedKeys(toValues(now), toValues(before)).length === 0

/** Waits for a scheduled item's time, then hands over the published one. */
export function useGoingLive(item: ContentItem | undefined, onLive: (now: ContentItem) => void) {
  const { id, scheduled_for } = item?.status === 'scheduled' ? item : {}

  const check = useEffectEvent(async (stopped: () => boolean): Promise<boolean> => {
    const now = await api.get<ContentItem>(`/admin/content/${id}`).catch(() => undefined)
    if (!now || !item || stopped()) return false
    if (wentLive(item, now)) onLive(now)
    // Anything else was done by a person, and saving will ask which version to keep.
    return now.status !== 'scheduled'
  })

  useEffect(() => {
    if (!id || !scheduled_for) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    const wait = () => {
      const left = new Date(scheduled_for).getTime() - Date.now()
      timer = setTimeout(async () => {
        const over = left <= LONGEST_TIMER_MS && (await check(() => stopped))
        if (!stopped && !over) wait()
      }, Math.min(Math.max(left, ASK_AGAIN_MS), LONGEST_TIMER_MS))
    }
    wait()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [id, scheduled_for])
}
