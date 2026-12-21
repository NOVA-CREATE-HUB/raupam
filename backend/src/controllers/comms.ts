import type { RequestHandler } from 'express'
import { z } from 'zod'
import type { Context } from '../context.js'
import { HttpError } from '../middleware/error.js'
import { recordActivity } from '../services/activity.js'
import type { Tally } from '../services/comms.js'
import { normalisePhone } from '../services/phone.js'
import type { CommunicationLog, Profile } from '../store/types.js'
import { emailAddress, paging } from './schemas.js'

const recipients = z
  .array(z.string().trim().max(254))
  .min(1, 'Add at least one person')
  .max(100, 'Send to at most 100 people at a time')

/** Set for an announcement. One that comes down to a single person is still not a reply to them. */
const broadcast = z.boolean().default(false)

const emailSchema = z.object({
  recipients,
  broadcast,
  subject: z.string().trim().min(1, 'Add a subject').max(150, 'Use at most 150 characters'),
  message: z.string().trim().min(1, 'Write a message').max(10_000, 'Use at most 10,000 characters'),
  idempotency_key: z.uuid(),
})

const smsSchema = z.object({
  recipients,
  broadcast,
  message: z.string().trim().min(1, 'Write a message').max(480, 'Use at most 480 characters'),
  idempotency_key: z.uuid(),
})

const logsSchema = z.object({
  channel: z.enum(['email', 'sms']).optional(),
  status: z.enum(['pending', 'sent', 'failed', 'simulated']).optional(),
  ...paging,
})

/** Puts every recipient in one form and drops repeats. Names the ones that cannot be right. */
function clean(values: string[], normalise: (value: string) => string | null, kind: string): string[] {
  const wrong: string[] = []
  const unique = new Set<string>()
  for (const value of values) {
    const recipient = normalise(value)
    if (recipient) unique.add(recipient)
    else wrong.push(`“${value}”`)
  }
  if (wrong.length) {
    const problem = `Not a valid ${kind}: ${wrong.slice(0, 3).join(', ')}${wrong.length > 3 ? ` and ${wrong.length - 3} more` : ''}`
    throw new HttpError(400, `${problem}. Nothing was sent.`, { recipients: problem })
  }
  return [...unique]
}

const present = ({ idempotency_key: _key, ...log }: CommunicationLog) => log

export function commsController({ store, comms }: Context) {
  /** The activity list is open to editors, so it says how many people, never who or what. */
  async function note(actor: Profile, kind: string, tally: Tally) {
    const people = tally.sent + tally.simulated
    if (people === 0) return
    const summary = `${kind} to ${people === 1 ? 'one person' : `${people} people`}${tally.sent ? '' : ' (simulated)'}`
    await recordActivity(store, actor, { action: 'sent', entity_type: 'message', summary })
  }

  const sendEmail: RequestHandler = async (req, res) => {
    const { idempotency_key: key, subject, message, broadcast, ...input } = emailSchema.parse(req.body)
    const to = clean(input.recipients, (value) => emailAddress.safeParse(value).data ?? null, 'email address')
    const tally = await comms.emailMany({ recipients: to, subject, message, key, broadcast, actor: req.staff! })
    await note(req.staff!, 'an email', tally)
    res.json(tally)
  }

  const sendSms: RequestHandler = async (req, res) => {
    const { idempotency_key: key, message, broadcast, ...input } = smsSchema.parse(req.body)
    const to = clean(input.recipients, normalisePhone, 'phone number')
    const tally = await comms.smsMany({ recipients: to, message, key, broadcast, actor: req.staff! })
    await note(req.staff!, 'a text', tally)
    res.json(tally)
  }

  const logs: RequestHandler = async (req, res) => {
    const { channel, status, limit, offset } = logsSchema.parse(req.query)
    const { rows, count } = await store.list('communication_logs', {
      where: { ...(channel && { channel }), ...(status && { status }) },
      order: [{ column: 'created_at', ascending: false }, { column: 'id', ascending: false }],
      limit,
      offset,
    })
    res.json({ items: rows.map(present), count })
  }

  return { sendEmail, sendSms, logs }
}
