import { writeFileSync } from 'node:fs'
import { request } from '@playwright/test'
import { API, PEOPLE, SECTIONS_PAGE, sessionOf, WEB, type Role } from './env'

/**
 * Adds an administrator and an editor beside the first account, and keeps a signed-in session for each.
 * Then publishes a copy of the archived page that uses the page builder, for the tests of public pages.
 */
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

  const headers = { Authorization: `Bearer ${owner}` }
  const { items } = await (await http.get(`${API}/admin/content?type=page&q=Host+a+Two+Chairs`, { headers })).json()
  if (!items[0]?.sections.length) throw new Error('The sample page made of sections is missing')
  const { summary, body, sections } = items[0]
  await send('/content', { type: 'page', title: 'Made of sections', slug: SECTIONS_PAGE.slice(1), summary, body, sections, status: 'published' }, owner)
  await http.dispose()
}
