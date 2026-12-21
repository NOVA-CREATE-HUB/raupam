import type { Request, RequestHandler } from 'express'
import { z } from 'zod'
import type { Context } from '../context.js'
import { HttpError } from '../middleware/error.js'
import { recordActivity } from '../services/activity.js'
import type { AuthUser } from '../services/auth.js'
import { DuplicateError, type Role } from '../store/types.js'
import { emailAddress, password } from './schemas.js'

const role = z.enum(['super_admin', 'admin', 'editor'])
const ROLE_NAME: Record<Role, string> = { super_admin: 'super admin', admin: 'admin', editor: 'editor' }

const createSchema = z.object({
  email: emailAddress,
  full_name: z.string().trim().min(1, 'Add a name').max(120, 'Use at most 120 characters'),
  password,
  role,
})

const gone = () => new HttpError(404, 'That person no longer has access.')

export function teamController({ store, auth }: Context) {
  const find = async (user_id: string) => (await store.list('profiles', { where: { user_id }, limit: 1 })).rows[0]

  const list: RequestHandler = async (_req, res) => {
    const { rows, count } = await store.list('profiles', { order: [{ column: 'created_at', ascending: true }] })
    res.json({ items: rows, count })
  }

  /**
   * An address can have an account without a CMS profile, for example when adding somebody stopped
   * half way. It gets the new password, so whoever knew the old one is not let in.
   */
  async function openAccount(email: string, password: string): Promise<{ user: AuthUser; isNew: boolean }> {
    try {
      return { user: await auth.createUser(email, password), isNew: true }
    } catch (error) {
      if (!(error instanceof DuplicateError)) throw error
      const user = await auth.findUser(email)
      if (!user || (await find(user.id))) throw error
      await auth.setPassword(user.id, password)
      return { user, isNew: false }
    }
  }

  const create: RequestHandler = async (req, res) => {
    const { password, ...profile } = createSchema.parse(req.body)
    const { user, isNew } = await openAccount(profile.email, password)
    try {
      const created = await store.insert('profiles', { ...profile, user_id: user.id })
      await recordActivity(store, req.staff!, {
        action: 'added', entity_type: 'team', entity_id: user.id, summary: `${created.full_name} as ${ROLE_NAME[created.role]}`,
      })
      res.status(201).json(created)
    } catch (error) {
      if (isNew) await auth.deleteUser(user.id)
      throw error
    }
  }

  function otherPerson(req: Request): string {
    const id = z.uuid().parse(req.params.id)
    if (id === req.staff!.user_id) throw new HttpError(403, 'Ask another super admin to change your own account.')
    return id
  }

  /**
   * Changes a role, and puts it back if that left nobody in charge. Checking afterwards also
   * covers two super admins who demote each other at the same moment.
   */
  async function changeRole(user_id: string, from: Role, to: Role) {
    const updated = await store.update('profiles', { user_id }, { role: to })
    if (!updated) throw gone()
    if (from === 'super_admin' && (await store.count('profiles', { where: { role: 'super_admin' } })) === 0) {
      await store.update('profiles', { user_id }, { role: from })
      throw new HttpError(409, 'The site needs at least one super admin.')
    }
    return updated
  }

  const update: RequestHandler = async (req, res) => {
    const id = otherPerson(req)
    const input = z.object({ role }).parse(req.body)
    const current = await find(id)
    if (!current) throw gone()
    if (current.role === input.role) return void res.json(current)
    const updated = await changeRole(id, current.role, input.role)
    await recordActivity(store, req.staff!, {
      action: 'changed the role of', entity_type: 'team', entity_id: id, summary: `${updated.full_name || updated.email} to ${ROLE_NAME[updated.role]}`,
    })
    res.json(updated)
  }

  const remove: RequestHandler = async (req, res) => {
    const id = otherPerson(req)
    const current = await find(id)
    if (!current) throw gone()
    if (current.role === 'super_admin') await changeRole(id, current.role, 'admin')
    // The account goes first: while the profile is there, a removal that failed can be tried again.
    await auth.deleteUser(id)
    await store.remove('profiles', { user_id: id })
    await recordActivity(store, req.staff!, { action: 'removed', entity_type: 'team', entity_id: id, summary: current.full_name || current.email })
    res.status(204).end()
  }

  return { list, create, update, remove }
}
