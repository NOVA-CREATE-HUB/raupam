import type { RequestHandler } from 'express'
import { z } from 'zod'
import type { Context } from '../context.js'
import { HttpError } from '../middleware/error.js'
import { normalisePhone } from '../services/phone.js'
import { readSettings } from '../services/settings.js'
import type { Submission } from '../store/types.js'

const NEWSLETTER = 'Newsletter'
const CLOTH_SIZE = 160

const email = z.string().trim().toLowerCase().pipe(z.email('Enter an email address like name@example.com').max(254))

const phone = z
  .string()
  .trim()
  .max(30)
  .default('')
  .transform((value, ctx) => {
    if (!value) return ''
    const normalised = normalisePhone(value)
    if (normalised) return normalised
    ctx.addIssue({ code: 'custom', message: 'Enter a number like +233 24 123 4567 or 024 123 4567' })
    return z.NEVER
  })

const createSchema = z.object({
  full_name: z.string().trim().min(2, 'Tell us your name').max(120),
  email,
  phone,
  category: z.string().trim().min(1, 'Choose what this is about').max(60),
  message: z.string().trim().min(5, 'Write a short message').max(4000),
  /** Hidden from people. Only bots fill it in. */
  website: z.string().max(200).default(''),
})

const statuses = ['new', 'reviewed', 'contacted'] as const
const listSchema = z.object({
  status: z.enum(statuses).optional(),
  category: z.string().max(60).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
})

/** Quotes a CSV cell, and stops spreadsheets from running a visitor's text as a formula. */
function csvCell(value: unknown): string {
  let cell = String(value ?? '')
  if (/^[=+\-@\t\r]/.test(cell) && !/^\+\d+$/.test(cell)) cell = `'${cell}`
  return `"${cell.replace(/"/g, '""')}"`
}

const seedFrom = (id: string) => parseInt(id.replace(/-/g, '').slice(0, 8), 16)

export function submissionsController({ store, comms }: Context) {
  const deliver = (work: Promise<void>) => void work.catch((error) => console.error('Notification failed:', error))
  const newestFirst = [{ column: 'created_at', ascending: false }] as const

  const create: RequestHandler = async (req, res) => {
    const { website, ...input } = createSchema.parse(req.body)
    // Bots get the same answer as people, so they learn nothing.
    if (website) return void res.status(201).json({ thread: null })

    const { categories } = (await readSettings(store)).join
    const position = categories.indexOf(input.category)
    if (position === -1) throw new HttpError(400, 'Some details need another look.', { category: 'Choose one of the options' })

    const submission = await store.insert('submissions', input)
    deliver(comms.confirmSubmission(submission))
    res.status(201).json({ thread: { seed: seedFrom(submission.id), category: position } })
  }

  const subscribe: RequestHandler = async (req, res) => {
    const input = z.object({ email, website: z.string().max(200).default('') }).parse(req.body)
    if (!input.website) {
      const where = { email: input.email, category: NEWSLETTER }
      if ((await store.count('submissions', { where })) === 0) {
        await store.insert('submissions', { ...where, full_name: 'Newsletter subscriber' })
        deliver(comms.welcomeSubscriber(input.email))
      }
    }
    // The same answer either way, so the form cannot be used to check who is subscribed.
    res.status(201).json({ ok: true })
  }

  /** The public cloth: one strip per message, with nothing that identifies the sender. */
  const cloth: RequestHandler = async (_req, res) => {
    const { categories } = (await readSettings(store)).join
    const { rows, count } = await store.list('submissions', {
      where: { category: categories },
      order: [...newestFirst],
      limit: CLOTH_SIZE,
    })
    res.json({
      total: count,
      threads: rows.map(({ id, category }) => ({ seed: seedFrom(id), category: categories.indexOf(category) })).reverse(),
    })
  }

  const list: RequestHandler = async (req, res) => {
    const { status, category, limit, offset } = listSchema.parse(req.query)
    const { rows, count } = await store.list('submissions', {
      where: { ...(status && { status }), ...(category && { category }) },
      order: [...newestFirst],
      limit,
      offset,
    })
    res.json({ items: rows, count })
  }

  const exportCsv: RequestHandler = async (_req, res) => {
    const columns: (keyof Submission)[] = [
      'created_at', 'full_name', 'email', 'phone', 'category', 'message', 'status', 'email_sent', 'sms_sent',
    ]
    const lines = [columns.map(csvCell).join(',')]
    const page = 500
    for (let offset = 0; ; offset += page) {
      const { rows } = await store.list('submissions', { order: [...newestFirst], limit: page, offset })
      for (const row of rows) lines.push(columns.map((column) => csvCell(row[column])).join(','))
      if (rows.length < page) break
    }
    const day = new Date().toISOString().slice(0, 10)
    res.attachment(`raupam-submissions-${day}.csv`).type('text/csv').send(`\ufeff${lines.join('\r\n')}`)
  }

  const update: RequestHandler = async (req, res) => {
    const { status } = z.object({ status: z.enum(statuses) }).parse(req.body)
    const updated = await store.update('submissions', { id: z.uuid().parse(req.params.id) }, { status })
    if (!updated) throw new HttpError(404, 'That submission no longer exists.')
    res.json(updated)
  }

  const remove: RequestHandler = async (req, res) => {
    const removed = await store.remove('submissions', { id: z.uuid().parse(req.params.id) })
    if (!removed) throw new HttpError(404, 'That submission no longer exists.')
    res.status(204).end()
  }

  return { create, subscribe, cloth, list, exportCsv, update, remove }
}
