// Builds the people routes on an in-memory database, with chosen provider keys and a stubbed fetch.
import type { AddressInfo } from 'node:net'
import type { AuthProvider } from '../../src/services/auth.js'
export type Call = { url: string; body: any; headers: Headers; at: number }
export const calls: Call[] = []
export let reply: (call: Call, signal?: AbortSignal | null) => Promise<Response> | Response = () =>
  Response.json({ id: 'x' })
export const setReply = (f: typeof reply) => {
  reply = f
}
export const realFetch = globalThis.fetch
globalThis.fetch = (async (input: any, init: any = {}) => {
  const url = String(input)
  if (url.startsWith('http://127.0.0.1')) return realFetch(input, init)
  const call = { url, body: JSON.parse(init.body), headers: new Headers(init.headers), at: Date.now() }
  calls.push(call)
  return reply(call, init.signal)
}) as any

/** `change` may stand in front of the sign-in provider, to make it fail. */
export async function start(change = (auth: AuthProvider) => auth) {
  const express = (await import('express')).default
  const { openLocalDatabase, createLocalStore } = await import('../../src/store/local.js')
  const { createLocalAuth } = await import('../../src/services/auth.js')
  const { assemble } = await import('../../src/context.js')
  const { createPeopleRoutes } = await import('../../src/routes/people.js')
  const { createAuthMiddleware } = await import('../../src/middleware/auth.js')
  const { createLimits } = await import('../../src/middleware/rateLimit.js')
  const { handleErrors, notFound } = await import('../../src/middleware/error.js')
  const db = await openLocalDatabase()
  const store = createLocalStore(db)
  const auth = createLocalAuth(db, 'test-secret')
  const context = assemble({ store, auth: change(auth), files: {} as any })
  const app = express()
  app.use('/api', express.json(), createPeopleRoutes(context, createAuthMiddleware(store, context.auth), createLimits()))
  app.use(notFound)
  app.use(handleErrors)
  const server = app.listen(0)
  await new Promise((r) => server.once('listening', r))
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
  const tokens: Record<string, string> = {},
    ids: Record<string, string> = {}
  for (const role of ['super_admin', 'admin', 'editor'] as const) {
    const u = await auth.createUser(`${role}@x.test`, 'password-123')
    await store.insert('profiles', { user_id: u.id, email: u.email, full_name: `The ${role}`, role })
    tokens[role] = (await auth.local!.signIn(u.email, 'password-123'))!
    ids[role] = u.id
  }
  async function api(method: string, path: string, body?: unknown, as?: string) {
    const r = await realFetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', ...(as && { authorization: `Bearer ${tokens[as] ?? as}` }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await r.text()
    let json: any = text
    try {
      json = JSON.parse(text)
    } catch {}
    return { status: r.status, body: json, headers: r.headers }
  }
  return {
    db,
    store,
    auth,
    context,
    api,
    tokens,
    ids,
    stop: () => {
      server.close()
      server.closeAllConnections()
    },
  }
}
export const settle = (ms = 150) => new Promise((r) => setTimeout(r, ms))
