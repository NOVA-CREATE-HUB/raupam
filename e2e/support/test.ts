import { readFileSync } from 'node:fs'
import { test as base, expect, type APIResponse, type BrowserContext, type Page } from '@playwright/test'
import { API, sessionOf, type Role } from './env'

interface Options {
  /** Who the test's own page is signed in as. Nobody by default. */
  role: Role | null
  /** Requests the test expects to be refused, as "METHOD /path status". Any other problem fails the test. */
  refusals: RegExp[]
  /** What the visitor told the cookie banner before the test began. Null leaves the banner up. */
  cookies: 'all' | 'essential' | null
}

interface Fixtures {
  /** Collects console errors, page errors and failed requests from every page, and fails the test if there are any. */
  health: (context: BrowserContext) => void
  /** Opens a second browser session, signed in as someone else or as a visitor. */
  openAs: (role: Role | null) => Promise<Page>
  /** Calls the API directly. */
  call: (role: Role | null, method: string, path: string, data?: unknown) => Promise<APIResponse>
}

export function tokenOf(role: Role): string {
  const state = JSON.parse(readFileSync(sessionOf(role), 'utf8'))
  return state.origins[0].localStorage[0].value
}

/** Only when nothing is kept yet, so a test that answers the banner itself keeps its answer across reloads. */
export const answerBanner = (context: BrowserContext, choice: 'all' | 'essential' | null) =>
  choice
    ? context.addInitScript((value) => {
        try {
          if (!localStorage.getItem('raupam-cookies')) localStorage.setItem('raupam-cookies', value)
        } catch {
          // Storage is blocked, and the banner shows.
        }
      }, choice)
    : Promise.resolve()

const pathOf = (url: string) => {
  const { pathname, search } = new URL(url)
  return pathname + search
}

export const test = base.extend<Options & Fixtures>({
  role: [null, { option: true }],
  refusals: [[], { option: true }],
  cookies: ['all', { option: true }],
  context: async ({ context, cookies }, use) => {
    await answerBanner(context, cookies)
    await use(context)
  },
  storageState: async ({ role }, use) => use(role ? sessionOf(role) : undefined),

  health: [
    async ({ context, refusals }, use) => {
      const problems: string[] = []
      const watch = (watched: BrowserContext) => {
        watched.on('weberror', (event) => problems.push(`Page error: ${event.error().stack ?? event.error().message}`))
        watched.on('console', (message) => {
          // The browser also logs refused requests, without saying which. They are recorded below.
          if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) problems.push(`Console error: ${message.text()}`)
        })
        watched.on('requestfailed', (request) => {
          const reason = request.failure()?.errorText ?? 'failed'
          // The site cancels its own requests when a page is left, which is not a failure.
          if (reason !== 'net::ERR_ABORTED') problems.push(`${request.method()} ${pathOf(request.url())} ${reason}`)
        })
        watched.on('response', (response) => {
          if (response.status() < 400) return
          const line = `${response.request().method()} ${pathOf(response.url())} ${response.status()}`
          if (!refusals.some((expected) => expected.test(line))) problems.push(line)
        })
      }
      watch(context)
      await use(watch)
      expect(problems, 'console errors, page errors and failed requests').toEqual([])
    },
    { auto: true },
  ],

  openAs: async ({ browser, health, cookies }, use, { project }) => {
    const opened: BrowserContext[] = []
    await use(async (role) => {
      const { baseURL, locale, timezoneId, viewport } = project.use
      const context = await browser.newContext({ baseURL, locale, timezoneId, viewport, storageState: role ? sessionOf(role) : undefined })
      health(context)
      await answerBanner(context, cookies)
      opened.push(context)
      return context.newPage()
    })
    for (const context of opened) await context.close()
  },

  call: async ({ request }, use) => {
    await use((role, method, path, data) =>
      request.fetch(API + path, { method, data, headers: role ? { Authorization: `Bearer ${tokenOf(role)}` } : {} }),
    )
  },
})

/** A name no other test uses, so tests can share one database. */
let made = 0
export const unique = (words: string) => `${words} ${test.info().workerIndex}${Date.now().toString(36)}${++made}`

export { expect }
