import { ChevronDown, LogOut, UserRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useStaff } from '../session'
import { ROLE_NAMES } from './navigation'

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .filter((_, i, all) => i === 0 || i === all.length - 1)
    .join('')
    .toUpperCase()

export function UserMenu({ onSignOut }: { onSignOut: () => void }) {
  const staff = useStaff()
  const name = staff.full_name || staff.email
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const { key } = useLocation()

  useEffect(() => setOpen(false), [key])
  useEffect(() => {
    if (!open) return
    const outside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      trigger.current?.focus()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  const item = 'flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-sm font-medium hover:bg-line/60'
  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex min-h-11 items-center gap-2 rounded-md px-1.5 transition-colors hover:bg-line/60"
      >
        <span className="sr-only">Your account, {name}</span>
        <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-neutral-fill text-xs font-semibold text-neutral">{initials(name)}</span>
        <ChevronDown size={15} aria-hidden="true" className={`text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute top-full right-0 z-50 mt-2 w-64 rounded-lg bg-surface p-2 shadow-soft ring-1 ring-line">
          <div className="px-3 pt-2 pb-3">
            <p className="truncate font-semibold">{name}</p>
            <p className="truncate text-sm text-muted">{staff.email}</p>
            <p className="mt-1 text-sm text-muted">{ROLE_NAMES[staff.role]}</p>
          </div>
          <Link to="/admin/profile" className={item}>
            <UserRound size={17} strokeWidth={1.6} aria-hidden="true" />
            Profile
          </Link>
          <button onClick={onSignOut} className={item}>
            <LogOut size={17} strokeWidth={1.6} aria-hidden="true" />
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}
