import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { PGlite } from '@electric-sql/pglite'
import type { SupabaseClient } from '@supabase/supabase-js'
import { DuplicateError } from '../store/types.js'

export interface AuthUser {
  id: string
  email: string
}

export interface AuthProvider {
  /** Returns the user a bearer token belongs to, or null when it is invalid or expired. */
  verify(token: string): Promise<AuthUser | null>
  createUser(email: string, password: string): Promise<AuthUser>
  deleteUser(id: string): Promise<void>
  /** Only the local provider signs people in; with Supabase the browser talks to it directly. */
  signIn?(email: string, password: string): Promise<string | null>
}

export function createSupabaseAuth(client: SupabaseClient): AuthProvider {
  return {
    async verify(token) {
      const { data, error } = await client.auth.getUser(token)
      return error || !data.user?.email ? null : { id: data.user.id, email: data.user.email }
    },
    async createUser(email, password) {
      const { data, error } = await client.auth.admin.createUser({ email, password, email_confirm: true })
      if (error?.code === 'email_exists') throw new DuplicateError(error.message)
      if (error) throw new Error(error.message)
      return { id: data.user.id, email }
    },
    async deleteUser(id) {
      const { error } = await client.auth.admin.deleteUser(id)
      if (error) throw new Error(error.message)
    },
  }
}

const SESSION_MS = 8 * 60 * 60 * 1000

const hash = (password: string, salt = randomBytes(16).toString('hex')) =>
  `${salt}:${scryptSync(password, salt, 32).toString('hex')}`

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

/** Development stand-in for Supabase Auth. env.ts refuses to start in production without Supabase. */
export function createLocalAuth(db: PGlite, secret: string): AuthProvider {
  const sign = (payload: string) => createHmac('sha256', secret).update(payload).digest('base64url')
  const unusableHash = hash(randomBytes(16).toString('hex'))

  return {
    async verify(token) {
      const [payload = '', signature = ''] = token.split('.')
      if (!same(signature, sign(payload))) return null
      const { sub, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { sub: string; exp: number }
      if (exp < Date.now()) return null
      const { rows } = await db.query<AuthUser>('select id, email from auth.users where id = $1', [sub])
      return rows[0] ?? null
    },
    async createUser(email, password) {
      const { rows } = await db.query<AuthUser>(
        `insert into auth.users (email, encrypted_password) values ($1, $2)
         on conflict (email) do nothing returning id, email`,
        [email, hash(password)],
      )
      if (!rows[0]) throw new DuplicateError('That email already has an account.')
      return rows[0]
    },
    async deleteUser(id) {
      await db.query('delete from auth.users where id = $1', [id])
    },
    async signIn(email, password) {
      const { rows } = await db.query<{ id: string; encrypted_password: string }>(
        'select id, encrypted_password from auth.users where email = $1',
        [email],
      )
      // Hash even when the account is unknown, so timing does not reveal which emails exist.
      const stored = rows[0]?.encrypted_password ?? unusableHash
      const matches = same(stored, hash(password, stored.split(':')[0]))
      if (!matches || !rows[0]) return null
      const payload = Buffer.from(JSON.stringify({ sub: rows[0].id, exp: Date.now() + SESSION_MS })).toString('base64url')
      return `${payload}.${sign(payload)}`
    },
  }
}
