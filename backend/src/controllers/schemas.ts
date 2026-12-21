import { z } from 'zod'
import { normalisePhone } from '../services/phone.js'

export const emailAddress = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter an email address like name@example.com').max(254, 'That address is too long'))

/** Blank, or a number in +233… form. */
export const phoneNumber = z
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

export const password = z.string().min(10, 'Use at least 10 characters').max(72, 'Use at most 72 characters')

/** Hidden from people. Only bots fill it in. */
export const honeypot = z.string().max(500).default('')

export const paging = {
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
}

export const search = z.string().trim().max(100).default('')
