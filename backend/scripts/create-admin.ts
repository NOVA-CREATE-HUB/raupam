import { usesSupabase } from '../src/config/env.js'
import { createServiceClient } from '../src/config/supabase.js'
import { createSupabaseAuth } from '../src/services/auth.js'
import { createSupabaseStore } from '../src/store/supabase.js'

const [email, password, full_name = 'Administrator'] = process.argv.slice(2)
if (!email || !password || password.length < 10 || password.length > 72) {
  throw new Error('Usage: npm run create-admin -w backend -- <email> <password, 10 to 72 characters> ["Full name"]')
}
if (!usesSupabase) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.')

const client = createServiceClient()
const auth = createSupabaseAuth(client)
const user = await auth.createUser(email.trim().toLowerCase(), password).catch((error: Error) => {
  throw new Error(`Could not create the account: ${error.message}`)
})
try {
  await createSupabaseStore(client).insert('profiles', { user_id: user.id, email: user.email, full_name, role: 'super_admin' })
} catch (error) {
  // Without this, running the script again would say that the address is taken.
  await auth.deleteUser(user.id)
  throw error
}
console.log(`${user.email} is a super admin and can now sign in at /admin.`)
