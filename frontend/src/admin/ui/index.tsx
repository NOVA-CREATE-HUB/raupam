import { Archive, Check, ChevronDown, ChevronLeft, ChevronRight, CircleDashed, Clock, PenLine, Search, TriangleAlert, type LucideIcon } from 'lucide-react'
import { Dropdown } from '../../components/ui/Dropdown'
import { useEffect, useState, type ReactNode } from 'react'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import type { ApiError } from '../../lib/api'

/** Top of every CMS screen: what it is, one line of help, and its main action. */
export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div>
        <h1 className="text-4xl md:text-5xl">{title}</h1>
        {description && <p className="mt-2 max-w-[60ch] text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </header>
  )
}

/** A white working surface. Use one per area of work; do not nest them. */
export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-lg bg-surface p-5 shadow-soft md:p-7 ${className}`}>{children}</section>
}

type Tone = 'good' | 'hold' | 'neutral' | 'bad'
const TONES: Record<Tone, string> = {
  good: 'bg-good-fill text-good',
  hold: 'bg-hold-fill text-hold',
  neutral: 'bg-neutral-fill text-neutral',
  bad: 'bg-ink text-bg',
}
/** The icon says the same as the colour, for people who cannot tell the colours apart. */
const STATUS: Record<string, [Tone, string, LucideIcon?]> = {
  published: ['good', 'Published', Check],
  scheduled: ['hold', 'Scheduled', Clock],
  pending: ['hold', 'In review', CircleDashed],
  draft: ['neutral', 'Draft', PenLine],
  archived: ['neutral', 'Archived', Archive],
  new: ['hold', 'Unread'],
  reviewed: ['neutral', 'Read'],
  contacted: ['good', 'Contacted', Check],
  subscribed: ['good', 'Subscribed', Check],
  unsubscribed: ['neutral', 'Unsubscribed'],
  sent: ['good', 'Sent', Check],
  simulated: ['hold', 'Simulated', CircleDashed],
  failed: ['bad', 'Failed', TriangleAlert],
}

export function StatusBadge({ status }: { status: string }) {
  const [tone, label, Icon] = STATUS[status] ?? ['neutral', status]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${TONES[tone]}`}>
      {Icon && <Icon size={12} strokeWidth={2.25} aria-hidden="true" />}
      {label}
    </span>
  )
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <h2 className="text-3xl">{title}</h2>
      {children && <p className="max-w-[46ch] text-sm text-muted">{children}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, retry }: { error: ApiError; retry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <TriangleAlert size={28} strokeWidth={1.5} aria-hidden="true" className="text-accent" />
      <h2 className="text-3xl">This did not load</h2>
      <p className="max-w-[46ch] text-sm text-muted">{error.message}</p>
      <Button variant="outline" onClick={retry} className="mt-3">
        Try again
      </Button>
    </div>
  )
}

export function Skeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex animate-pulse flex-col gap-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-14 rounded-md bg-line" />
      ))}
    </div>
  )
}

/** Waits until typing pauses before calling onChange. */
export function SearchInput({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])
  useEffect(() => {
    if (text === value) return
    const timer = setTimeout(() => onChange(text), 300)
    return () => clearTimeout(timer)
  }, [text, value, onChange])
  return (
    <label className="relative block min-w-56 flex-1">
      <span className="sr-only">{label}</span>
      <Search size={17} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
      <input
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={label}
        className="min-h-11 w-full rounded-md bg-surface pr-4 pl-10 text-base shadow-soft placeholder:text-muted md:text-sm"
      />
    </label>
  )
}

export function FilterSelect({ value, onChange, label, children, className = '' }: { value: string; onChange: (value: string) => void; label: string; children: ReactNode; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <Dropdown aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className="min-h-11 w-full rounded-md bg-surface pr-9 pl-3 text-base shadow-soft md:text-sm">
        {children}
      </Dropdown>
      <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" />
    </div>
  )
}

export function Pagination({ offset, limit, count, onChange }: { offset: number; limit: number; count: number; onChange: (offset: number) => void }) {
  if (count <= limit) return null
  const button = 'grid size-11 place-items-center rounded-md hover:bg-line disabled:opacity-40'
  return (
    <nav aria-label="Pages" className="mt-5 flex items-center justify-end gap-2 text-sm text-muted">
      <span className="mr-2">
        {offset + 1} to {Math.min(offset + limit, count)} of {count}
      </span>
      <button className={button} disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - limit))} aria-label="Previous page">
        <ChevronLeft size={18} />
      </button>
      <button className={button} disabled={offset + limit >= count} onClick={() => onChange(offset + limit)} aria-label="Next page">
        <ChevronRight size={18} />
      </button>
    </nav>
  )
}

interface ConfirmProps {
  open: boolean
  title: string
  /** Say exactly what will happen and whether it can be undone. */
  children: ReactNode
  /** The action itself, such as "Delete two items". */
  confirmLabel: string
  onConfirm: () => Promise<void> | void
  onClose: () => void
}

export function ConfirmDialog({ open, title, children, confirmLabel, onConfirm, onClose }: ConfirmProps) {
  const [busy, setBusy] = useState(false)
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <div className="text-sm">{children}</div>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          busy={busy}
          onClick={async () => {
            setBusy(true)
            try {
              await onConfirm()
            } finally {
              setBusy(false)
            }
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  )
}
