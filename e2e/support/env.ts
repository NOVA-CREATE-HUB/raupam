import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/** Two runs at once each need a number of their own: E2E_RUN=1 beside the usual 0. */
export const RUN = Number(process.env.E2E_RUN ?? 0)
export const API_PORT = 4130 + RUN
export const WEB_PORT = 5230 + RUN
export const API = `http://localhost:${API_PORT}/api`
export const WEB = `http://localhost:${WEB_PORT}`

/** True in the process that starts the run, false in its workers, which inherit the folder below. */
export const startsRun = !process.env.E2E_DATA

/** A new folder for each run: the database, the uploads, the built site, the sessions and the server's log. */
export const DATA = (process.env.E2E_DATA ??= mkdtempSync(join(tmpdir(), 'raupam-e2e-')))
/** A page with every block of the page builder, published by the setup. The sample one is archived. */
export const SECTIONS_PAGE = '/made-of-sections'

export const API_LOG = join(DATA, 'api.log')

export type Role = 'super_admin' | 'admin' | 'editor'

/** Accounts that exist only in the temporary database of a test run. */
export const PEOPLE: Record<Role, { email: string; password: string; full_name: string }> = {
  super_admin: { email: 'super@e2e.test', password: 'e2e-only-super-admin', full_name: 'Local admin' },
  admin: { email: 'admin@e2e.test', password: 'e2e-only-admin', full_name: 'Efua Admin' },
  editor: { email: 'editor@e2e.test', password: 'e2e-only-editor', full_name: 'Kofi Editor' },
}

/** Where a role's signed-in browser state is kept. */
export const sessionOf = (role: Role) => join(DATA, `${role}.json`)
