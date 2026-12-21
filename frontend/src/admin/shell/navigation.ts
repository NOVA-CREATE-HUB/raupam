import { Images, LayoutDashboard, Mail, Send, Settings, Tags, UserRound, Users, UsersRound, type LucideIcon } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { KIND_NAMES, KINDS, type Kind } from '../../../../backend/src/shared/kinds'
import type { Role } from '../../lib/types'
import { ALL_CONTENT_ICON, SETUP } from '../content/kinds'

const RANK: Record<Role, number> = { editor: 0, admin: 1, super_admin: 2 }
export const ROLE_NAMES: Record<Role, string> = { editor: 'Editor', admin: 'Administrator', super_admin: 'Super administrator' }

/** Whether a role is at least as senior as the one needed. */
export const allows = (role: Role, needed: Role) => RANK[role] >= RANK[needed]

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  role: Role
  /** Which figure to show beside it. */
  count?: 'messages' | 'review'
  /** A list of one kind of content: current on that list and in the editor for that kind. */
  kind?: Kind
}

export interface NavGroup {
  heading?: string
  /** Folds away, to keep the menu short. Open whenever one of its items is current. */
  folds?: { icon: LucideIcon }
  items: NavItem[]
}

const kind = (type: Kind, label: string = KINDS[type].many): NavItem => ({
  to: `/admin/content?type=${type}`,
  label,
  icon: SETUP[type].icon,
  role: 'editor',
  kind: type,
})

export const NAVIGATION: NavGroup[] = [
  { items: [{ to: '/admin', label: 'Dashboard', icon: LayoutDashboard, role: 'editor' }] },
  {
    heading: 'Publish',
    items: [
      { to: '/admin/content', label: 'All content', icon: ALL_CONTENT_ICON, role: 'editor', count: 'review' },
      kind('page'),
      kind('initiative'),
      kind('story'),
      kind('gallery'),
      kind('canon'),
      { to: '/admin/media', label: 'Media', icon: Images, role: 'editor' },
    ],
  },
  {
    heading: 'Our work',
    folds: { icon: SETUP.pillar.icon },
    items: [kind('pillar'), kind('engine'), kind('economic_layer'), kind('decade'), kind('module'), kind('ritual', 'Rituals')],
  },
  {
    heading: 'People',
    items: [
      kind('chapter'),
      { to: '/admin/messages', label: 'Messages', icon: Mail, role: 'admin', count: 'messages' },
      { to: '/admin/subscribers', label: 'Subscribers', icon: Users, role: 'admin' },
      { to: '/admin/notifications', label: 'Notifications', icon: Send, role: 'admin' },
    ],
  },
  {
    heading: 'Manage',
    items: [
      { to: '/admin/terms', label: 'Categories and tags', icon: Tags, role: 'admin' },
      { to: '/admin/settings', label: 'Settings', icon: Settings, role: 'admin' },
      { to: '/admin/team', label: 'Team', icon: UsersRound, role: 'super_admin' },
      { to: '/admin/profile', label: 'Profile', icon: UserRound, role: 'editor' },
    ],
  },
]

/* The kind of the item open in the editor, so the menu can show which list it belongs to. */
let editing: Kind | undefined
const watchers = new Set<() => void>()
export function setEditingKind(type: Kind | undefined) {
  if (editing === type) return
  editing = type
  watchers.forEach((tell) => tell())
}
export const useEditingKind = () =>
  useSyncExternalStore(
    (tell) => {
      watchers.add(tell)
      return () => void watchers.delete(tell)
    },
    () => editing,
  )

const EDITOR = /^\/admin\/content\/[^/]+\/?$/

/** The kind a content address is about: the list's filter, or the item in the editor. */
export function kindOf(pathname: string, search: string, editingKind?: Kind): Kind | undefined {
  const inEditor = EDITOR.test(pathname)
  if (inEditor && editingKind) return editingKind
  if (!inEditor && !/^\/admin\/content\/?$/.test(pathname)) return undefined
  const type = new URLSearchParams(search).get('type')
  return KIND_NAMES.find((name) => name === type)
}

/** The dashboard is every address's parent, so it only counts as current on its own page. */
export function isCurrent(item: Pick<NavItem, 'to' | 'kind'>, pathname: string, search = '', editingKind?: Kind) {
  const { to } = item
  if (to === '/admin') return /^\/admin\/?$/.test(pathname)
  if (to === '/admin/content' || item.kind) {
    if (!EDITOR.test(pathname) && !/^\/admin\/content\/?$/.test(pathname)) return false
    return kindOf(pathname, search, editingKind) === item.kind
  }
  // These screens have none below them: a longer address is a wrong one.
  return pathname.replace(/\/+$/, '') === to
}

export function titleOf(pathname: string, search = ''): string {
  const type = kindOf(pathname, search)
  if (/^\/admin\/content\/new\/?$/.test(pathname)) return type ? `New ${KINDS[type].one.toLowerCase()}` : 'New content'
  if (EDITOR.test(pathname)) return 'Edit content'
  if (/^\/admin\/content\/?$/.test(pathname)) return type ? KINDS[type].many : 'Content'
  const item = NAVIGATION.flatMap((group) => group.items).find((entry) => isCurrent(entry, pathname, search))
  return item?.label ?? 'Page not found'
}
