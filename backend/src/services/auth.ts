import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { PGlite } from '@electric-sql/pglite'
import { isAuthSessionMissingError, type SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { HttpError } from '../middleware/error.js'
import { DuplicateError } from '../store/types.js'

export interface AuthUser {
  id: string
  email: string
}

export interface AuthProvider {
  /** Returns the user a bearer token belongs to, or null when it is invalid or expired. */
  verify(token: string): Promise<AuthUser | null>
  createUser(email: string, password: string): Promise<AuthUser>
  /** Deleting somebody who is already gone counts as done. Their CMS profile goes with them. */
  deleteUser(id: string): Promise<void>
  findUser(email: string): Promise<AuthUser | null>
  /** Also ends every session the account had. */
  setPassword(id: string, password: string): Promise<void>
  /** Only the local provider has these; with Supabase the browser talks to it directly. */
  local?: {
    /** Returns a session token, or null when the details do not match. */
    signIn(email: string, password: string): Promise<string | null>
    /** Returns a token for one password change within the hour, or null when nobody has that email. */
    createReset(email: string): Promise<string | null>
    /** Returns false when the token has expired or was already used. */
    resetPassword(token: string, password: string): Promise<boolean>
  }
}

const USERS_PER_PAGE = 1000

/** Turns what Supabase Auth says about a new account or password into something the form can show. */
function refusal({ code, message }: { code?: string; message: string }): Error {
  if (code === 'email_exists' || code === 'user_already_exists') return new DuplicateError(message)
  if (code === 'weak_password') {
    const problem = 'That password is too easy to guess. Try a longer one.'
    return new HttpError(400, problem, { password: problem })
  }
  if (code === 'email_address_invalid') {
    const problem = 'That email address cannot be used.'
    return new HttpError(400, problem, { email: problem })
  }
  return new Error(message)
}

export function createSupabaseAuth(client: SupabaseClient): AuthProvider {
  return {
    async verify(token) {
      const { data, error } = await client.auth.getUser(token)
      if (!error) return data.user.email ? { id: data.user.id, email: data.user.email } : null
      if (error.status === 401 || error.status === 403 || isAuthSessionMissingError(error)) return null
      // An outage says nothing about the token. A 401 here would sign the whole team out.
      console.error('Supabase could not check who is signed in:', error.message)
      throw new HttpError(503, 'We cannot check who is signed in at the moment. Please try again shortly.')
    },
    async createUser(email, password) {
      const { data, error } = await client.auth.admin.createUser({ email, password, email_confirm: true })
      if (error) throw refusal(error)
      return { id: data.user.id, email }
    },
    async deleteUser(id) {
      const { error } = await client.auth.admin.deleteUser(id)
      if (error && error.code !== 'user_not_found') throw new Error(error.message)
    },
    async findUser(email) {
      // Supabase has no search by address.
      for (let page = 1; ; page++) {
        const { data, error } = await client.auth.admin.listUsers({ page, perPage: USERS_PER_PAGE })
        if (error) throw new Error(error.message)
        const user = data.users.find((candidate) => candidate.email?.toLowerCase() === email)
        if (user) return { id: user.id, email }
        if (data.users.length < USERS_PER_PAGE) return null
      }
    },
    async setPassword(id, password) {
      const { error } = await client.auth.admin.updateUserById(id, { password, email_confirm: true })
      if (error) throw refusal(error)
    },
  }
}

const LIFETIME_MS = { session: 8 * 60 * 60 * 1000, reset: 60 * 60 * 1000 }

const hash = (password: string, salt = randomBytes(16).toString('hex')) =>
  `${salt}:${scryptSync(password, salt, 32).toString('hex')}`

function same(a: string, b: string) {
  const [left, right] = [Buffer.from(a), Buffer.from(b)]
  return left.length === right.length && timingSafeEqual(left, right)
}

interface Account extends AuthUser {
  encrypted_password: string
}

const claimsSchema = z.object({ sub: z.uuid(), exp: z.number() })

function readClaims(payload: string) {
  try {
    return claimsSchema.parse(JSON.parse(Buffer.from(payload, 'base64url').toString()))
  } catch {
    return null
  }
}

/** Development stand-in for Supabase Auth. env.ts refuses to start in production without Supabase. */
export function createLocalAuth(db: PGlite, secret: string): AuthProvider {
  const unusableHash = hash(randomBytes(16).toString('hex'))

  const findAccount = async (column: 'id' | 'email', value: string) =>
    (await db.query<Account>(`select id, email, encrypted_password from auth.users where ${column} = $1`, [value])).rows[0]

  /**
   * The password hash is part of what is signed, so changing the password ends every session and
   * makes a reset link single-use. The purpose stops one kind of token passing for the other.
   */
  const sign = (purpose: keyof typeof LIFETIME_MS, payload: string, account: Account) =>
    createHmac('sha256', secret).update(`${purpose}.${payload}.${account.encrypted_password}`).digest('base64url')

  function issue(purpose: keyof typeof LIFETIME_MS, account: Account) {
    const claims = { sub: account.id, exp: Date.now() + LIFETIME_MS[purpose] }
    const payload = Buffer.from(JSON.stringify(claims)).toString('base64url')
    return `${payload}.${sign(purpose, payload, account)}`
  }

  async function open(purpose: keyof typeof LIFETIME_MS, token: string): Promise<Account | null> {
    const [payload = '', signature = ''] = token.split('.')
    const claims = readClaims(payload)
    if (!claims || claims.exp < Date.now()) return null
    const account = await findAccount('id', claims.sub)
    return account && same(signature, sign(purpose, payload, account)) ? account : null
  }

  return {
    async verify(token) {
      const account = await open('session', token)
      return account && { id: account.id, email: account.email }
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
    async findUser(email) {
      const account = await findAccount('email', email)
      return account ? { id: account.id, email: account.email } : null
    },
    async setPassword(id, password) {
      await db.query('update auth.users set encrypted_password = $1 where id = $2', [hash(password), id])
    },
    local: {
      async signIn(email, password) {
        const account = await findAccount('email', email)
        // Hash even when the account is unknown, so timing does not reveal which emails exist.
        const stored = account?.encrypted_password ?? unusableHash
        const matches = same(stored, hash(password, stored.split(':')[0]))
        return matches && account ? issue('session', account) : null
      },
      async createReset(email) {
        const account = await findAccount('email', email)
        return account ? issue('reset', account) : null
      },
      async resetPassword(token, password) {
        const account = await open('reset', token)
        if (!account) return false
        // Matching on the old hash lets only one of two simultaneous uses through.
        const { rows } = await db.query(
          'update auth.users set encrypted_password = $1 where id = $2 and encrypted_password = $3 returning id',
          [hash(password), account.id, account.encrypted_password],
        )
        return rows.length === 1
      },
    },
  }
}
