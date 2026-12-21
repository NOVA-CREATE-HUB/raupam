import type { RequestHandler } from 'express'
import { z } from 'zod'
import type { Context } from '../context.js'
import { HttpError } from '../middleware/error.js'
import { recordActivity } from '../services/activity.js'
import { gmt, toCsv } from '../services/csv.js'
import { DuplicateError, listAll, type Store, type Subscriber } from '../store/types.js'
import { aboutSubscribers } from '../services/subscribers.js'
import { emailAddress, honeypot, paging, search } from './schemas.js'

const statuses = ['subscribed', 'unsubscribed'] as const

const subscribeSchema = z.object({
  email: emailAddress,
  consent: z.literal(true, 'Tick the box so we know you want these emails'),
  website: honeypot,
})

const listSchema = z.object({ status: z.enum(statuses).optional(), q: search, ...paging })

/** What staff may see. The token would let its holder unsubscribe that person, so it stays here. */
const present = ({ unsubscribe_token: _token, ...subscriber }: Subscriber) => subscriber

const gone = () => new HttpError(404, 'That subscriber no longer exists.')

/**
 * Returns the subscriber when this request signed them up, and null when they already were.
 * Somebody who said on a join form that they are under 18 is never added, whichever form they use.
 */
export async function signUp(store: Store, email: string): Promise<Subscriber | null> {
  if (await store.count('submissions', { where: { email }, details: { under_18: 'true' } })) return null
  try {
    return await store.insert('subscribers', { email })
  } catch (error) {
    if (!(error instanceof DuplicateError)) throw error
  }
  return store.update(
    'subscribers',
    { email, status: 'unsubscribed' },
    { status: 'subscribed', consented_at: new Date().toISOString(), unsubscribed_at: null },
  )
}

export function subscribersController({ store, comms }: Context) {

  const subscribe: RequestHandler = async (req, res) => {
    const { email, website } = subscribeSchema.parse(req.body)
    if (!website) {
      const subscriber = await signUp(store, email)
      if (subscriber) void comms.welcomeSubscriber(subscriber)
    }
    // The same answer every time, so the form cannot be used to check who is subscribed.
    res.json({ ok: true })
  }

  const unsubscribe: RequestHandler = async (req, res) => {
    const invalid = 'This link does not work any more. You may already be off the list.'
    const { token } = z.object({ token: z.uuid(invalid) }).parse(req.body)
    const where = { unsubscribe_token: token }
    if ((await store.count('subscribers', { where })) === 0) throw new HttpError(404, invalid)
    // Matching on the status keeps the first date when the link is opened twice.
    await store.update('subscribers', { ...where, status: 'subscribed' }, { status: 'unsubscribed', unsubscribed_at: new Date().toISOString() })
    res.json({ ok: true })
  }

  const list: RequestHandler = async (req, res) => {
    const { status, q, limit, offset } = listSchema.parse(req.query)
    const { rows, count } = await store.list('subscribers', {
      where: { ...(status && { status }) },
      ...(q && { search: { columns: ['email'], text: q } }),
      order: [{ column: 'created_at', ascending: false }, { column: 'id', ascending: false }],
      limit,
      offset,
    })
    const about = await aboutSubscribers(store, rows.map(({ email }) => email))
    res.json({ items: rows.map((row) => ({ ...present(row), about: about.get(row.email) ?? null })), count })
  }

  const exportCsv: RequestHandler = async (req, res) => {
    const rows = await listAll(store, 'subscribers', {
      order: [{ column: 'created_at', ascending: true }, { column: 'id', ascending: true }],
    })
    const about = await aboutSubscribers(store, rows.map(({ email }) => email))
    const csv = toCsv(rows, [
      ['Email', (row) => row.email],
      ['Name', (row) => about.get(row.email)?.full_name ?? ''],
      ['Phone', (row) => about.get(row.email)?.phone ?? ''],
      ['Country', (row) => about.get(row.email)?.country ?? ''],
      ['Wrote about', (row) => about.get(row.email)?.pathway ?? ''],
      ['Status', (row) => (row.status === 'subscribed' ? 'Subscribed' : 'Unsubscribed')],
      ['First signed up (GMT)', (row) => gmt(row.created_at)],
      ['Last agreed to emails (GMT)', (row) => gmt(row.consented_at)],
      ['Unsubscribed (GMT)', (row) => gmt(row.unsubscribed_at)],
    ])
    await recordActivity(store, req.staff!, { action: 'exported', entity_type: 'subscriber', summary: rows.length === 1 ? '1 subscriber' : `${rows.length} subscribers` })
    const day = new Date().toISOString().slice(0, 10)
    res.attachment(`raupam-subscribers-${day}.csv`).set('Cache-Control', 'no-store').type('text/csv').send(csv)
  }

  const update: RequestHandler = async (req, res) => {
    const id = z.uuid().parse(req.params.id)
    const { status } = z.object({ status: z.enum(statuses) }).parse(req.body)
    const [current] = (await store.list('subscribers', { where: { id }, limit: 1 })).rows
    if (!current) throw gone()
    if (current.status === status) return void res.json(present(current))
    const unsubscribed_at = status === 'unsubscribed' ? new Date().toISOString() : null
    const updated = await store.update('subscribers', { id }, { status, unsubscribed_at })
    if (!updated) throw gone()
    await recordActivity(store, req.staff!, { action: status, entity_type: 'subscriber', entity_id: id, summary: 'a newsletter subscriber' })
    res.json(present(updated))
  }

  const remove: RequestHandler = async (req, res) => {
    const id = z.uuid().parse(req.params.id)
    if (!(await store.remove('subscribers', { id }))) throw gone()
    await recordActivity(store, req.staff!, { action: 'deleted', entity_type: 'subscriber', entity_id: id, summary: 'a newsletter subscriber' })
    res.status(204).end()
  }

  return { subscribe, unsubscribe, list, exportCsv, update, remove }
}
