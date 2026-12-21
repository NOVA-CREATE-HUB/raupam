import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer, type AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { BrowserContext, Page } from '@playwright/test'
import { PEOPLE, WEB } from './env'
import { answerBanner, test as shared } from './test'

interface Own {
  origin: string
  token: string
}

const freePort = () =>
  new Promise<number>((resolve) => {
    const probe = createServer().listen(0, () => {
      const { port } = probe.address() as AddressInfo
      probe.close(() => resolve(port))
    })
  })

/** Sends what a page asks of the API to the worker's own server. The site itself is the shared build. */
const reroute = (context: BrowserContext, { origin }: Own) =>
  context.route(/^[^?]*\/(api|uploads)\//, (route) => {
    const { pathname, search } = new URL(route.request().url())
    return route.continue({ url: origin + pathname + search })
  })

const sessionFor = ({ token }: Own) => ({ cookies: [], origins: [{ origin: WEB, localStorage: [{ name: 'raupam-session', value: token }] }] })

/**
 * The usual test, with a server and a database that belong to its worker alone. For tests that turn the
 * settings of the whole site over, which would otherwise pull the page from under every other test.
 * Everybody who signs in here is the first administrator.
 */
export const test = shared.extend<object, { own: Own }>({
  own: [
    async ({ playwright }, use) => {
      const data = mkdtempSync(join(tmpdir(), 'raupam-own-'))
      const port = await freePort()
      const server = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], {
        cwd: fileURLToPath(new URL('../../backend', import.meta.url)),
        stdio: 'ignore',
        env: {
          ...process.env,
          DOTENV_CONFIG_PATH: '/dev/null',
          SUPABASE_URL: '',
          SUPABASE_SERVICE_ROLE_KEY: '',
          RESEND_API_KEY: '',
          RESEND_FROM_EMAIL: '',
          ARKESEL_API_KEY: '',
          ADMIN_NOTIFY_EMAIL: '',
          NODE_ENV: 'development',
          RATE_LIMIT: 'off',
          PORT: String(port),
          CLIENT_URL: WEB,
          LOCAL_DATA_DIR: data,
          LOCAL_ADMIN_EMAIL: PEOPLE.super_admin.email,
          LOCAL_ADMIN_PASSWORD: PEOPLE.super_admin.password,
        },
      })
      const origin = `http://localhost:${port}`
      const http = await playwright.request.newContext()
      try {
        const { email, password } = PEOPLE.super_admin
        let token = ''
        for (let tries = 0; !token; tries++) {
          const answer = await http.post(`${origin}/api/auth/login`, { data: { email, password } }).catch(() => null)
          if (answer?.ok()) token = ((await answer.json()) as { token: string }).token
          else if (tries > 150) throw new Error('The server of this worker did not start')
          else await new Promise((next) => setTimeout(next, 200))
        }
        await use({ origin, token })
      } finally {
        await http.dispose()
        server.kill()
        rmSync(data, { recursive: true, force: true })
      }
    },
    { scope: 'worker', timeout: 60_000 },
  ],
  storageState: async ({ role, own }, use) => use(role ? sessionFor(own) : undefined),
  context: async ({ context, own }, use) => {
    await reroute(context, own)
    await use(context)
  },
  openAs: async ({ browser, health, own, cookies }, use, { project }) => {
    const opened: BrowserContext[] = []
    await use(async (role): Promise<Page> => {
      const { baseURL, locale, timezoneId, viewport } = project.use
      const context = await browser.newContext({ baseURL, locale, timezoneId, viewport, storageState: role ? sessionFor(own) : undefined })
      health(context)
      await reroute(context, own)
      await answerBanner(context, cookies)
      opened.push(context)
      return context.newPage()
    })
    for (const context of opened) await context.close()
  },
  call: async ({ request, own }, use) => {
    await use((role, method, path, data) =>
      request.fetch(`${own.origin}/api${path}`, { method, data, headers: role ? { Authorization: `Bearer ${own.token}` } : {} }),
    )
  },
})

export { expect } from './test'
