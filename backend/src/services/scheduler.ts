import type { ContentService } from './content.js'

/** Does the work now and then at each interval, one run at a time. Returns a function that stops it. */
function repeat(everyMs: number, name: string, work: () => Promise<void>): () => void {
  let running = false
  const tick = async () => {
    if (running) return
    running = true
    try {
      await work()
    } catch (error) {
      console.error(`${name} failed, will retry:`, error)
    } finally {
      running = false
    }
  }
  void tick()
  const timer = setInterval(tick, everyMs)
  return () => clearInterval(timer)
}

/**
 * Publishes due items every 30 seconds, and picks up unfinished announcements every five minutes.
 * They run apart, because a long list of subscribers must not hold up the next item.
 */
export function startScheduler(content: ContentService): () => void {
  const stopPublishing = repeat(30_000, 'Scheduled publishing', async () => {
    const published = await content.publishDue()
    if (published) console.log(`Published ${published} scheduled ${published === 1 ? 'item' : 'items'}.`)
  })
  const stopAnnouncing = repeat(5 * 60_000, 'Unfinished announcements', content.resumeAnnouncements)
  return () => {
    stopPublishing()
    stopAnnouncing()
  }
}
