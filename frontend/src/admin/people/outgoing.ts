import { z } from 'zod'
import { SMS_MAX } from './sms'

export const outgoingSchema = z
  .object({
    channel: z.enum(['email', 'sms']),
    subject: z.string().trim().max(150, 'Use 150 characters or fewer'),
    message: z.string().trim().min(1, 'Write a message').max(10_000, 'Use 10,000 characters or fewer'),
  })
  .superRefine(({ channel, subject, message }, ctx) => {
    if (channel === 'email' && !subject) ctx.addIssue({ code: 'custom', path: ['subject'], message: 'Add a subject' })
    if (channel === 'sms' && message.length > SMS_MAX)
      ctx.addIssue({ code: 'custom', path: ['message'], message: `A text can hold ${SMS_MAX} characters. Shorten it by ${message.length - SMS_MAX}.` })
  })
export type Draft = z.infer<typeof outgoingSchema>
