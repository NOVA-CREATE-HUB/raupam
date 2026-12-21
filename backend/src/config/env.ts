import 'dotenv/config'
import { z } from 'zod'

const optional = z.string().trim().default('')

const schema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().int().default(4000),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  SUPABASE_URL: optional,
  SUPABASE_SERVICE_ROLE_KEY: optional,
  RESEND_API_KEY: optional,
  RESEND_FROM_EMAIL: optional,
  ADMIN_NOTIFY_EMAIL: optional,
  ARKESEL_API_KEY: optional,
  ARKESEL_SENDER_ID: z.string().trim().max(11).default('RAU-PAM'),
  LOCAL_ADMIN_EMAIL: z.string().trim().toLowerCase().default('admin@raupam.local'),
  LOCAL_ADMIN_PASSWORD: optional,
  LOCAL_DATA_DIR: z.string().default('.data'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  RATE_LIMIT: z.enum(['on', 'off']).default('on'),
})

export const env = schema.parse(process.env)
export const isProduction = env.NODE_ENV === 'production'
export const usesSupabase = Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY)
export const clientOrigins = env.CLIENT_URL.split(',').map((url) => url.trim().replace(/\/$/, ''))

if (isProduction && !usesSupabase) {
  throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in production.')
}
if (isProduction && !process.env.TRUST_PROXY?.trim()) {
  throw new Error(
    'TRUST_PROXY is required in production: how many proxies stand in front of this server. Use 0 only when visitors reach it directly. See docs/DEPLOYMENT.md.',
  )
}
// Emails, the sitemap and the canonical address of each page are all built from it.
if (isProduction && !process.env.CLIENT_URL?.trim()) {
  throw new Error('CLIENT_URL is required in production: the full address of the site, such as https://example.org.')
}
if (isProduction && env.RATE_LIMIT === 'off') {
  throw new Error('RATE_LIMIT=off is only for automated tests.')
}
