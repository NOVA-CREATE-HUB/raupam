import { rateLimit } from 'express-rate-limit'
import { env } from '../config/env.js'

const limiter = (minutes: number, limit: number, message: string) =>
  rateLimit({
    windowMs: minutes * 60_000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => env.RATE_LIMIT === 'off',
    message: { error: message },
  })

export const createLimits = () => ({
  form: limiter(10, 5, 'You have sent several messages already. Please wait ten minutes and try again.'),
  login: limiter(15, 10, 'Too many sign-in attempts. Please wait fifteen minutes.'),
  api: limiter(1, 300, 'Too many requests. Please slow down.'),
})
