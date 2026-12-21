import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { env, usesSupabase } from './config/env.js'
import { createServiceClient } from './config/supabase.js'
import { createLocalAuth, createSupabaseAuth, type AuthProvider } from './services/auth.js'
import { createComms, type Comms } from './services/comms.js'
import { createContentService, type ContentService } from './services/content.js'
import { createEmailSender, type SendEmail } from './services/email.js'
import { createLocalFiles, createSupabaseFiles, type FileStorage } from './services/files.js'
import { createSmsSender, type SendSms } from './services/sms.js'
import { createLocalStore, openLocalDatabase } from './store/local.js'
import { seed } from './store/seed.js'
import { createSupabaseStore } from './store/supabase.js'
import type { Store } from './store/types.js'

export interface Context {
  store: Store
  auth: AuthProvider
  files: FileStorage
  comms: Comms
  content: ContentService
  /** Folder that Express serves at /uploads. Unset when files live in Supabase Storage. */
  uploadsDir?: string
}

export function assemble(
  parts: Omit<Context, 'comms' | 'content'>,
  email: SendEmail = createEmailSender(),
  sms: SendSms = createSmsSender(),
): Context {
  const comms = createComms(parts.store, email, sms)
  return { ...parts, comms, content: createContentService(parts.store, comms) }
}

function readSecret(file: string): string {
  if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString('hex'), { mode: 0o600 })
  return readFileSync(file, 'utf8')
}

async function createLocalContext(): Promise<Context> {
  const dir = resolve(env.LOCAL_DATA_DIR)
  mkdirSync(dir, { recursive: true })
  const db = await openLocalDatabase(dir)
  const store = createLocalStore(db)
  const auth = createLocalAuth(db, readSecret(join(dir, 'secret')))

  if ((await store.count('profiles')) === 0) {
    const password = env.LOCAL_ADMIN_PASSWORD || randomBytes(9).toString('base64url')
    const user = await auth.createUser(env.LOCAL_ADMIN_EMAIL, password)
    await store.insert('profiles', { user_id: user.id, email: user.email, full_name: 'Local admin', role: 'super_admin' })
    if (!env.LOCAL_ADMIN_PASSWORD) console.log(`Local CMS login: ${user.email} / ${password}`)
  }
  await seed(store)

  const uploadsDir = join(dir, 'uploads')
  return assemble({ store, auth, files: createLocalFiles(uploadsDir), uploadsDir })
}

export async function createContext(): Promise<Context> {
  if (!usesSupabase) {
    console.log('Supabase is not configured: using the local development database.')
    return createLocalContext()
  }
  const client = createServiceClient()
  return assemble({
    store: createSupabaseStore(client),
    auth: createSupabaseAuth(client),
    files: createSupabaseFiles(client),
  })
}
