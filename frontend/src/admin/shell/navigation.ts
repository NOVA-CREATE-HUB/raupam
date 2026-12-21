import { Bell, FileText, Images, LayoutDashboard, Mail, Settings, Tags, UserRound, Users, UsersRound, type LucideIcon } from 'lucide-react'
import type { Role } from '../../lib/types'

const RANK: Record<Role, number> = { editor: 0, admin: 1, super_admin: 2 }
export const ROLE_NAMES: Record<Role, string> = { editor: 'Editor', admin: 'Administrator', super_admin: 'Super administrator' }

/** Whether a role is at least as senior as the one needed. */
export const allows = (role: Role, needed: Role) => RANK[role] >= RANK[needed]

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  role: Role
  /** Which figure to show beside it. */
  count?: 'messages' | 'review'
}

export const NAVIGATION: { heading?: string; items: NavItem[] }[] = [
  { items: [{ to: '/admin', label: 'Dashboard', icon: LayoutDashboard, role: 'editor' }] },
  {
    heading: 'Publish',
    items: [
      { to: '/admin/content', label: 'Content', icon: FileText, role: 'editor', count: 'review' },
      { to: '/admin/media', label: 'Media', icon: Images, role: 'editor' },
      { to: '/admin/terms', label: 'Categories and tags', icon: Tags, role: 'admin' },
    ],
  },
  {
    heading: 'People',
    items: [
      { to: '/admin/messages', label: 'Messages', icon: Mail, role: 'admin', count: 'messages' },
      { to: '/admin/subscribers', label: 'Subscribers', icon: Users, role: 'admin' },
      { to: '/admin/notifications', label: 'Notifications', icon: Bell, role: 'admin' },
    ],
  },
  {
    heading: 'Manage',
    items: [
      { to: '/admin/settings', label: 'Settings', icon: Settings, role: 'super_admin' },
      { to: '/admin/team', label: 'Team', icon: UsersRound, role: 'super_admin' },
      { to: '/admin/profile', label: 'Profile', icon: UserRound, role: 'editor' },
    ],
  },
]

/** The dashboard is every address's parent, so it only counts as current on its own page. */
export const isCurrent = (to: string, pathname: string) =>
  to === '/admin' ? /^\/admin\/?$/.test(pathname) : pathname === to || pathname.startsWith(`${to}/`)

export function titleOf(pathname: string): string {
  if (/^\/admin\/content\/new\/?$/.test(pathname)) return 'New content'
  if (/^\/admin\/content\/./.test(pathname)) return 'Edit content'
  const item = NAVIGATION.flatMap((group) => group.items).find(({ to }) => isCurrent(to, pathname))
  return item?.label ?? 'Page not found'
}
