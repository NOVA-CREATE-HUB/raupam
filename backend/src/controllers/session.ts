import { randomUUID } from 'node:crypto'
import type { RequestHandler } from 'express'
import { z } from 'zod'
import type { Context } from '../context.js'
import { HttpError } from '../middleware/error.js'
import { emailAddress, password } from './schemas.js'

export function sessionController({ store, auth, comms }: Context) {
  /** Signing in and resetting happen here only for the local database. */
  function local() {
    if (!auth.local) throw new HttpError(404, 'This server signs people in through Supabase.')
    return auth.local
  }

  const signIn: RequestHandler = async (req, res) => {
    const provider = local()
    const input = z
      .object({ email: z.string().trim().toLowerCase().max(254), password: z.string().max(200) })
      .parse(req.body)
    const token = await provider.signIn(input.email, input.password)
    if (!token) throw new HttpError(401, 'That email and password do not match.')
    res.json({ token })
  }

  const forgot: RequestHandler = async (req, res) => {
    const provider = local()
    const { email } = z.object({ email: emailAddress }).parse(req.body)
    const token = await provider.createReset(email)
    if (token) void comms.sendPasswordReset(email, token, randomUUID())
    // The same answer every time, so nobody can find out who has an account.
    res.json({ ok: true })
  }

  const reset: RequestHandler = async (req, res) => {
    const provider = local()
    const input = z.object({ token: z.string().max(1000), password }).parse(req.body)
    if (!(await provider.resetPassword(input.token, input.password))) {
      throw new HttpError(400, 'This link has expired or was already used. Ask for a new one.')
    }
    res.json({ ok: true })
  }

  const me: RequestHandler = (req, res) => {
    res.json(req.staff)
  }

  const updateMe: RequestHandler = async (req, res) => {
    const patch = z.object({ full_name: z.string().trim().min(1, 'Add your name').max(120, 'Use at most 120 characters') }).parse(req.body)
    const updated = await store.update('profiles', { user_id: req.staff!.user_id }, patch)
    if (!updated) throw new HttpError(401, 'Please sign in to continue.')
    res.json(updated)
  }

  return { signIn, forgot, reset, me, updateMe }
}
