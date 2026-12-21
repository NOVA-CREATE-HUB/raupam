import { z } from 'zod'
import { ACADEMY_TRACKS, FUND_INTERESTS, PATHWAYS, POLICY_REQUESTS, SCHOOL_LEVELS, type Pathway } from '../../../../backend/src/shared/kinds'

/** Same rule as the server: a Ghanaian number typed locally, or any number with its country code. */
export function isPhone(value: string) {
  const digits = value.replace(/[\s().-]/g, '').replace(/^00/, '+')
  if (/^0\d{9}$/.test(digits)) return digits[1] !== '0'
  if (/^\+?233/.test(digits)) return /^\+?233[1-9]\d{8}$/.test(digits)
  return /^\+[1-9]\d{7,14}$/.test(digits)
}

export const isPathway = (value: unknown): value is Pathway => PATHWAYS.includes(value as Pathway)

const email = (empty: string) => z.string().trim().min(1, empty).pipe(z.email('Enter an email address like name@example.com'))

/**
 * Every field any pathway can ask for. Only the chosen pathway's fields are checked and sent.
 * The messages are the ones the server gives, so a mistake reads the same wherever it is caught.
 */
export const schema = z
  .object({
    pathway: z.string(),
    full_name: z.string().trim().min(2, 'Tell us your name').max(120, 'Use 120 characters or fewer'),
    email: email('Enter your email address, so that we can reply'),
    country: z.string().trim().min(2, 'Tell us which country you live in').max(80, 'Use 80 characters or fewer'),
    phone: z
      .string()
      .trim()
      .refine((value) => !value || isPhone(value), 'Enter a number like +233 24 123 4567 or 024 123 4567'),
    sms_consent: z.boolean(),
    message: z.string().trim().min(5, 'Write a short message').max(4000, 'Use 4,000 characters or fewer'),
    consent: z.boolean(),
    newsletter: z.boolean(),
    website: z.string(),
    // Chapter
    school: z.string().trim().max(160, 'Use 160 characters or fewer'),
    level: z.string(),
    under_18: z.boolean(),
    guardian_name: z.string().trim().max(120, 'Use 120 characters or fewer'),
    guardian_email: z.string().trim(),
    guardian_consent: z.boolean(),
    // Academy
    track: z.string(),
    stage: z.string().trim().max(120, 'Use 120 characters or fewer'),
    // Fund
    interests: z.array(z.string()),
    // Policy, partnership or press
    organisation: z.string().trim().max(160, 'Use 160 characters or fewer'),
    request: z.string(),
  })
  .superRefine((values, context) => {
    const need = (ok: boolean, path: keyof typeof values, message: string) => ok || context.addIssue({ code: 'custom', path: [path], message })
    need(isPathway(values.pathway), 'pathway', 'Choose how you would like to take part')
    need(values.consent, 'consent', 'Tick the box to let us keep your details and reply')
    switch (values.pathway) {
      case 'chapter':
        need(values.school.length >= 2, 'school', 'Tell us the name of your school or campus')
        need(values.level in SCHOOL_LEVELS, 'level', 'Choose your level')
        if (values.under_18) {
          need(values.guardian_name.length >= 2, 'guardian_name', 'Give the full name of a parent or guardian')
          const guardian = email('Give an email address for your parent or guardian').safeParse(values.guardian_email)
          if (!guardian.success) need(false, 'guardian_email', guardian.error.issues[0]!.message)
          else need(guardian.data.toLowerCase() !== values.email.trim().toLowerCase(), 'guardian_email', 'Use your parent or guardian’s own address, not yours')
          need(values.guardian_consent, 'guardian_consent', 'A parent or guardian has to agree before you can join')
        }
        break
      case 'academy':
        need(values.track in ACADEMY_TRACKS, 'track', 'Choose a track')
        need(values.stage.length >= 2, 'stage', 'Tell us where you are now')
        break
      case 'fund':
        need(values.interests.length > 0, 'interests', 'Choose at least one')
        break
      case 'policy':
        need(values.organisation.length >= 2, 'organisation', 'Tell us which organisation you represent')
        need(values.request in POLICY_REQUESTS, 'request', 'Choose what you are asking for')
        break
    }
  })

export type Values = z.infer<typeof schema>

export const blank = (pathway: Pathway | ''): Values => ({
  pathway,
  full_name: '',
  email: '',
  country: '',
  phone: '',
  sms_consent: false,
  message: '',
  consent: false,
  newsletter: false,
  website: '',
  school: '',
  level: '',
  under_18: false,
  guardian_name: '',
  guardian_email: '',
  guardian_consent: false,
  track: '',
  stage: '',
  interests: [],
  organisation: '',
  request: '',
})

/** In the order they appear on the page, so that focus goes to the first problem the server finds. */
export const FIELD_ORDER = [
  'pathway',
  'level',
  'school',
  'under_18',
  'guardian_name',
  'guardian_email',
  'guardian_consent',
  'track',
  'stage',
  'interests',
  'request',
  'organisation',
  'full_name',
  'email',
  'country',
  'phone',
  'sms_consent',
  'message',
  'consent',
  'newsletter',
] as const satisfies (keyof Values)[]

/**
 * What goes to the server: the common fields and the chosen pathway's own, nothing else. The Cooperative
 * Fund pathway carries no amount or payment detail of any kind, and someone under 18 is never signed up for texts or news.
 */
export function toPayload(values: Values) {
  const pathway = values.pathway as Pathway
  const minor = pathway === 'chapter' && values.under_18
  const common = {
    full_name: values.full_name.trim(),
    email: values.email.trim(),
    phone: values.phone.trim(),
    sms_consent: !minor && values.sms_consent && values.phone.trim() !== '',
    message: values.message.trim(),
    consent: values.consent,
    newsletter: !minor && values.newsletter,
    website: values.website,
  }
  const country = values.country.trim()
  const details =
    pathway === 'chapter'
      ? {
          pathway,
          country,
          school: values.school.trim(),
          level: values.level as keyof typeof SCHOOL_LEVELS,
          under_18: values.under_18,
          guardian_name: minor ? values.guardian_name.trim() : '',
          guardian_email: minor ? values.guardian_email.trim() : '',
          guardian_consent: minor && values.guardian_consent,
        }
      : pathway === 'academy'
        ? { pathway, country, track: values.track as keyof typeof ACADEMY_TRACKS, stage: values.stage.trim() }
        : pathway === 'fund'
          ? { pathway, country, interests: values.interests.filter((key): key is keyof typeof FUND_INTERESTS => key in FUND_INTERESTS) }
          : { pathway, country, organisation: values.organisation.trim(), request: values.request as keyof typeof POLICY_REQUESTS }
  return { ...common, ...details }
}
