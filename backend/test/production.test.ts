// How the server behaves on a live host. Its own file, because the environment is read once.
process.env.DOTENV_CONFIG_PATH = '/dev/null'
Object.assign(process.env, {
  NODE_ENV: 'production', RATE_LIMIT: 'on', TRUST_PROXY: '1', CLIENT_URL: 'https://site.test/, https://other.test',
  SUPABASE_URL: 'https://project.example', SUPABASE_SERVICE_ROLE_KEY: 'fake',
  RESEND_API_KEY: '', RESEND_FROM_EMAIL: '', ARKESEL_API_KEY: '', ADMIN_NOTIFY_EMAIL: 'boss@x.test',
})
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { request, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

let server: Server
const printed: string[] = []
const { log } = console

before(async () => {
  const { createApp } = await import('../src/app.js')
  const { assemble } = await import('../src/context.js')
  const { createLocalAuth } = await import('../src/services/auth.js')
  const { createLocalStore, openLocalDatabase } = await import('../src/store/local.js')
  const db = await openLocalDatabase()
  const context = assemble({ store: createLocalStore(db), auth: createLocalAuth(db, 's'), files: {} as never })
  server = createApp(context).listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  console.log = (...parts: unknown[]) => void printed.push(parts.join(' '))
})
after(() => {
  console.log = log
  server.close()
  server.closeAllConnections()
})

/** fetch does not allow a Host header of one's own. */
const send = (method: string, path: string, headers: Record<string, string> = {}, body?: string) =>
  new Promise<{ status: number; text: string }>((resolve, reject) => {
    const { port } = server.address() as AddressInfo
    const req = request({ port, host: '127.0.0.1', method, path, headers }, (res) => {
      let text = ''
      res.on('data', (part) => (text += part))
      res.on('end', () => resolve({ status: res.statusCode!, text }))
    })
    req.on('error', reject)
    req.end(body)
  })

describe('in production', () => {
  it('refuses to start without the values that nobody can guess', () => {
    const start = (changes: Record<string, string | undefined>) => {
      const env = { ...process.env, ...changes }
      const { stderr, status } = spawnSync(process.execPath, ['--import', 'tsx', fileURLToPath(new URL('../src/config/env.ts', import.meta.url))], { env, encoding: 'utf8' })
      return status === 0 ? 'started' : stderr
    }
    assert.equal(start({}), 'started')
    assert.equal(start({ TRUST_PROXY: '0' }), 'started')
    for (const value of [undefined, '', ' ']) assert.match(start({ TRUST_PROXY: value }), /TRUST_PROXY is required in production/)
    assert.match(start({ CLIENT_URL: undefined }), /CLIENT_URL is required in production/)
    assert.equal(start({ NODE_ENV: 'development', TRUST_PROXY: undefined, CLIENT_URL: undefined }), 'started')
  })

  it('gives search engines the real address, whatever Host is sent', async () => {
    const headers = { host: 'evil.example', 'x-forwarded-host': 'evil.example' }
    for (const path of ['/robots.txt', '/sitemap.xml', '/about']) {
      const { text } = await send('GET', path, headers)
      assert.doesNotMatch(text, /evil/, path)
      if (path !== '/about') assert.match(text, /https:\/\/site\.test\//)
    }
  })

  it('keeps messages and personal details out of the log', async () => {
    const body = { full_name: 'Ama Mensah', email: 'ama@v.test', phone: '0241234567', pathway: 'fund', country: 'Ghana', interests: ['venture_studio'], consent: true, message: 'PRIVATE words', sms_consent: true }
    const headers = { 'content-type': 'application/json' }
    assert.equal((await send('POST', '/api/submissions', headers, JSON.stringify(body))).status, 201)
    assert.equal((await send('POST', '/api/newsletter?email=ama@v.test', headers, JSON.stringify({ email: 'ama@v.test', consent: true }))).status, 200)
    await new Promise((resolve) => setTimeout(resolve, 400))
    const all = printed.join('\n')
    assert.match(all, /\[email simulated\]/)
    assert.match(all, /\[sms simulated\]/)
    assert.doesNotMatch(all, /Ama|Mensah|v\.test|x\.test|241234567|PRIVATE|token/)
  })

  it('limits page requests by visitor, and generously', async () => {
    const open = async (visitor: string, times: number) => {
      const answers = await Promise.all(Array.from({ length: times }, () => send('GET', '/sitemap.xml', { 'x-forwarded-for': visitor })))
      return answers.filter(({ status }) => status === 429).length
    }
    assert.equal(await open('41.0.0.1', 620), 20)
    assert.equal(await open('41.0.0.2', 1), 0)
  })
})
