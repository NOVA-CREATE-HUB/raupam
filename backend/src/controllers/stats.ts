import type { RequestHandler } from 'express'
import { z } from 'zod'
import type { Context } from '../context.js'
import { listAll, type Channel, type ContentStatus } from '../store/types.js'
import { paging } from './schemas.js'

const DAY_MS = 24 * 60 * 60 * 1000
const STATUSES: ContentStatus[] = ['draft', 'pending', 'published', 'scheduled', 'archived']

const daysSchema = z.enum(['7', '30', '90'], 'Choose 7, 30 or 90 days').default('7').transform(Number)

const utcDay = (time: string | number) => new Date(time).toISOString().slice(0, 10)

export function statsController({ store }: Context) {
  /** The period is whole UTC days and includes today. */
  const read: RequestHandler = async (req, res) => {
    const { days } = z.object({ days: daysSchema }).parse(req.query)
    const today = Date.parse(utcDay(Date.now()))
    const start = today - (days - 1) * DAY_MS
    const since = new Date(start).toISOString()
    const order = [{ column: 'created_at' as const, ascending: true }, { column: 'id' as const, ascending: true }]

    const delivered = async (channel: Channel) => {
      const count = (status: 'sent' | 'simulated' | 'failed') => store.count('communication_logs', { where: { channel, status }, since })
      const [sent, simulated, failed] = await Promise.all([count('sent'), count('simulated'), count('failed')])
      return { sent, simulated, failed }
    }

    const [byStatus, live, media, unread_messages, subscribers, email, sms, submissions, newSubscribers] = await Promise.all([
      Promise.all(STATUSES.map((status) => store.count('content_items', { where: { status } }))),
      listAll(store, 'content_items', { where: { status: 'published' }, order }),
      store.count('media'),
      store.count('submissions', { where: { status: 'new' } }),
      store.count('subscribers', { where: { status: 'subscribed' } }),
      delivered('email'),
      delivered('sms'),
      listAll(store, 'submissions', { since, order }),
      listAll(store, 'subscribers', { since, order }),
    ])

    const perDay = (rows: { created_at: string }[]) => {
      const counts = new Map<string, number>()
      for (const { created_at } of rows) counts.set(utcDay(created_at), (counts.get(utcDay(created_at)) ?? 0) + 1)
      return (date: string) => counts.get(date) ?? 0
    }
    const submissionsOn = perDay(submissions)
    const subscribersOn = perDay(newSubscribers)

    res.json({
      content: {
        ...Object.fromEntries(STATUSES.map((status, i) => [status, byStatus[i]])),
        total: byStatus.reduce((sum, count) => sum + count, 0),
      },
      media,
      unread_messages,
      subscribers,
      period: {
        days,
        published: live.filter((item) => item.published_at && Date.parse(item.published_at) >= start).length,
        submissions: submissions.length,
        new_subscribers: newSubscribers.length,
        email,
        sms,
        daily: Array.from({ length: days }, (_, i) => {
          const date = utcDay(start + i * DAY_MS)
          return { date, submissions: submissionsOn(date), subscribers: subscribersOn(date) }
        }),
      },
    })
  }

  const activity: RequestHandler = async (req, res) => {
    const { limit, offset } = z.object(paging).parse(req.query)
    const { rows, count } = await store.list('activity_logs', {
      order: [{ column: 'created_at', ascending: false }, { column: 'id', ascending: false }],
      limit,
      offset,
    })
    res.json({ items: rows, count })
  }

  return { read, activity }
}
