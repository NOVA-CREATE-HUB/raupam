import { z } from 'zod'
import { HttpError } from '../middleware/error.js'
import {
  CHAPTER_LEVELS,
  LIBRARY_COLLECTIONS,
  PUBLICATION_TYPES,
  type DetailsByKind,
  type Kind,
} from '../shared/kinds.js'

const text = (max: number) => z.string().trim().max(max)
const list = (max: number, each = 300) => z.array(text(each).min(1, 'Fill in this line, or remove it')).max(max)
const keys = <T extends Record<string, string>>(labels: T) => Object.keys(labels) as [keyof T & string, ...(keyof T & string)[]]

const none = z.object({})

/**
 * What each kind may keep in `details`, as shared/kinds.ts describes it. Every field has a default, so
 * a form may send only what it changed; only a pillar's number must be given.
 */
export const DETAILS_SCHEMAS = {
  page: none,
  initiative: z.object({ level: z.enum([...keys(CHAPTER_LEVELS), '']).default('') }),
  story: z.object({ kind: z.enum(keys(PUBLICATION_TYPES)).default('note'), flagship: z.boolean().default(false) }),
  gallery: z.object({ collection: z.enum(keys(LIBRARY_COLLECTIONS)).default('mural') }),
  pillar: z.object({
    number: z.number({ error: 'Give the pillar a number from 1 to 12' }).int().min(1, 'Use a number from 1 to 12').max(12, 'Use a number from 1 to 12'),
    mission: text(2000).default(''),
    structures: list(20).default([]),
    deployment: text(2000).default(''),
    metric: text(500).default(''),
  }),
  engine: z.object({
    purpose: text(2000).default(''),
    institutions: list(20).default([]),
    outputs: list(20).default([]),
    metric: text(500).default(''),
  }),
  economic_layer: none,
  decade: z.object({ decade: text(60).default(''), sectors: list(20).default([]) }),
  module: z.object({ purpose: text(2000).default(''), contents: list(20).default([]) }),
  ritual: none,
  chapter: z.object({
    level: z.enum(['national', 'campus', 'high_school']).default('national'),
    country: text(80).default(''),
    contact_email: z.union([z.literal(''), z.string().trim().toLowerCase().pipe(z.email('Enter an address like name@example.com').max(254))]).default(''),
  }),
  canon: none,
} satisfies Record<Kind, z.ZodObject>

/** Used for a field that is missing or cannot be read, so the site always gets the full shape. */
const FALLBACK: { [K in Kind]: DetailsByKind[K] } = {
  page: {},
  initiative: { level: '' },
  story: { kind: 'note', flagship: false },
  gallery: { collection: 'mural' },
  pillar: { number: 0, mission: '', structures: [], deployment: '', metric: '' },
  engine: { purpose: '', institutions: [], outputs: [], metric: '' },
  economic_layer: {},
  decade: { decade: '', sectors: [] },
  module: { purpose: '', contents: [] },
  ritual: {},
  chapter: { level: 'national', country: '', contact_email: '' },
  canon: {},
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * The details as the API returns them: every field of the kind, nothing else. Older rows and rows
 * changed by hand are read field by field, so one bad value does not hide the rest.
 */
export function readDetails(type: Kind, stored: unknown): Record<string, unknown> {
  const schema = DETAILS_SCHEMAS[type]
  const fallback = FALLBACK[type] as Record<string, unknown>
  if (!schema) return {}
  const given = isObject(stored) ? stored : {}
  return Object.fromEntries(
    Object.entries(schema.shape).map(([key, field]) => {
      const parsed = (field as z.ZodType).safeParse(given[key])
      return [key, parsed.success ? parsed.data : structuredClone(fallback[key])]
    }),
  )
}

/**
 * Checks the details for a save. What is sent is laid over what was stored, so a form may send
 * only the fields it shows. Problems come back as `details.<field>`.
 */
export function checkDetails(type: Kind, sent: Record<string, unknown> | undefined, stored: unknown): Record<string, unknown> {
  const parsed = DETAILS_SCHEMAS[type].safeParse({ ...readDetails(type, stored), ...sent })
  if (parsed.success) return parsed.data
  const fields: Record<string, string> = {}
  for (const issue of parsed.error.issues) fields[['details', ...issue.path].join('.')] ??= issue.message
  throw new HttpError(400, 'Some details need another look.', fields)
}
