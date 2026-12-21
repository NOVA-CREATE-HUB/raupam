import type { SupabaseClient } from '@supabase/supabase-js'
import { forget, recall, remember } from './storage'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const LOCAL_KEY = 'raupam-session'

export const usesSupabase = Boolean(url && key)

/** A Supabase reset link reports its problems in the hash, which the library then clears. Read it before that happens. */
const arrivalHash = new URLSearchParams(location.hash.slice(1))

/** Where the auth library keeps the session. This is its own choice of name, written out so that `lastToken` can rely on it. */
const AUTH_KEY = url ? `sb-${new URL(url).hostname.split('.')[0]}-auth-token` : ''

let client: Promise<SupabaseClient> | undefined
/** Loaded only when needed, so visitors to the public site never download the auth library. */
const supabase = () =>
  (client ??= import('@supabase/supabase-js').then(({ createClient }) => {
    const created = createClient(url!, key!, { auth: { storageKey: AUTH_KEY } })
    created.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') announceEnd()
    })
    return created
  }))

const inAdmin = () => /^\/(admin|preview)/.test(location.pathname)

export async function getToken(): Promise<string | null> {
  if (!inAdmin()) return null
  if (!usesSupabase) return recall(LOCAL_KEY)
  const { data, error } = await (await supabase()).auth.getSession()
  // The connection failed, not the session. The old token leads to an error that can be tried again.
  if (error?.name === UNREACHABLE) return lastToken()
  return data.session?.access_token ?? null
}

/** What the auth library calls a request that got no answer, or a server error for one. */
const UNREACHABLE = 'AuthRetryableFetchError'

function lastToken(): string | null {
  try {
    return JSON.parse(recall(AUTH_KEY) ?? '').access_token ?? null
  } catch {
    return null
  }
}

// ------------------------------------------------------------ session end

const listeners = new Set<() => void>()
const announceEnd = () => listeners.forEach((listener) => listener())

window.addEventListener('storage', (event) => {
  if (event.key === LOCAL_KEY && !event.newValue) announceEnd()
})

/** Runs when the session ends for any reason: sign-out here or in another tab, expiry, or a 401 from the API. */
export function onSessionEnd(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function clearLocalSession() {
  forget(LOCAL_KEY)
  announceEnd()
}

/** The person a Supabase token was issued to. */
function ownerOf(token: string): unknown {
  try {
    return JSON.parse(atob(token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/'))).sub
  } catch {
    return null
  }
}

/** After the API refuses a token: a fresh one for the same person, or null when there is none to be had. Throws if nobody answers. */
export async function renewToken(refused: string): Promise<string | null> {
  if (!usesSupabase) return null
  let current = await getToken()
  if (current === refused) {
    const { data, error } = await (await supabase()).auth.refreshSession()
    if (error?.name === UNREACHABLE) throw readable(error)
    current = data.session?.access_token ?? null
  }
  return current && ownerOf(current) === ownerOf(refused) ? current : null
}

/** Ends the session the refused token belongs to. A late refusal of an old token must not end a newer session. */
export async function endSession(refused: string): Promise<void> {
  if ((await getToken()) !== refused) return
  if (usesSupabase) await (await supabase()).auth.signOut({ scope: 'local' })
  else clearLocalSession()
}

// --------------------------------------------------------------- sign-in

const TOO_MANY = 'Too many attempts. Wait a few minutes, then try again.'
const MESSAGES: Record<string, string> = {
  invalid_credentials: 'That email and password do not match.',
  email_not_confirmed: 'This email address has not been confirmed yet. Check your inbox for the confirmation link.',
  user_banned: 'This account has been suspended. Ask an administrator for help.',
  over_request_rate_limit: TOO_MANY,
  over_email_send_rate_limit: TOO_MANY,
  same_password: 'That is already your password. Choose a different one.',
  weak_password: 'That password is too easy to guess. Try a longer one.',
}

/** Supabase errors in words fit to show. */
function readable(error: { code?: string; name: string; message: string }) {
  if (error.name === UNREACHABLE) return new Error('We could not reach the sign-in service. Check your connection and try again.')
  return new Error(MESSAGES[error.code ?? ''] ?? error.message)
}

/** Throws an Error with a message fit to show when the details are wrong. */
export async function signIn(email: string, password: string): Promise<void> {
  if (usesSupabase) {
    const { error } = await (await supabase()).auth.signInWithPassword({ email, password })
    if (error) throw readable(error)
    return
  }
  const { api } = await import('./api')
  const { token } = await api.post<{ token: string }>('/auth/login', { email, password })
  remember(LOCAL_KEY, token)
}

export async function signOut(): Promise<void> {
  if (!usesSupabase) return clearLocalSession()
  // 'local' leaves the person signed in on their other devices.
  const { error } = await (await supabase()).auth.signOut({ scope: 'local' })
  if (error) throw readable(error)
}

// -------------------------------------------------------- password reset

/** Never reveals whether the address has an account. */
export async function requestReset(email: string): Promise<void> {
  if (usesSupabase) {
    const { error } = await (await supabase()).auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/admin/reset` })
    if (error) throw readable(error)
    return
  }
  const { api } = await import('./api')
  await api.post('/auth/forgot', { email })
}

const resetToken = () => new URLSearchParams(location.search).get('token')

/** Whether the page was opened from a reset link that still works. A local link is only checked when it is used. */
export async function canReset(): Promise<boolean> {
  if (!usesSupabase) return Boolean(resetToken())
  if (arrivalHash.has('error')) return false
  return Boolean(await getToken())
}

/** Saves the new password and signs out, so the next step is always signing in with it. */
export async function finishReset(password: string): Promise<void> {
  if (usesSupabase) {
    const { auth } = await supabase()
    const { error } = await auth.updateUser({ password })
    if (error) throw readable(error)
    // Every device: whoever knew the old password should not stay signed in.
    await auth.signOut()
    return
  }
  const { api } = await import('./api')
  await api.post('/auth/reset', { token: resetToken(), password })
  clearLocalSession()
}
