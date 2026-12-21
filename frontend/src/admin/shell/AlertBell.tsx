import { Bell } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { TYPE_NAMES } from '../../lib/content'
import type { ContentItem, Page, Submission } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { onRefreshCounts, useStaff } from '../session'
import { allows } from './navigation'
import { plural, timeAgo } from './time'

const SHOWN = 4

interface Row {
  id: string
  to: string
  title: string
  detail: string
  when: string
}

interface Group {
  title: string
  count: number
  all: string
  rows: Row[]
}

const contentRows = (items: ContentItem[] = []): Row[] =>
  items.map((item) => ({
    id: item.id,
    to: `/admin/content/${item.id}`,
    title: item.title || 'Untitled',
    detail: [TYPE_NAMES[item.type].one, item.author_name].filter(Boolean).join(' by '),
    when: timeAgo(item.updated_at),
  }))

const messageRows = (items: Submission[] = []): Row[] =>
  items.map((message) => ({
    id: message.id,
    to: `/admin/messages?status=new&id=${message.id}`,
    title: message.full_name,
    detail: message.message,
    when: timeAgo(message.created_at),
  }))

/**
 * What waits on this person, as the dashboard used to list it: work to approve and unread messages for
 * administrators; their own drafts and work in review for editors.
 */
function useWaiting() {
  const staff = useStaff()
  const admin = allows(staff.role, 'admin')
  const mine = admin ? '' : `&author=${staff.user_id}`
  const messages = useApi<Page<Submission>>(admin ? `/submissions?status=new&limit=${SHOWN}` : null)
  const review = useApi<Page<ContentItem>>(`/admin/content?status=pending&limit=${SHOWN}${mine}`)
  const drafts = useApi<Page<ContentItem>>(admin ? null : `/admin/content?status=draft&limit=${SHOWN}${mine}`)
  const sources = [messages, review, drafts]
  const { reload: reloadMessages } = messages
  const { reload: reloadReview } = review
  const { reload: reloadDrafts } = drafts
  const reload = useCallback(() => {
    reloadMessages()
    reloadReview()
    reloadDrafts()
  }, [reloadMessages, reloadReview, reloadDrafts])

  // Fresh after every change of screen, after the counts change, and when the window comes back.
  const { pathname } = useLocation()
  const first = useRef(true)
  useEffect(() => {
    if (!first.current) reload()
    first.current = false
  }, [pathname, reload])
  useEffect(() => {
    const stop = onRefreshCounts(reload)
    window.addEventListener('focus', reload)
    return () => {
      stop()
      window.removeEventListener('focus', reload)
    }
  }, [reload])

  const approve = review.data?.count ?? 0
  const unread = messages.data?.count ?? 0
  const unfinished = drafts.data?.count ?? 0
  const groups: Group[] = admin
    ? [
        { title: 'To approve', count: approve, all: '/admin/content?status=pending', rows: contentRows(review.data?.items) },
        { title: unread === 1 ? 'Unread message' : 'Unread messages', count: unread, all: '/admin/messages?status=new', rows: messageRows(messages.data?.items) },
      ]
    : [
        { title: unfinished === 1 ? 'Your draft to finish' : 'Your drafts to finish', count: unfinished, all: `/admin/content?status=draft${mine}`, rows: contentRows(drafts.data?.items) },
        { title: 'Yours in review', count: approve, all: `/admin/content?status=pending${mine}`, rows: contentRows(review.data?.items) },
      ]

  const parts = admin
    ? [approve && `${approve} to approve`, unread && plural(unread, 'unread message')]
    : [unfinished && `${plural(unfinished, 'draft')} to finish`, approve && `${approve} in review`]
  const said = parts.filter(Boolean).join(' and ')
  return {
    admin,
    groups: groups.filter(({ count }) => count > 0),
    /** What the badge counts: only what this person has to act on. */
    count: admin ? approve + unread : unfinished,
    name: `${admin ? 'Approvals and messages' : 'Your work'}, ${said || 'nothing waiting'}`,
    loading: sources.some(({ loading }) => loading),
    error: sources.find(({ error }) => error)?.error,
    reload,
  }
}

function GroupList({ group }: { group: Group }) {
  return (
    <div className="border-t px-2 pt-3 pb-2 first:border-t-0">
      <div className="flex items-baseline justify-between gap-4 px-2 pb-1.5">
        <h3 className="font-sans text-sm font-semibold tracking-normal">
          {group.title}
          <span className="ml-2 font-normal text-muted tabular-nums">{group.count}</span>
        </h3>
        {group.count > group.rows.length && (
          <Link to={group.all} className="inline-flex min-h-11 items-center text-sm font-medium underline decoration-accent underline-offset-4 -my-3">
            See all
          </Link>
        )}
      </div>
      <ul>
        {group.rows.map((row) => (
          <li key={row.id}>
            <Link to={row.to} className="group flex min-h-11 flex-col justify-center rounded-md px-2 py-2 transition-colors hover:bg-line/60">
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate text-sm font-medium decoration-accent underline-offset-4 group-hover:underline">{row.title}</span>
                <span className="shrink-0 text-xs text-muted">{row.when}</span>
              </span>
              <span className="block truncate text-sm text-muted">{row.detail}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Body({ waiting }: { waiting: ReturnType<typeof useWaiting> }) {
  const { admin, groups, loading, error, reload } = waiting
  let content: ReactNode
  if (error) {
    content = (
      <div role="alert" className="px-4 py-6 text-sm">
        <p>This did not load: {error.message}</p>
        <button onClick={reload} className="mt-2 min-h-11 font-medium underline decoration-accent underline-offset-4">
          Try again
        </button>
      </div>
    )
  } else if (loading) {
    content = (
      <div aria-busy="true" aria-label="Loading" className="flex animate-pulse flex-col gap-2 p-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-11 rounded-md bg-line" />
        ))}
      </div>
    )
  } else if (groups.length === 0) {
    content = (
      <div className="px-4 pt-2 pb-6">
        <p className="font-display text-2xl leading-tight">Nothing is waiting for you.</p>
        <p className="mt-1.5 text-sm text-muted">
          {admin ? 'Every message has been read and nothing needs approval.' : 'You have no unfinished drafts and nothing in review.'}
        </p>
      </div>
    )
  } else {
    content = groups.map((group) => <GroupList key={group.title} group={group} />)
  }
  return content
}

/** A bell in the header for what waits on this person. A disclosure, so focus stays where people expect it. */
export function AlertBell() {
  const waiting = useWaiting()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const id = useId()
  const { key } = useLocation()
  const { count, reload } = waiting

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

  return (
    <div ref={root} className="sm:relative">
      <button
        ref={trigger}
        onClick={() => {
          if (!open) reload()
          setOpen(!open)
        }}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        className={`relative grid size-11 place-items-center rounded-md transition-colors hover:bg-line/60 hover:text-ink ${open ? 'bg-line/60 text-ink' : 'text-muted'}`}
      >
        <span className="sr-only">{waiting.name}</span>
        <Bell size={19} strokeWidth={1.6} aria-hidden="true" />
        {count > 0 && (
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-1 min-w-[1.125rem] rounded-full bg-button px-1 text-center text-[0.6875rem] leading-[1.125rem] font-semibold text-on-button tabular-nums ring-2 ring-bg"
          >
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>
      {open && (
        <section
          id={id}
          aria-label="Waiting for you"
          className="fixed inset-x-3 top-[4.25rem] z-50 flex max-h-[calc(100dvh-5.5rem)] flex-col rounded-lg bg-surface shadow-soft ring-1 ring-line sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-[25rem]"
        >
          <div className="flex items-baseline justify-between gap-4 border-b px-4 pt-4 pb-3">
            <p className="font-display text-2xl leading-none">Waiting for you</p>
            {count > 0 && <p className="text-sm text-muted">{plural(count, 'item')}</p>}
          </div>
          <div className="overflow-y-auto overscroll-contain">
            <Body waiting={waiting} />
          </div>
        </section>
      )}
    </div>
  )
}
