/**
 * Brings an existing database to the state a fresh seed has after the mandate rework.
 *
 *   npm run mandate -- --dry-run     says what it would do, changes nothing
 *   npm run mandate                  does it
 *   npm run mandate -- --fields      also resets, in edited settings rows, the fields still on the old default
 *
 * With SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY set (backend/.env) it works on that project;
 * otherwise on the local database in LOCAL_DATA_DIR. Apply the mandate_content migration first.
 *
 * What it does, each step only where still needed, so it can be run any number of times:
 * 1. Archives the older sample items (Two Chairs, Strip by Strip, The Other Side of the Map, Open
 *    Table, One Song Each, Walk to the Wall, and the page "Host a Two Chairs session"), and clears
 *    Walk to the Wall's publishing date. Nothing is deleted.
 * 2. Marks the emblem notes as publications of the type "Note".
 * 3. Puts the seven gallery items in the Library's mural collection, and changes the mural's picture
 *    description to name the Real African Union, where it still has the old wording.
 * 4. Adds the pillars, engines, economic layers, sector priorities, modules, rituals, sample
 *    programmes and publications, canon entries, and the Constitution and privacy pages, by address.
 *    An address already in use is left alone, so nothing anybody edited is overwritten.
 * 5. Removes each settings row (hero, story, sections, join, brand, notice, seo, navigation, pictures)
 *    that still equals its old default, so the new default applies. Edited rows are kept and listed.
 */
import { resolve } from 'node:path'
import { env, usesSupabase } from '../src/config/env.js'
import { createServiceClient } from '../src/config/supabase.js'
import { createLocalStore, openLocalDatabase } from '../src/store/local.js'
import { createSupabaseStore } from '../src/store/supabase.js'
import type { Store } from '../src/store/types.js'
import { upgradeToMandate } from '../src/store/upgrade.js'

const args = new Set(process.argv.slice(2))
const unknown = [...args].filter((arg) => !['--dry-run', '--fields'].includes(arg))
if (unknown.length) throw new Error(`Unknown option: ${unknown.join(' ')}. Use --dry-run and/or --fields.`)
const dryRun = args.has('--dry-run')
const fields = args.has('--fields')

let store: Store
let close = async () => {}
if (usesSupabase) {
  console.log(`Target: the Supabase project at ${new URL(env.SUPABASE_URL).host}`)
  store = createSupabaseStore(createServiceClient())
} else {
  const dir = resolve(env.LOCAL_DATA_DIR)
  console.log(`Target: the local database in ${dir}`)
  const db = await openLocalDatabase(dir)
  store = createLocalStore(db)
  close = () => db.close()
}

// The migration adds the columns this needs. Without it, nothing is changed.
try {
  await store.list('content_items', { details: { kind: 'note' }, limit: 1 })
} catch (error) {
  throw new Error(`Apply the mandate_content migration first (supabase db push). The database said: ${(error as Error).message}`)
}

const report = await upgradeToMandate(store, { dryRun, fields })
await close()

const would = dryRun ? 'Would ' : ''
const list = ([future, past]: [string, string], items: string[]) =>
  console.log(`\n${dryRun ? `Would ${future}` : past} (${items.length})${items.length ? `:\n  ${items.join('\n  ')}` : ''}`)

console.log(dryRun ? '\nDry run: nothing was changed.' : '\nDone.')
list(['archive', 'Archived'], report.archived)
list(['clear the publishing date of', 'Cleared the publishing date of'], report.unscheduled)
list(['mark as notes', 'Marked as notes'], report.notes)
list(['put in the mural collection', 'Put in the mural collection'], report.mural)
list(['name the Real African Union in', 'Named the Real African Union in'], report.renamed)
list(['add', 'Added'], report.added)
list(['reset to the new default the settings', 'Reset to the new default the settings'], report.settingsReset)
console.log(`\nEdited settings, kept (${report.settingsKept.length})${report.settingsKept.length ? ':' : ''}`)
for (const { key, changed, reset } of report.settingsKept) {
  console.log(`  ${key}: edited ${changed.join(', ') || '(nothing)'}${reset.length ? `; ${would.toLowerCase()}reset ${reset.join(', ')}` : ''}`)
}
if (report.settingsKept.length && !fields) {
  console.log('  Run with --fields to reset, in these rows, the fields that still hold the old default.')
}
