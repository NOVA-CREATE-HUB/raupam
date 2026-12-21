import type { Profile, Store } from '../store/types.js'

export interface ActivityEntry {
  /** Past tense: 'created', 'updated', 'submitted', 'published', 'scheduled', 'archived', 'deleted', … */
  action: string
  entity_type: string
  entity_id?: string | null
  /** What a person would call it, such as the title. Never put private message text here. */
  summary: string
}

/** Records who did what. A failure here must not undo the change it describes. */
export async function recordActivity(store: Store, actor: Profile | null, entry: ActivityEntry): Promise<void> {
  try {
    await store.insert('activity_logs', {
      ...entry,
      actor_id: actor?.user_id ?? null,
      actor_name: actor?.full_name || actor?.email || 'System',
    })
  } catch (error) {
    console.error('Could not record activity:', error)
  }
}
