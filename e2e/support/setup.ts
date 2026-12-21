import { writeFileSync } from 'node:fs'
import { request } from '@playwright/test'
import { API, PEOPLE, sessionOf, WEB, type Role } from './env'

/** Adds an administrator and an editor beside the first account, then keeps a signed-in session for each. */
export default async function setup() {
  const http = await request.newContext()

  async function send<T>(path: string, data: object, token?: string): Promise<T> {
    const response = await http.post(API + path, { data, headers: token ? { Authorization: `Bearer ${token}` } : {} })
    if (!response.ok()) throw new Error(`POST ${path} answered ${response.status()}: ${await response.text()}`)
    return response.json()
  }

  async function signIn(role: Role): Promise<string> {
    const { email, password } = PEOPLE[role]
    const { token } = await send<{ token: string }>('/auth/login', { email, password })
    const localStorage = [{ name: 'raupam-session', value: token }]
    writeFileSync(sessionOf(role), JSON.stringify({ cookies: [], origins: [{ origin: WEB, localStorage }] }))
    return token
  }

  const owner = await signIn('super_admin')
  for (const role of ['admin', 'editor'] as const) {
    await send('/team', { ...PEOPLE[role], role }, owner)
    await signIn(role)
  }
  await http.dispose()
}
