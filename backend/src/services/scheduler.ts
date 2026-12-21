import type { ContentService } from './content.js'

const EVERY_MS = 30_000

/** Publishes due items now and every 30 seconds. Returns a function that stops it. */
export function startScheduler(content: ContentService): () => void {
  let running = false
  const tick = async () => {
    if (running) return
    running = true
    try {
      const published = await content.publishDue()
      if (published) console.log(`Published ${published} scheduled ${published === 1 ? 'item' : 'items'}.`)
    } catch (error) {
      console.error('Scheduled publishing failed, will retry:', error)
    } finally {
      running = false
    }
  }
  void tick()
  const timer = setInterval(tick, EVERY_MS)
  return () => clearInterval(timer)
}
