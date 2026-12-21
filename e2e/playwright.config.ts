import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from '@playwright/test'
import { API, API_LOG, API_PORT, DATA, PEOPLE, RUN, startsRun, WEB, WEB_PORT } from './support/env'

const folder = (path: string) => fileURLToPath(new URL(path, import.meta.url))
const site = join(DATA, 'site')

if (startsRun) process.on('exit', () => rmSync(DATA, { recursive: true, force: true }))

/**
 * Starts its own servers, so a run never meets the ones used for development. Parts can be run alone:
 *   npm run test:e2e -- --project=cms
 * Two halves can run side by side, each with its own servers and database:
 *   npm run test:e2e -- --project=layout  and  E2E_RUN=1 npm run test:e2e -- --project=site --project=a11y --project=cms
 */
export default defineConfig({
  testDir: '.',
  outputDir: RUN ? `results-${RUN}` : 'results',
  reporter: [['list'], ['html', { outputFolder: RUN ? `report-${RUN}` : 'report', open: 'never' }]],
  globalSetup: './support/setup.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  workers: '60%',
  timeout: 30_000,
  expect: { timeout: 7_000 },
  use: {
    baseURL: WEB,
    channel: 'chrome',
    locale: 'en-GB',
    timezoneId: 'Africa/Accra',
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'layout', testDir: 'layout' },
    { name: 'site', testDir: 'site' },
    { name: 'a11y', testDir: 'a11y' },
    { name: 'cms', testDir: 'cms' },
  ],
  webServer: [
    {
      // The log is kept because emails that are not sent are written there, links and all.
      command: `npx tsx src/index.ts > "${API_LOG}" 2>&1`,
      cwd: folder('../backend'),
      url: `${API}/health`,
      reuseExistingServer: false,
      env: {
        // backend/.env is not read at all. The blanks also cover keys set in the shell.
        DOTENV_CONFIG_PATH: '/dev/null',
        SUPABASE_URL: '',
        SUPABASE_SERVICE_ROLE_KEY: '',
        RESEND_API_KEY: '',
        RESEND_FROM_EMAIL: '',
        ARKESEL_API_KEY: '',
        ADMIN_NOTIFY_EMAIL: '',
        NODE_ENV: 'development',
        RATE_LIMIT: 'off',
        PORT: String(API_PORT),
        CLIENT_URL: WEB,
        LOCAL_DATA_DIR: DATA,
        LOCAL_ADMIN_EMAIL: PEOPLE.super_admin.email,
        LOCAL_ADMIN_PASSWORD: PEOPLE.super_admin.password,
      },
    },
    {
      // Built once, so editing a file during a run cannot reload a page under test. Built in
      // development mode, so React's warnings reach the console, where every test looks for them.
      command: `npx vite build --mode development --minify false --logLevel warn --emptyOutDir --outDir "${site}" && npx vite preview --outDir "${site}" --port ${WEB_PORT} --strictPort`,
      cwd: folder('../frontend'),
      url: WEB,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        NODE_ENV: 'development',
        API_PROXY: `http://localhost:${API_PORT}`,
        VITE_API_URL: '',
        VITE_SUPABASE_URL: '',
        VITE_SUPABASE_ANON_KEY: '',
      },
    },
  ],
})
