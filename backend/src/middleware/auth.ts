import type { Request, RequestHandler } from 'express'
import type { AuthProvider, AuthUser } from '../services/auth.js'
import type { Profile, Role, Store } from '../store/types.js'
import { HttpError } from './error.js'

declare global {
  namespace Express {
    interface Request {
      staff?: Profile
    }
  }
}

export function createAuthMiddleware(store: Store, auth: AuthProvider) {
  /** The account a token belongs to, and its CMS profile if it has one. */
  async function identify(req: Request): Promise<{ user: AuthUser | null; staff?: Profile }> {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]
    const user = token ? await auth.verify(token) : null
    if (!user) return { user: null }
    const { rows } = await store.list('profiles', { where: { user_id: user.id }, limit: 1 })
    return { user, staff: rows[0] }
  }

  /** Recognises signed-in staff but lets everyone through. */
  const optional: RequestHandler = async (req, _res, next) => {
    req.staff = (await identify(req)).staff
    next()
  }

  const requireRole =
    (...roles: Role[]): RequestHandler =>
    async (req, _res, next) => {
      const { user, staff } = await identify(req)
      if (!user) throw new HttpError(401, 'Please sign in to continue.')
      // Not a 401: signing in again would not help, and the CMS would send the person round in circles.
      if (!staff) throw new HttpError(403, 'This account has not been given access to the CMS yet.')
      if (!roles.includes(staff.role)) throw new HttpError(403, 'Your role does not allow this.')
      req.staff = staff
      next()
    }

  return {
    optional,
    staff: requireRole('super_admin', 'admin', 'editor'),
    admin: requireRole('super_admin', 'admin'),
    superAdmin: requireRole('super_admin'),
  }
}

export type AuthMiddleware = ReturnType<typeof createAuthMiddleware>
