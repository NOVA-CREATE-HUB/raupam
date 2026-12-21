process.env.CLIENT_URL = 'https://site.test'
process.env.RATE_LIMIT = 'off'
import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import { createClient } from '@supabase/supabase-js'
import type { AuthProvider } from '../src/services/auth.js'
import { start } from './support/harness.js'

type Answer = { status: number; body?: unknown }

const quietly = async <T>(work: () => Promise<T>) => {
  const { error } = console
  console.error = () => {}
  try {
    return await work()
  } finally {
    console.error = error
  }
}

/** Supabase Auth with its answers given here, so nothing leaves the machine. */
async function supabaseAuth(answer: (method: string, url: URL, body: any) => Answer): Promise<AuthProvider> {
  const { createSupabaseAuth } = await import('../src/services/auth.js')
  const client = createClient('https://project.example', 'key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        const { status, body = {} } = answer(init?.method ?? 'GET', new URL(String(input)), init?.body ? JSON.parse(String(init.body)) : undefined)
        if (status === 0) throw new TypeError('fetch failed')
        return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'x-supabase-api-version': '2024-01-01' } })
      },
    },
  })
  return createSupabaseAuth(client)
}

let h: Awaited<ReturnType<typeof start>>
/** What the server signs people in with. Each test may swap parts of it. */
let swapped: Partial<AuthProvider> = {}
before(async () => {
  h = await start((auth) => new Proxy(auth, { get: (target, key) => Reflect.get(swapped, key) ?? Reflect.get(target, key) }))
})
after(() => h.stop())
beforeEach(() => {
  swapped = {}
})

const add = (email: string, password = 'password-1234') =>
  h.api('POST', '/team', { email, full_name: 'New person', password, role: 'editor' }, 'super_admin')
const signIn = async (email: string, password: string) => (await h.auth.local!.signIn(email, password)) !== null

describe('checking a session with Supabase', () => {
  const ask = async (answer: Answer) => {
    swapped = { verify: (await supabaseAuth(() => answer)).verify }
    return (await quietly(() => h.api('GET', '/auth/me', undefined, 'a.b.c'))).status
  }
  it('answers 401 only when the token was refused', async () => {
    assert.equal(await ask({ status: 401, body: { code: 'no_authorization', message: 'x' } }), 401)
    assert.equal(await ask({ status: 403, body: { code: 'bad_jwt', message: 'x' } }), 401)
    // The library gives this one a status of its own.
    assert.equal(await ask({ status: 403, body: { code: 'session_not_found', message: 'x' } }), 401)
  })
  it('answers 503 when Supabase could not say, so the browser keeps the session', async () => {
    for (const status of [0, 429, 500, 502, 503, 504]) assert.equal(await ask({ status, body: { code: 'x', message: 'x' } }), 503, String(status))
  })
  it('lets the right person in', async () => {
    assert.equal(await ask({ status: 200, body: { id: h.ids.editor, email: 'editor@x.test' } }), 200)
  })
})

describe('adding somebody', () => {
  it('shows what Supabase refused, next to the field', async () => {
    const cases = { weak_password: [400, 'password'], email_address_invalid: [400, 'email'] } as const
    for (const [code, [status, field]] of Object.entries(cases)) {
      swapped = { createUser: (await supabaseAuth(() => ({ status: 422, body: { code, message: 'no' } }))).createUser }
      const reply = await add('refused@x.test')
      assert.equal(reply.status, status, code)
      assert.ok(reply.body.fields[field])
    }
  })

  it('takes over an account that has no CMS profile, and locks out whoever had it', async () => {
    const stranger = await h.auth.createUser('hire@x.test', 'strangers-password')
    const old = (await h.auth.local!.signIn('hire@x.test', 'strangers-password'))!
    assert.equal((await h.api('GET', '/auth/me', undefined, old)).status, 403)
    const reply = await add('hire@x.test')
    assert.equal(reply.status, 201)
    assert.equal(reply.body.user_id, stranger.id)
    assert.equal((await h.api('GET', '/auth/me', undefined, old)).status, 401)
    assert.equal(await signIn('hire@x.test', 'strangers-password'), false)
    assert.equal(await signIn('hire@x.test', 'password-1234'), true)
  })

  it('never touches the password of somebody who is already on the team', async () => {
    assert.equal((await add('admin@x.test')).status, 409)
    assert.equal(await signIn('admin@x.test', 'password-123'), true)
    // Their address changed in the sign-in service, so the profile still shows the old one.
    await h.db.query(`update auth.users set email = 'renamed@x.test' where id = $1`, [h.ids.admin])
    assert.equal((await add('renamed@x.test')).status, 409)
    assert.equal(await signIn('renamed@x.test', 'password-123'), true)
  })

  it('finds the account in Supabase on whichever page it is', async () => {
    const ID = '00000000-0000-4000-8000-000000000031'
    const calls: string[] = []
    const page = (n: number) => Array.from({ length: n === 3 ? 2 : 1000 }, (_, i) => ({ id: `00000000-0000-4000-8000-${`${n}${i}`.padStart(12, '0')}`, email: `p${n}-${i}@x.test` }))
    const auth = await supabaseAuth((method, url, body) => {
      calls.push(`${method} ${url.pathname}`)
      if (method === 'PUT') return { status: 200, body: { id: ID, ...body } }
      return { status: 200, body: { users: page(Number(url.searchParams.get('page'))) } }
    })
    assert.deepEqual(await auth.findUser('p3-1@x.test'), { id: ID, email: 'p3-1@x.test' })
    assert.equal(await auth.findUser('nobody@x.test'), null)
    await auth.setPassword(ID, 'password-1234')
    assert.equal(calls.at(-1), `PUT /auth/v1/admin/users/${ID}`)
  })
})

describe('removing somebody', () => {
  it('can be tried again after the sign-in service failed', async () => {
    const { user_id } = (await add('leaver@x.test')).body
    let failures = 1
    swapped = {
      deleteUser: async (id) => {
        if (failures-- > 0) throw new Error('Auth is down')
        await h.auth.deleteUser(id)
      },
    }
    const remove = () => quietly(() => h.api('DELETE', `/team/${user_id}`, undefined, 'super_admin'))
    assert.equal((await remove()).status, 500)
    assert.equal(await h.store.count('profiles', { where: { user_id } }), 1)
    assert.equal((await remove()).status, 204)
    assert.equal(await h.store.count('profiles', { where: { user_id } }), 0)
    assert.equal(await signIn('leaver@x.test', 'password-1234'), false)
    assert.equal((await add('leaver@x.test')).status, 201)
  })
  it('counts an account that is already gone as removed', async () => {
    const auth = await supabaseAuth(() => ({ status: 404, body: { code: 'user_not_found', message: 'x' } }))
    await auth.deleteUser('6f1f4e0e-2f5c-4b7e-9a53-0d6f1f6b2f11')
  })
})
