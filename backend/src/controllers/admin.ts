import type { RequestHandler } from 'express'
import { z } from 'zod'
import type { Context } from '../context.js'
import { HttpError } from '../middleware/error.js'
import { normalisePhone } from '../services/phone.js'
import { isSettingKey, readSettings, settingSchemas, writeSetting } from '../services/settings.js'

const MAX_RECIPIENTS = 100

export function settingsController({ store }: Context) {
  const read: RequestHandler = async (_req, res) => {
    res.json(await readSettings(store))
  }

  /** Body: { key: 'hero', value: { … } }. The value replaces the whole section. */
  const write: RequestHandler = async (req, res) => {
    const { key, value } = z.object({ key: z.string(), value: z.unknown() }).parse(req.body)
    if (!isSettingKey(key)) throw new HttpError(400, 'Unknown settings section.')
    await writeSetting(store, key, settingSchemas[key].parse(value))
    res.json(await readSettings(store))
  }

  return { read, write }
}

export function commsController({ store, comms }: Context) {
  const sendEmail: RequestHandler = async (req, res) => {
    const input = z
      .object({
        recipients: z.array(z.string().trim().toLowerCase().pipe(z.email())).min(1).max(MAX_RECIPIENTS),
        subject: z.string().trim().min(1, 'Add a subject').max(150),
        message: z.string().trim().min(1, 'Write a message').max(10_000),
      })
      .parse(req.body)
    res.json(await comms.emailMany([...new Set(input.recipients)], input.subject, input.message))
  }

  const sendSms: RequestHandler = async (req, res) => {
    const input = z
      .object({
        recipients: z.array(z.string().max(30)).min(1).max(MAX_RECIPIENTS),
        message: z.string().trim().min(1, 'Write a message').max(480),
      })
      .parse(req.body)
    const phones = input.recipients.map((raw) => {
      const phone = normalisePhone(raw)
      if (!phone) throw new HttpError(400, `“${raw}” is not a valid phone number.`)
      return phone
    })
    res.json(await comms.smsMany([...new Set(phones)], input.message))
  }

  const logs: RequestHandler = async (req, res) => {
    const { limit } = z.object({ limit: z.coerce.number().int().min(1).max(200).default(50) }).parse(req.query)
    const { rows, count } = await store.list('communication_logs', {
      order: [{ column: 'created_at', ascending: false }],
      limit,
    })
    res.json({ items: rows, count })
  }

  return { sendEmail, sendSms, logs }
}

export function statsController({ store }: Context) {
  const read: RequestHandler = async (_req, res) => {
    const messages = (channel: 'email' | 'sms', status: 'sent' | 'simulated' | 'failed') =>
      store.count('communication_logs', { where: { channel, status } })
    const [content, published, submissions, unread, media, ...counts] = await Promise.all([
      store.count('content_items'),
      store.count('content_items', { where: { is_published: true } }),
      store.count('submissions'),
      store.count('submissions', { where: { status: 'new' } }),
      store.count('media'),
      messages('email', 'sent'),
      messages('email', 'simulated'),
      messages('email', 'failed'),
      messages('sms', 'sent'),
      messages('sms', 'simulated'),
      messages('sms', 'failed'),
    ])
    res.json({
      content: { total: content, published },
      submissions: { total: submissions, new: unread },
      media: { total: media },
      email: { sent: counts[0], simulated: counts[1], failed: counts[2] },
      sms: { sent: counts[3], simulated: counts[4], failed: counts[5] },
    })
  }
  return { read }
}

export function teamController({ store, auth }: Context) {
  const role = z.enum(['admin', 'editor'])

  const list: RequestHandler = async (_req, res) => {
    const { rows, count } = await store.list('admin_profiles', { order: [{ column: 'created_at', ascending: true }] })
    res.json({ items: rows, count })
  }

  const create: RequestHandler = async (req, res) => {
    const input = z
      .object({
        email: z.string().trim().toLowerCase().pipe(z.email()),
        full_name: z.string().trim().min(1, 'Add a name').max(120),
        password: z.string().min(10, 'Use at least 10 characters').max(72),
        role,
      })
      .parse(req.body)
    const { password, ...profile } = input
    const user = await auth.createUser(input.email, password)
    try {
      res.status(201).json(await store.insert('admin_profiles', { ...profile, user_id: user.id }))
    } catch (error) {
      await auth.deleteUser(user.id)
      throw error
    }
  }

  /** Nobody can demote or remove themselves, so there is always at least one administrator. */
  const guardSelf = (id: string, me: string) => {
    if (id === me) throw new HttpError(400, 'Ask another administrator to change your own account.')
  }

  const update: RequestHandler = async (req, res) => {
    const id = z.uuid().parse(req.params.id)
    guardSelf(id, req.staff!.user_id)
    const updated = await store.update('admin_profiles', { user_id: id }, z.object({ role }).parse(req.body))
    if (!updated) throw new HttpError(404, 'That person no longer has access.')
    res.json(updated)
  }

  const remove: RequestHandler = async (req, res) => {
    const id = z.uuid().parse(req.params.id)
    guardSelf(id, req.staff!.user_id)
    if (!(await store.remove('admin_profiles', { user_id: id }))) throw new HttpError(404, 'That person no longer has access.')
    await auth.deleteUser(id)
    res.status(204).end()
  }

  return { list, create, update, remove }
}

export function sessionController({ auth }: Context) {
  const signIn: RequestHandler = async (req, res) => {
    if (!auth.signIn) throw new HttpError(404, 'This server signs people in through Supabase.')
    const { email, password } = z
      .object({ email: z.string().trim().toLowerCase().max(254), password: z.string().max(200) })
      .parse(req.body)
    const token = await auth.signIn(email, password)
    if (!token) throw new HttpError(401, 'That email and password do not match.')
    res.json({ token })
  }

  const me: RequestHandler = (req, res) => {
    res.json(req.staff)
  }

  return { signIn, me }
}
