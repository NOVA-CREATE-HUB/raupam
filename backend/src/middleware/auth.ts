import type { Request, RequestHandler } from 'express'
import type { AuthProvider } from '../services/auth.js'
import type { AdminProfile, Role, Store } from '../store/types.js'
import { HttpError } from './error.js'

declare global {
  namespace Express {
    interface Request {
      staff?: AdminProfile
    }
  }
}

export function createAuthMiddleware(store: Store, auth: AuthProvider) {
  async function identify(req: Request): Promise<AdminProfile | undefined> {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]
    if (!token) return undefined
    const user = await auth.verify(token)
    if (!user) return undefined
    const { rows } = await store.list('admin_profiles', { where: { user_id: user.id }, limit: 1 })
    return rows[0]
  }

  /** Recognises signed-in staff but lets everyone through. */
  const optional: RequestHandler = async (req, _res, next) => {
    req.staff = await identify(req)
    next()
  }

  const requireRole =
    (...roles: Role[]): RequestHandler =>
    async (req, _res, next) => {
      req.staff = await identify(req)
      if (!req.staff) throw new HttpError(401, 'Please sign in to continue.')
      if (!roles.includes(req.staff.role)) throw new HttpError(403, 'Your role does not allow this.')
      next()
    }

  return { optional, staff: requireRole('admin', 'editor'), admin: requireRole('admin') }
}

export type AuthMiddleware = ReturnType<typeof createAuthMiddleware>
