import { rateLimit } from 'express-rate-limit'
import { env } from '../config/env.js'

const limiter = (minutes: number, limit: number, message: string | { error: string }) =>
  rateLimit({
    windowMs: minutes * 60_000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => env.RATE_LIMIT === 'off',
    message,
  })

export const createLimits = () => ({
  form: limiter(10, 5, { error: 'You have sent several messages already. Please wait ten minutes and try again.' }),
  login: limiter(15, 10, { error: 'Too many sign-in attempts. Please wait fifteen minutes.' }),
  api: limiter(1, 300, { error: 'Too many requests. Please slow down.' }),
})

/** Every page asks the database for its details. Generous, because many phones can share one address. */
export const createPageLimit = () => limiter(1, 600, 'Too many pages were opened from this address. Please wait a minute and try again.')
