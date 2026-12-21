import type { RequestHandler } from 'express'
import { z } from 'zod'
import type { Context } from '../context.js'
import { HttpError } from '../middleware/error.js'
import { recordActivity } from '../services/activity.js'
import { gmt, toCsv, yesNo } from '../services/csv.js'
import { readSettings } from '../services/settings.js'
import { listAll, type Submission, type SubmissionStatus } from '../store/types.js'
import { emailAddress, honeypot, paging, phoneNumber, search } from './schemas.js'

const CLOTH_SIZE = 160

const createSchema = z.object({
  full_name: z.string().trim().min(2, 'Tell us your name').max(120, 'Use at most 120 characters'),
  email: emailAddress,
  phone: phoneNumber,
  category: z.string().trim().min(1, 'Choose what this is about').max(60),
  message: z.string().trim().min(5, 'Write a short message').max(4000, 'Use at most 4,000 characters'),
  sms_consent: z.boolean().default(false),
  website: honeypot,
})

const statuses = ['new', 'reviewed', 'contacted', 'archived'] as const
const listSchema = z.object({
  status: z.enum(statuses).optional(),
  category: z.string().max(60).optional(),
  q: search,
  ...paging,
})

/** The words the CMS uses. */
const STATUS_LABELS: Record<SubmissionStatus, string> = { new: 'Unread', reviewed: 'Read', contacted: 'Contacted', archived: 'Archived' }

const PAST_TENSE: Record<SubmissionStatus, string> = {
  new: 'marked unread',
  reviewed: 'read',
  contacted: 'answered',
  archived: 'archived',
}

const seedFrom = (id: string) => parseInt(id.replace(/-/g, '').slice(0, 8), 16)

const gone = () => new HttpError(404, 'That message no longer exists.')

/** Editors can see the activity list but not messages, so it never says who wrote. */
const describe = ({ id, category }: Submission) => ({ entity_type: 'submission', entity_id: id, summary: `Message about ${category}` })

export function submissionsController({ store, comms }: Context) {
  const create: RequestHandler = async (req, res) => {
    const { website, ...input } = createSchema.parse(req.body)
    // Bots get a success like people do, so they learn nothing.
    if (website) return void res.status(201).json({ thread: null })

    const { categories } = (await readSettings(store)).join
    const position = categories.indexOf(input.category)
    if (position === -1) throw new HttpError(400, 'Some details need another look.', { category: 'Choose one of the options' })

    const submission = await store.insert('submissions', { ...input, sms_consent: input.sms_consent && input.phone !== '' })
    void comms.confirmSubmission(submission)
    res.status(201).json({ thread: { seed: seedFrom(submission.id), category: position } })
  }

  /** The public cloth: one strip per message, with nothing that identifies the sender. */
  const cloth: RequestHandler = async (_req, res) => {
    const { categories } = (await readSettings(store)).join
    const { rows, count } = await store.list('submissions', {
      order: [{ column: 'created_at', ascending: false }, { column: 'id', ascending: false }],
      limit: CLOTH_SIZE,
    })
    const threads = rows.reverse().map(({ id, category }) => {
      const seed = seedFrom(id)
      const position = categories.indexOf(category)
      // A strip stays in the cloth after its category is renamed or removed.
      return { seed, category: position === -1 ? seed % categories.length : position }
    })
    res.json({ total: count, threads })
  }

  const list: RequestHandler = async (req, res) => {
    const { status, category, q, limit, offset } = listSchema.parse(req.query)
    const { rows, count } = await store.list('submissions', {
      where: { status: status ?? ['new', 'reviewed', 'contacted'], ...(category && { category }) },
      ...(q && { search: { columns: ['full_name', 'email', 'phone', 'message'], text: q } }),
      order: [{ column: 'created_at', ascending: false }, { column: 'id', ascending: false }],
      limit,
      offset,
    })
    res.json({ items: rows, count })
  }

  const exportCsv: RequestHandler = async (req, res) => {
    // Oldest first, so a message that arrives during the export cannot shift the pages.
    const rows = await listAll(store, 'submissions', {
      order: [{ column: 'created_at', ascending: true }, { column: 'id', ascending: true }],
    })
    const csv = toCsv(rows, [
      ['Received (GMT)', (row) => gmt(row.created_at)],
      ['Name', (row) => row.full_name],
      ['Email', (row) => row.email],
      ['Phone', (row) => row.phone],
      ['About', (row) => row.category],
      ['Message', (row) => row.message],
      ['Status', (row) => STATUS_LABELS[row.status]],
      ['Agreed to texts', (row) => yesNo(row.sms_consent)],
      ['Thank-you email sent', (row) => yesNo(row.email_sent)],
      ['Thank-you text sent', (row) => yesNo(row.sms_sent)],
    ])
    await recordActivity(store, req.staff!, { action: 'exported', entity_type: 'submission', summary: `${rows.length} messages` })
    const day = new Date().toISOString().slice(0, 10)
    res.attachment(`raupam-messages-${day}.csv`).set('Cache-Control', 'no-store').type('text/csv').send(csv)
  }

  const update: RequestHandler = async (req, res) => {
    const id = z.uuid().parse(req.params.id)
    const { status } = z.object({ status: z.enum(statuses) }).parse(req.body)
    const [current] = (await store.list('submissions', { where: { id }, limit: 1 })).rows
    if (!current) throw gone()
    if (current.status === status) return void res.json(current)
    const updated = await store.update('submissions', { id }, { status, updated_by: req.staff!.user_id })
    if (!updated) throw gone()
    await recordActivity(store, req.staff!, { action: PAST_TENSE[status], ...describe(updated) })
    res.json(updated)
  }

  const remove: RequestHandler = async (req, res) => {
    const removed = await store.remove('submissions', { id: z.uuid().parse(req.params.id) })
    if (!removed) throw gone()
    await recordActivity(store, req.staff!, { action: 'deleted', ...describe(removed) })
    res.status(204).end()
  }

  return { create, cloth, list, exportCsv, update, remove }
}
