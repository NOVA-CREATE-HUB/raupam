import type { Role } from '../../lib/types'

/** What each role may do, as the API enforces it. See the table in docs/API.md. */
export const ROLES: { role: Role; summary: string }[] = [
  { role: 'editor', summary: 'Writes drafts, uploads media and sends work for review. Cannot publish, and cannot change what is already public.' },
  { role: 'admin', summary: 'Everything an editor can do, plus publishing and deleting content, managing media, reading messages, writing to subscribers, and changing the site settings: wording, colours, pictures and features.' },
  { role: 'super_admin', summary: 'Everything an administrator can do, plus choosing who is on the team and what they may do.' },
]
