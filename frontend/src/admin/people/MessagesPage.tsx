import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PATHWAYS } from '../../../../backend/src/shared/kinds'
import { Button } from '../../components/ui/Button'
import { api } from '../../lib/api'
import { useToast } from '../../lib/toast'
import type { Page, Submission, SubmissionStatus } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { refreshCounts, useStaff } from '../session'
import { EmptyState, ErrorState, FilterSelect, PageHeader, Pagination, SearchInput, Skeleton, StatusBadge } from '../ui'
import { query, shortDate } from './data'
import { ExportButton } from './ExportButton'
import { MessageDetail } from './MessageDetail'
import type { Draft } from './outgoing'
import { PathwayTag, usePathwayNames } from './pathway'
import { Tabs } from './Tabs'
import { useLinkedMessage } from './useLinkedMessage'

const LIMIT = 30
const TABS: { value: SubmissionStatus | ''; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'new', label: 'Unread' },
  { value: 'reviewed', label: 'Read' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'archived', label: 'Archived' },
]
const NOTHING: Record<SubmissionStatus | '', [string, string]> = {
  '': ['No messages yet', 'When someone writes through the site, their message appears here.'],
  new: ['Nothing unread', 'Every message has been opened.'],
  reviewed: ['Nothing here', 'Messages that were opened but not answered are kept here.'],
  contacted: ['Nobody contacted yet', 'Reply to a message and it moves here.'],
  archived: ['The archive is empty', 'Archive a message to keep it out of the inbox without deleting it.'],
}

/** Half-written replies, kept until the page is closed so that opening another screen does not lose them. Each person has their own. */
const kept = new Map<string, Map<string, Draft>>()
function useDrafts() {
  const { user_id } = useStaff()
  if (!kept.has(user_id)) kept.set(user_id, new Map())
  return useRef(kept.get(user_id)!)
}

export default function MessagesPage() {
  const toast = useToast()
  const names = usePathwayNames()
  const [params, setParams] = useSearchParams()
  const status = TABS.find(({ value }) => value === params.get('status'))?.value ?? ''
  const id = params.get('id')
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')
  const [offset, setOffset] = useState(0)
  const drafts = useDrafts()

  const { data, error, loading, reload, setData } = useApi<Page<Submission>>(`/submissions?${query({ status, category, q, limit: LIMIT, offset })}`)
  const inList = data?.items.find((item) => item.id === id)
  const { message: linked, missing, replace } = useLinkedMessage(id, Boolean(data) && !inList)
  const selected = inList ?? linked

  const setStatus = useCallback(
    async (message: Submission, next: SubmissionStatus) => {
      try {
        const saved = await api.patch<Submission>(`/submissions/${message.id}`, { status: next })
        setData((page) => ({ ...page, items: page.items.map((item) => (item.id === saved.id ? saved : item)) }))
        replace(saved)
        refreshCounts()
        return true
      } catch (problem) {
        toast((problem as Error).message, 'error')
        return false
      }
    },
    [setData, replace, toast],
  )

  // Opening a message is what marks it read, however it was opened.
  const opened = useRef('')
  useEffect(() => {
    if (!selected) opened.current = ''
    else if (opened.current !== selected.id) {
      opened.current = selected.id
      if (selected.status === 'new') void setStatus(selected, 'reviewed')
    }
  }, [selected, setStatus])

  const show = (next: string | null) =>
    setParams((current) => {
      const changed = new URLSearchParams(current)
      if (next) changed.set('id', next)
      else changed.delete('id')
      return changed
    })

  const gone = () => {
    show(null)
    refreshCounts()
    if (data?.items.length === 1 && offset > 0) setOffset(Math.max(0, offset - LIMIT))
    else reload()
  }

  const search = useCallback((value: string) => {
    setQ(value)
    setOffset(0)
  }, [])
  const choose = (value: string) => {
    setCategory(value)
    setOffset(0)
  }

  return (
    <>
      <div className={id ? 'max-lg:hidden' : ''}>
        <PageHeader
          title="Messages"
          description="Requests sent through the join page, each tagged with its pathway. Older messages keep the topic they were sent with."
          actions={<ExportButton path="/submissions/export.csv" name="raupam-messages" />}
        />
        <Tabs
          label="Show messages"
          value={status}
          options={TABS}
          onChange={(next) => {
            setOffset(0)
            setParams(next ? { status: next } : {})
          }}
        />
        <div className="mt-5 flex flex-wrap gap-3">
          <SearchInput value={q} onChange={search} label="Search messages" />
          <FilterSelect value={category} onChange={choose} label="Pathway">
            <option value="">All pathways</option>
            {PATHWAYS.map((key) => (
              <option key={key} value={key}>
                {names[key].short}
              </option>
            ))}
          </FilterSelect>
        </div>
      </div>

      <div className={`grid items-start gap-5 lg:mt-5 lg:grid-cols-[minmax(17rem,22rem)_minmax(0,1fr)] ${id ? '' : 'mt-5'}`}>
        <div className={`min-w-0 ${id ? 'max-lg:hidden' : ''}`}>
          {error ? (
            <ErrorState error={error} retry={reload} />
          ) : loading ? (
            <Skeleton rows={6} />
          ) : data?.items.length ? (
            <>
              <ul className="overflow-hidden rounded-lg bg-surface shadow-soft">
                {data.items.map((item) => (
                  <li key={item.id} className="border-t first:border-t-0">
                    <MessageRow message={item} current={item.id === id} onOpen={() => show(item.id)} />
                  </li>
                ))}
              </ul>
              <Pagination offset={offset} limit={LIMIT} count={data.count} onChange={setOffset} />
            </>
          ) : q || category ? (
            <EmptyState
              title="No match"
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    search('')
                    choose('')
                  }}
                >
                  Clear filters
                </Button>
              }
            >
              No message fits that search.
            </EmptyState>
          ) : (
            <EmptyState title={NOTHING[status][0]}>{NOTHING[status][1]}</EmptyState>
          )}
        </div>

        <div className={`min-w-0 rounded-lg bg-surface p-5 shadow-soft md:p-7 ${id ? '' : 'max-lg:hidden'}`}>
          {selected ? (
            <MessageDetail key={selected.id} message={selected} drafts={drafts} setStatus={setStatus} onClose={() => show(null)} onGone={gone} />
          ) : missing ? (
            <EmptyState
              title="Message not found"
              action={
                <Button variant="outline" onClick={() => show(null)}>
                  See all messages
                </Button>
              }
            >
              It may have been deleted since this link was made.
            </EmptyState>
          ) : id && !error ? (
            <Skeleton rows={4} />
          ) : (
            <EmptyState title="Choose a message">It opens here, with everything you need to reply.</EmptyState>
          )}
        </div>
      </div>
    </>
  )
}

function MessageRow({ message, current, onOpen }: { message: Submission; current: boolean; onOpen: () => void }) {
  const { full_name, status, created_at } = message
  const unread = status === 'new'
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={current || undefined}
      className="block w-full px-5 py-4 text-left -outline-offset-2 transition-colors hover:bg-bg aria-[current]:bg-line/70"
    >
      <span className="flex items-baseline justify-between gap-3">
        <span className={`min-w-0 truncate ${unread ? 'font-bold' : 'font-medium'}`}>
          {unread && <span className="mr-2 inline-block size-2 rounded-full bg-accent align-middle" />}
          {unread && <span className="sr-only">Unread, </span>}
          {full_name}
        </span>
        <time dateTime={created_at} className="shrink-0 text-xs text-muted">
          {shortDate(created_at)}
        </time>
      </span>
      <span className="mt-1 flex items-center justify-between gap-3 text-xs text-muted">
        <PathwayTag message={message} />
        {(status === 'contacted' || status === 'archived') && <StatusBadge status={status} />}
      </span>
      <span className="mt-1.5 line-clamp-2 text-sm text-muted">{message.message}</span>
    </button>
  )
}
