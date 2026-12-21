import { usesSupabase } from '../src/config/env.js'
import { createServiceClient } from '../src/config/supabase.js'
import { seed } from '../src/store/seed.js'
import { createSupabaseStore } from '../src/store/supabase.js'

if (!usesSupabase) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first. The local database seeds itself.')
const added = await seed(createSupabaseStore(createServiceClient()))
console.log(added ? `Added ${added} sample items.` : 'The database already has content, so nothing was added.')
