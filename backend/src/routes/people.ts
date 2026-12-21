import { Router } from 'express'
import type { Context } from '../context.js'
import type { AuthMiddleware } from '../middleware/auth.js'
import type { createLimits } from '../middleware/rateLimit.js'

/** Sign-in, messages, subscribers, sending, settings, team and dashboard figures. */
export function createPeopleRoutes(_context: Context, _guard: AuthMiddleware, _limits: ReturnType<typeof createLimits>): Router {
  return Router()
}
