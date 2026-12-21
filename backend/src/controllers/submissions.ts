import type { RequestHandler } from 'express'
import { z } from 'zod'
import type { Context } from '../context.js'
import { HttpError } from '../middleware/error.js'
import { recordActivity } from '../services/activity.js'
import { gmt, toCsv, yesNo } from '../services/csv.js'
import { normalisePhone } from '../services/phone.js'
import { readSettings } from '../services/settings.js'
import { ACADEMY_TRACKS, FUND_INTERESTS, PATHWAYS, POLICY_REQUESTS, SCHOOL_LEVELS, pathwayName, readableAnswers, type Pathway } from '../shared/kinds.js'
import { listAll, type Submission, type SubmissionStatus } from '../store/types.js'
import { emailAddress, honeypot, paging, phoneNumber, search } from './schemas.js'
import { signUp } from './subscribers.js'

const CLOTH_SIZE = 160

const keys = <T extends Record<string, string>>(labels: T) => Object.keys(labels) as [keyof T & string, ...(keyof T & string)[]]
const choice = <T extends Record<string, string>>(labels: T) => z.enum(keys(labels), 'Choose one of the options')
const line = (max: number, missing: string) => z.string(missing).trim().min(1, missing).max(max, `Use at most ${max} characters`)

/** What every pathway asks. */
const common = {
  full_name: z.string('Tell us your name').trim().min(2, 'Tell us your name').max(120, 'Use at most 120 characters'),
  email: emailAddress,
  phone: phoneNumber,
  country: line(80, 'Tell us which country you are in'),
  message: z.string('Write a short message').trim().min(1, 'Write a short message').max(4000, 'Use at most 4,000 characters'),
  consent: z.literal(true, 'Tick the box so we may store your details and reply'),
  sms_consent: z.boolean().default(false),
  /** Only an adult who ticks it is added to the newsletter. */
  newsletter: z.boolean().default(false),
  website: honeypot,
}

const NO_MONEY = 'This form registers interest only. It does not take amounts, payment or bank details.'
const UNDER_18 = 'Because you are under 18, a parent or guardian must give their name and email and agree before you can send this.'

/**
 * One shape per pathway. The Cooperative Fund form is strict: it takes no amount, payment or bank
 * detail of any kind, so any field it does not name is refused.
 */
const createSchema = z.discriminatedUnion(
  'pathway',
  [
    z.object({
      ...common,
      pathway: z.literal('chapter'),
      school: line(160, 'Name your school or campus'),
      level: choice(SCHOOL_LEVELS),
      under_18: z.boolean().default(false),
      guardian_name: z.string().trim().max(120, 'Use at most 120 characters').default(''),
      guardian_email: z.union([z.literal(''), emailAddress]).default(''),
      guardian_consent: z.boolean().default(false),
    }),
    z.object({ ...common, pathway: z.literal('academy'), track: choice(ACADEMY_TRACKS), stage: line(120, 'Tell us where you are now') }),
    z.strictObject(
      {
        ...common,
        pathway: z.literal('fund'),
        interests: z.array(choice(FUND_INTERESTS)).min(1, 'Choose at least one').max(3).transform((list) => [...new Set(list)]),
      },
      { error: (issue) => (issue.code === 'unrecognized_keys' ? NO_MONEY : undefined) },
    ),
    z.object({ ...common, pathway: z.literal('policy'), organisation: line(160, 'Name your organisation'), request: choice(POLICY_REQUESTS) }),
  ],
  'Choose how you would like to take part',
)
type Input = z.infer<typeof createSchema>

/** A pathway's own answers may also come inside `details`. */
const flatten = (body: unknown) => {
  if (typeof body !== 'object' || body === null) return body
  const { details, ...rest } = body as Record<string, unknown>
  return typeof details === 'object' && details !== null && !Array.isArray(details) ? { ...details, ...rest } : rest
}

/** Stops a message from somebody under 18 unless a parent or guardian has agreed. */
function checkGuardian(input: Input) {
  if (input.pathway !== 'chapter' || !input.under_18) return
  const fields: Record<string, string> = {}
  if (!input.guardian_name) fields.guardian_name = 'Give the name of a parent or guardian'
  if (!input.guardian_email) fields.guardian_email = 'Give an email address for your parent or guardian'
  else if (input.guardian_email === input.email) fields.guardian_email = 'Use your parent or guardian’s own email address'
  if (input.guardian_consent !== true) fields.guardian_consent = 'Your parent or guardian must agree before you send this'
  if (Object.keys(fields).length) throw new HttpError(400, UNDER_18, fields)
}

/** What goes in submissions.details: the pathway and its answers. */
function detailsOf(input: Input): Record<string, unknown> {
  const { full_name, email, phone, message, consent, sms_consent, newsletter, website, ...details } = input
  if (details.pathway === 'chapter' && !details.under_18) return { ...details, guardian_name: '', guardian_email: '', guardian_consent: false }
  return details
}

const isMinor = (input: Input) => input.pathway === 'chapter' && input.under_18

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

/** The pathway's answers on one line, for the export. */
const describeDetails = (details: Submission['details']) =>
  readableAnswers(details)
    .filter(({ key }) => key !== 'country')
    .map(({ label, value }) => `${label}: ${value}`)
    .join('; ')

const seedFrom = (id: string) => parseInt(id.replace(/-/g, '').slice(0, 8), 16)

const gone = () => new HttpError(404, 'That message no longer exists.')

/** Editors can see the activity list but not messages, so it never says who wrote. */
const describe = ({ id, category }: Submission) => ({ entity_type: 'submission', entity_id: id, summary: `a message (${pathwayName(category)})` })

export function submissionsController({ store, comms }: Context) {
  /**
   * A join message. `category` holds the pathway and `details` its answers. Somebody under 18 is
   * never added to the newsletter, whatever the form sent.
   */
  const create: RequestHandler = async (req, res) => {
    const input = createSchema.parse(flatten(req.body))
    // Bots get a success like people do, so they learn nothing.
    if (input.website) return void res.status(201).json({ thread: null })
    checkGuardian(input)

    const submission = await store.insert('submissions', {
      full_name: input.full_name,
      email: input.email,
      phone: input.phone,
      category: input.pathway,
      message: input.message,
      sms_consent: input.sms_consent && input.phone !== '',
      details: detailsOf(input),
    })
    void comms.confirmSubmission(submission)
    if (input.newsletter && !isMinor(input) && (await readSettings(store)).features.newsletter) {
      const subscriber = await signUp(store, input.email)
      if (subscriber) void comms.welcomeSubscriber(subscriber)
    }
    res.status(201).json({ thread: { seed: seedFrom(submission.id), category: PATHWAYS.indexOf(input.pathway) } })
  }

  /** The public cloth: one strip per message, with nothing that identifies the sender. */
  const cloth: RequestHandler = async (_req, res) => {
    const { rows, count } = await store.list('submissions', {
      order: [{ column: 'created_at', ascending: false }, { column: 'id', ascending: false }],
      limit: CLOTH_SIZE,
    })
    const threads = rows.reverse().map(({ id, category }) => {
      const seed = seedFrom(id)
      const position = PATHWAYS.indexOf(category as Pathway)
      // Older messages, sent before the pathways, keep a strip of their own.
      return { seed, category: position === -1 ? seed % PATHWAYS.length : position }
    })
    res.json({ total: count, threads })
  }

  const list: RequestHandler = async (req, res) => {
    const { status, category, q, limit, offset } = listSchema.parse(req.query)
    const { rows, count } = await store.list('submissions', {
      where: { status: status ?? ['new', 'reviewed', 'contacted'], ...(category && { category }) },
      // Numbers are kept as +233…, and people type and read them as 024….
      ...(q && { search: { columns: ['full_name', 'email', 'phone', 'message'], text: normalisePhone(q) ?? q } }),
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
      ['About', (row) => pathwayName(row.category)],
      ['Country', (row) => String(row.details?.country ?? '')],
      ['Answers', (row) => describeDetails(row.details)],
      ['Message', (row) => row.message],
      ['Status', (row) => STATUS_LABELS[row.status]],
      ['Agreed to texts', (row) => yesNo(row.sms_consent)],
      ['Thank-you email sent', (row) => yesNo(row.email_sent)],
      ['Thank-you text sent', (row) => yesNo(row.sms_sent)],
    ])
    await recordActivity(store, req.staff!, { action: 'exported', entity_type: 'submission', summary: rows.length === 1 ? '1 message' : `${rows.length} messages` })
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
