// Joins the migrations into schema.sql, for anyone who prefers to paste one file into the SQL editor.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const dir = new URL('./migrations/', import.meta.url)
const files = readdirSync(dir).filter((name) => name.endsWith('.sql')).sort()
const note = '-- Generated from supabase/migrations by "npm run db:schema". Edit the migrations, not this file.\n\n'
writeFileSync(new URL('./schema.sql', import.meta.url), note + files.map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n'))
