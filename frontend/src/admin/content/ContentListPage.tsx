import { ArrowDown, ArrowUp, ChevronDown, ImageOff, Plus, Star } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button, ButtonLink } from '../../components/ui/Button'
import { api, type ApiError } from '../../lib/api'
import { formatDateTime, pathOf, TYPE_NAMES } from '../../lib/content'
import { useToast } from '../../lib/toast'
import type { Category, ContentItem, ContentStatus, ContentType, Page, Profile } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { refreshCounts, useStaff } from '../session'
import { timeAgo } from '../shell/time'
import { ConfirmDialog, EmptyState, ErrorState, FilterSelect, PageHeader, Pagination, SearchInput, Skeleton, StatusBadge } from '../ui'
import { LiveNotice } from './LiveNotice'
import { Menu, type MenuItem } from './Menu'
import { canEdit, copyOf, isAdmin, plural, TAKE_DOWN, TAKE_DOWN_EFFECT, TYPES } from './shared'

const LIMIT = 20
const STATUSES: [ContentStatus, string][] = [
  ['draft', 'Draft'],
  ['pending', 'In review'],
  ['published', 'Published'],
  ['scheduled', 'Scheduled'],
  ['archived', 'Archived'],
]

/** What people add most comes first. */
const NEW: ContentType[] = ['story', 'initiative', 'gallery', 'page']
const newLink = (type: ContentType) => `/admin/content/new?type=${type}`

type BulkAction = 'submit' | 'publish' | 'draft' | 'archive' | 'delete'
const BULK: Record<BulkAction, { label: string; done: string; effect: string }> = {
  submit: { label: 'Submit for review', done: 'submitted for review', effect: 'An administrator can then publish them. Only drafts are sent.' },
  publish: { label: 'Publish', done: 'published', effect: 'They appear on the public site straight away.' },
  draft: { label: 'Move to draft', done: 'moved to draft', effect: 'Any that are live leave the public site until they are published again.' },
  archive: { label: 'Archive', done: 'archived', effect: 'Any that are live leave the public site. You can bring them back later.' },
  delete: { label: 'Delete', done: 'deleted', effect: 'This removes them for good and cannot be undone.' },
}

export default function ContentListPage() {
  const staff = useStaff()
  const admin = isAdmin(staff)
  const toast = useToast()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulk, setBulk] = useState<BulkAction>()
  const [deleting, setDeleting] = useState<ContentItem>()
  const [leaving, setLeaving] = useState<{ item: ContentItem; status: 'draft' | 'archived' }>()
  const [live, setLive] = useState<ContentItem>()

  const get = (key: string) => params.get(key) ?? ''
  const type = TYPES.find((name) => name === get('type'))
  const sort = get('sort') || 'updated_at'
  const direction = get('direction') === 'asc' ? 'asc' : 'desc'
  const offset = Math.max(0, Number(get('offset')) || 0)
  const filters = ['status', 'category', 'author', 'q'].filter((key) => get(key))

  const query = new URLSearchParams({ sort, direction, limit: String(LIMIT), offset: String(offset) })
  if (type) query.set('type', type)
  for (const key of filters) query.set(key, get(key))
  const path = `/admin/content?${query}`

  const { data, error, loading, reload } = useApi<Page<ContentItem>>(path)
  const categories = useApi<Page<Category>>('/categories')
  const team = useApi<Page<Profile>>(admin ? '/team' : null)

  // Keep the last rows on screen while the next ones load, so filtering does not flash.
  const last = useRef<Page<ContentItem>>(undefined)
  useEffect(() => {
    if (data) last.current = data
  }, [data])
  const page = data ?? (error ? undefined : last.current)

  useEffect(() => setSelected(new Set()), [path])

  /** Any change of filter starts again from the first page. */
  const change = useCallback(
    (next: Record<string, string>) =>
      setParams(
        (current) => {
          const changed = new URLSearchParams(current)
          changed.delete('offset')
          for (const [key, value] of Object.entries(next)) value ? changed.set(key, value) : changed.delete(key)
          return changed
        },
        { replace: true },
      ),
    [setParams],
  )
  const search = useCallback((q: string) => change({ q }), [change])

  // Removing the last row of the last page would otherwise leave an empty screen.
  useEffect(() => {
    if (data && data.items.length === 0 && offset > 0) change({ offset: String(Math.max(0, offset - LIMIT)) })
  }, [data, offset, change])

  const refresh = () => {
    reload()
    refreshCounts()
  }

  async function attempt(work: () => Promise<void>) {
    try {
      await work()
    } catch (problem) {
      const failure = problem as ApiError
      toast(failure.message, 'error')
      if (failure.status === 404 || failure.status === 409) reload()
    }
  }

  const setStatus = (item: ContentItem, status: ContentStatus, done: string) =>
    attempt(async () => {
      const saved = await api.put<ContentItem>(`/content/${item.id}`, { status, expected_updated_at: item.updated_at })
      setLive(status === 'published' ? saved : undefined)
      toast(`“${item.title}” ${done}`)
      refresh()
    })

  const duplicate = (item: ContentItem) =>
    attempt(async () => {
      const copy = await api.post<ContentItem>('/content', copyOf(item))
      toast('Copy made. It is a draft until you publish it.')
      navigate(`/admin/content/${copy.id}`)
    })

  async function runBulk(action: BulkAction) {
    await attempt(async () => {
      const chosen = page!.items.filter((item) => selected.has(item.id))
      let changed: number
      if (action === 'submit') {
        const drafts = chosen.filter((item) => item.status === 'draft')
        const results = await Promise.allSettled(drafts.map((item) => api.put(`/content/${item.id}`, { status: 'pending' })))
        changed = results.filter((result) => result.status === 'fulfilled').length
        if (changed < drafts.length) toast(`${plural(drafts.length - changed, 'item')} could not be submitted. Open them to see why.`, 'error')
      } else {
        changed = (await api.post<{ changed: number }>('/admin/content/bulk', { ids: chosen.map((item) => item.id), action })).changed
      }
      toast(`${plural(changed, 'item')} ${BULK[action].done}`)
      setSelected(new Set())
      refresh()
    })
    setBulk(undefined)
  }

  function actionsFor(item: ContentItem): MenuItem[] {
    const { status } = item
    const actions: MenuItem[] = [
      { label: canEdit(staff, status) ? 'Edit' : 'Open', onSelect: () => navigate(`/admin/content/${item.id}`) },
      { label: 'Preview', onSelect: () => window.open(`/preview/${item.id}`, '_blank') },
    ]
    if (status === 'published') actions.push({ label: 'View on site', onSelect: () => window.open(pathOf(item), '_blank') })
    actions.push({ label: 'Duplicate', onSelect: () => duplicate(item) })
    if (!admin) {
      if (status === 'draft') actions.push({ label: 'Submit for review', onSelect: () => setStatus(item, 'pending', 'submitted for review') })
      return actions
    }
    if (status === 'published') actions.push({ label: 'Unpublish', onSelect: () => setLeaving({ item, status: 'draft' }) })
    else actions.push({ label: 'Publish now', onSelect: () => setStatus(item, 'published', 'published') })
    if (status === 'archived') actions.push({ label: 'Move to draft', onSelect: () => setStatus(item, 'draft', 'moved to draft') })
    else actions.push({ label: 'Archive', onSelect: () => (status === 'published' ? setLeaving({ item, status: 'archived' }) : setStatus(item, 'archived', 'archived')) })
    actions.push({ label: 'Delete', apart: true, onSelect: () => setDeleting(item) })
    return actions
  }

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })

  const allSelected = Boolean(page?.items.length) && selected.size === page?.items.length

  return (
    <>
      <PageHeader
        title="Content"
        description="Everything on the public site that is written, scheduled or waiting for review."
        actions={
          type ? (
            <ButtonLink to={newLink(type)}>
              <Plus size={17} aria-hidden />
              New {TYPE_NAMES[type].one.toLowerCase()}
            </ButtonLink>
          ) : (
            <Menu label="New content" items={NEW.map((name) => ({ label: TYPE_NAMES[name].one, onSelect: () => navigate(newLink(name)) }))}>
              <Plus size={17} aria-hidden />
              New
              <ChevronDown size={16} aria-hidden />
            </Menu>
          )
        }
      />

      <nav aria-label="Kinds of content" className="mb-5 flex gap-6 overflow-x-auto border-b">
        {[undefined, ...TYPES].map((name) => (
          <button
            key={name ?? 'all'}
            type="button"
            aria-current={type === name ? 'page' : undefined}
            onClick={() => change({ type: name ?? '' })}
            className="-mb-px min-h-11 shrink-0 border-b-2 border-transparent text-sm font-semibold text-muted transition-colors hover:text-ink focus-visible:-outline-offset-2 aria-[current]:border-accent aria-[current]:text-ink"
          >
            {name ? TYPE_NAMES[name].many : 'All'}
          </button>
        ))}
      </nav>

      <div className="mb-5 flex flex-wrap gap-3">
        <SearchInput value={get('q')} onChange={search} label="Search titles and summaries" />
        <FilterSelect label="Status" value={get('status')} onChange={(status) => change({ status })}>
          <option value="">Any status</option>
          {STATUSES.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect label="Category" value={get('category')} onChange={(category) => change({ category })}>
          <option value="">Any category</option>
          {categories.data?.items.map(({ id, name, slug }) => (
            <option key={id} value={slug}>
              {name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect label="Author" value={get('author')} onChange={(author) => change({ author })}>
          <option value="">Any author</option>
          <option value={staff.user_id}>Me</option>
          {team.data?.items
            .filter(({ user_id }) => user_id !== staff.user_id)
            .map(({ user_id, full_name, email }) => (
              <option key={user_id} value={user_id}>
                {full_name || email}
              </option>
            ))}
        </FilterSelect>
      </div>

      {live && <LiveNotice item={live} onClose={() => setLive(undefined)} />}

      {error && <ErrorState error={error} retry={reload} />}
      {!page && loading && <Skeleton rows={8} />}

      {page && page.items.length === 0 && (
        <div className="rounded-lg bg-surface shadow-soft">
          {filters.length > 0 ? (
            <EmptyState title="Nothing matches" action={<Button variant="outline" onClick={() => change({ status: '', category: '', author: '', q: '' })}>Clear filters</Button>}>
              No content fits this search and these filters together.
            </EmptyState>
          ) : (
            <EmptyState title={type ? `No ${type === 'gallery' ? 'gallery items' : TYPE_NAMES[type].many.toLowerCase()} yet` : 'Nothing written yet'} action={<ButtonLink to={newLink(type ?? 'story')}>Write the first one</ButtonLink>}>
              Start with a draft. Nobody outside the team sees it until it is published.
            </EmptyState>
          )}
        </div>
      )}

      {page && page.items.length > 0 && (
        <div className={`@container transition-opacity ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
          {selected.size > 0 && (
            <div role="region" aria-label="Actions for the selected items" className="sticky top-18 z-20 mb-3 flex flex-wrap items-center gap-x-1 rounded-lg bg-ink py-1 pr-2 pl-5 text-sm text-bg">
              <p className="mr-auto py-2 font-semibold" aria-live="polite">
                {selected.size} selected
              </p>
              {(admin ? (['publish', 'draft', 'archive', 'delete'] as const) : (['submit'] as const)).map((action) => (
                <button key={action} type="button" onClick={() => setBulk(action)} className="min-h-11 rounded-md px-3 font-semibold hover:bg-bg/15">
                  {BULK[action].label}
                </button>
              ))}
              <button type="button" onClick={() => setSelected(new Set())} className="min-h-11 rounded-md px-3 hover:bg-bg/15">
                Clear
              </button>
            </div>
          )}

          <div className="rounded-lg bg-surface shadow-soft">
            <table className="hidden w-full text-left text-sm @4xl:table">
              <caption className="sr-only">Content, {plural(page.count, 'item')}</caption>
              <thead className="text-xs text-muted">
                <tr className="border-b">
                  <th scope="col" className="w-12 pl-3">
                    <Check
                      label="Select every item on this page"
                      checked={allSelected}
                      partial={selected.size > 0 && !allSelected}
                      onChange={() => setSelected(allSelected ? new Set() : new Set(page.items.map(({ id }) => id)))}
                    />
                  </th>
                  <SortHeader name="title" {...{ sort, direction, change }}>Title</SortHeader>
                  {!type && <th scope="col" className="px-3 font-semibold">Kind</th>}
                  <th scope="col" className="hidden px-3 font-semibold @5xl:table-cell">Author</th>
                  <SortHeader name="status" {...{ sort, direction, change }}>Status</SortHeader>
                  <SortHeader name="updated_at" {...{ sort, direction, change }}>Updated</SortHeader>
                  <SortHeader name="published_at" {...{ sort, direction, change }}>Published</SortHeader>
                  <th scope="col" className="w-14">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {page.items.map((item) => (
                  <tr key={item.id} className="border-b transition-colors last:border-0 hover:bg-bg has-[input:checked]:bg-bg">
                    <td className="pl-3">
                      <Check label={`Select ${item.title}`} checked={selected.has(item.id)} onChange={() => toggle(item.id)} />
                    </td>
                    <td className="px-3 py-2.5">
                      <TitleCell item={item} />
                    </td>
                    {!type && <td className="px-3 whitespace-nowrap text-muted">{TYPE_NAMES[item.type].one}</td>}
                    <td className="hidden max-w-40 truncate px-3 text-muted @5xl:table-cell">{item.author_name || 'No author'}</td>
                    <td className="px-3">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="px-3 whitespace-nowrap text-muted">
                      <time dateTime={item.updated_at} title={formatDateTime(item.updated_at)}>
                        {timeAgo(item.updated_at)}
                      </time>
                    </td>
                    <td className="px-3 whitespace-nowrap text-muted">
                      <PublishDate item={item} />
                    </td>
                    <td className="pr-2">
                      <Menu label={`Actions for ${item.title}`} items={actionsFor(item)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="@4xl:hidden">
              {page.items.map((item) => (
                <li key={item.id} className="flex items-start gap-1 border-b py-3 pr-1 pl-1 last:border-0">
                  <Check label={`Select ${item.title}`} checked={selected.has(item.id)} onChange={() => toggle(item.id)} />
                  <div className="min-w-0 flex-1">
                    <TitleCell item={item} />
                    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <StatusBadge status={item.status} />
                      <span>{TYPE_NAMES[item.type].one}</span>
                      <span>{item.status === 'scheduled' ? <PublishDate item={item} /> : `Updated ${timeAgo(item.updated_at)}`}</span>
                    </p>
                  </div>
                  <Menu label={`Actions for ${item.title}`} items={actionsFor(item)} />
                </li>
              ))}
            </ul>
          </div>
          <Pagination offset={offset} limit={LIMIT} count={page.count} onChange={(next) => change({ offset: next ? String(next) : '' })} />
        </div>
      )}

      {bulk && (
        <ConfirmDialog
          open
          title={`${BULK[bulk].label}: ${plural(selected.size, 'item')}`}
          confirmLabel={`${BULK[bulk].label} (${selected.size})`}
          onConfirm={() => runBulk(bulk)}
          onClose={() => setBulk(undefined)}
        >
          {BULK[bulk].effect}
        </ConfirmDialog>
      )}
      {leaving && (
        <ConfirmDialog
          open
          {...TAKE_DOWN[leaving.status]}
          onClose={() => setLeaving(undefined)}
          onConfirm={async () => {
            await setStatus(leaving.item, leaving.status, leaving.status === 'draft' ? 'taken off the site' : 'archived')
            setLeaving(undefined)
          }}
        >
          “{leaving.item.title}” is live now. {TAKE_DOWN_EFFECT}
        </ConfirmDialog>
      )}
      {deleting && (
        <ConfirmDialog
          open
          title="Delete this for good?"
          confirmLabel="Delete"
          onClose={() => setDeleting(undefined)}
          onConfirm={async () => {
            await attempt(async () => {
              await api.delete(`/content/${deleting.id}`)
              toast(`“${deleting.title}” deleted`)
              refresh()
            })
            setDeleting(undefined)
          }}
        >
          “{deleting.title}” will be removed{deleting.status === 'published' ? ', and its page on the site will stop working' : ''}. This cannot be undone. To
          keep a copy out of sight, archive it instead.
        </ConfirmDialog>
      )}
    </>
  )
}

interface SortProps {
  name: string
  sort: string
  direction: 'asc' | 'desc'
  change: (next: Record<string, string>) => void
  children: string
}

function SortHeader({ name, sort, direction, change, children }: SortProps) {
  const active = sort === name
  const Arrow = direction === 'asc' ? ArrowUp : ArrowDown
  // Dates start with the newest, words with A.
  const first = name.endsWith('_at') ? 'desc' : 'asc'
  const next = active ? (direction === 'asc' ? 'desc' : 'asc') : first
  return (
    <th scope="col" aria-sort={active ? (direction === 'asc' ? 'ascending' : 'descending') : undefined} className="px-3">
      <button type="button" onClick={() => change({ sort: name, direction: next })} className={`-mx-1 inline-flex min-h-11 items-center gap-1 px-1 font-semibold hover:text-ink ${active ? 'text-ink' : ''}`}>
        {children}
        <Arrow size={14} aria-hidden className={active ? '' : 'invisible'} />
      </button>
    </th>
  )
}

function Check({ label, checked, partial = false, onChange }: { label: string; checked: boolean; partial?: boolean; onChange: () => void }) {
  return (
    <label className="grid size-11 shrink-0 cursor-pointer place-items-center">
      <span className="sr-only">{label}</span>
      <input
        type="checkbox"
        checked={checked}
        ref={(input) => {
          if (input) input.indeterminate = partial
        }}
        onChange={onChange}
        className="size-4 cursor-pointer accent-(--button)"
      />
    </label>
  )
}

function TitleCell({ item }: { item: ContentItem }) {
  return (
    <div className="flex items-center gap-4">
      {item.image_url ? (
        <img src={item.image_url} alt="" loading="lazy" className="size-12 shrink-0 rounded-sm object-cover" />
      ) : (
        <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-sm bg-line text-muted">
          <ImageOff size={16} />
        </span>
      )}
      <div className="min-w-0">
        <Link to={`/admin/content/${item.id}`} className="line-clamp-2 py-0.5 font-semibold underline decoration-transparent underline-offset-4 transition-colors hover:decoration-accent">
          {item.title}
        </Link>
        {(item.is_featured || item.is_sample) && (
          <p className="flex items-center gap-3 text-xs text-muted">
            {item.is_featured && (
              <span className="inline-flex items-center gap-1">
                <Star size={12} aria-hidden className="fill-gold text-gold" />
                Featured
              </span>
            )}
            {item.is_sample && <span>Sample</span>}
          </p>
        )}
      </div>
    </div>
  )
}

function PublishDate({ item }: { item: ContentItem }) {
  if (item.status === 'scheduled' && item.scheduled_for) return <>Goes live {formatDateTime(item.scheduled_for)}</>
  if (item.status !== 'published' || !item.published_at) return <>Not live</>
  return (
    <time dateTime={item.published_at} title={formatDateTime(item.published_at)}>
      {new Date(item.published_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
    </time>
  )
}
