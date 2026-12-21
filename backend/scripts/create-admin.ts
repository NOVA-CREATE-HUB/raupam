import { usesSupabase } from '../src/config/env.js'
import { createServiceClient } from '../src/config/supabase.js'
import { createSupabaseAuth } from '../src/services/auth.js'
import { createSupabaseStore } from '../src/store/supabase.js'

const [email, password, full_name = 'Administrator'] = process.argv.slice(2)
if (!email || !password || password.length < 10) {
  throw new Error('Usage: npm run create-admin -w backend -- <email> <password, 10+ characters> ["Full name"]')
}
if (!usesSupabase) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.')

const client = createServiceClient()
const user = await createSupabaseAuth(client).createUser(email.toLowerCase(), password)
await createSupabaseStore(client).insert('admin_profiles', { user_id: user.id, email: user.email, full_name, role: 'admin' })
console.log(`${email} can now sign in at /admin.`)
