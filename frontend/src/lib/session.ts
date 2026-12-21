import type { SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const LOCAL_KEY = 'raupam-session'

export const usesSupabase = Boolean(url && key)

let client: Promise<SupabaseClient> | undefined
/** Loaded only when needed, so visitors to the public site never download the auth library. */
const supabase = () =>
  (client ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(url!, key!)))

const inAdmin = () => /^\/(admin|preview)/.test(location.pathname)

export async function getToken(): Promise<string | null> {
  if (!inAdmin()) return null
  if (!usesSupabase) return sessionStorage.getItem(LOCAL_KEY)
  const { data } = await (await supabase()).auth.getSession()
  return data.session?.access_token ?? null
}

/** Throws an Error with a message fit to show when the details are wrong. */
export async function signIn(email: string, password: string): Promise<void> {
  if (usesSupabase) {
    const { error } = await (await supabase()).auth.signInWithPassword({ email, password })
    if (error) throw new Error(error.code === 'invalid_credentials' ? 'That email and password do not match.' : error.message)
    return
  }
  const { api } = await import('./api')
  const { token } = await api.post<{ token: string }>('/auth/login', { email, password })
  sessionStorage.setItem(LOCAL_KEY, token)
}

export async function signOut(): Promise<void> {
  if (usesSupabase) await (await supabase()).auth.signOut()
  sessionStorage.removeItem(LOCAL_KEY)
}
