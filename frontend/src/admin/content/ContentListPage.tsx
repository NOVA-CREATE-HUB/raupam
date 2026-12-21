import { ArrowDown, ArrowUp, ChevronDown, ImageOff, Plus, Star } from 'lucide-react'
import { CHAPTER_LEVELS, KINDS, LIBRARY_COLLECTIONS, PUBLICATION_TYPES } from '../../../../backend/src/shared/kinds'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button, ButtonLink } from '../../components/ui/Button'
import { api, type ApiError } from '../../lib/api'
import { bySiteOrder, formatDateTime, pathOf, TYPE_NAMES } from '../../lib/content'
import { useToast } from '../../lib/toast'
import type { Category, ContentItem, ContentStatus, ContentType, Page, Profile } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { refreshCounts, useStaff } from '../session'
import { timeAgo } from '../shell/time'
import { ConfirmDialog, EmptyState, ErrorState, FilterSelect, PageHeader, Pagination, SearchInput, Skeleton, StatusBadge } from '../ui'
import { pillarLabel, usePillars } from './editor/DetailsFields'
import { KIND_GROUPS, SETUP } from './kinds'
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

/** What the API can sort by. */
const COLUMNS = ['updated_at', 'title', 'published_at', 'status']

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
  const setup = type && SETUP[type]
  // Lists whose order is shown on the site start in that order: our work, the canon, chapters.
  const ordersFirst = Boolean(type && (type === 'pillar' || (setup && setup.ordered && !['initiative', 'story', 'gallery'].includes(type))))
  const canOrder = Boolean(setup && (type === 'pillar' || setup.ordered))
  const asked = get('sort')
  const sort = COLUMNS.includes(asked) || (asked === 'order' && canOrder) ? asked : ordersFirst ? 'order' : 'updated_at'
  const byOrder = sort === 'order'
  const direction = get('direction') === 'asc' ? 'asc' : 'desc'
  const offset = byOrder ? 0 : Math.max(0, Number(get('offset')) || 0)
  const filters = ['status', 'category', 'author', 'q', 'pillar', 'kind', 'collection'].filter((key) => get(key))

  // The API sorts by the columns below; the order on the site is put together here, from the whole list.
  const query = byOrder
    ? new URLSearchParams({ sort: 'title', direction: 'asc', limit: '200', offset: '0' })
    : new URLSearchParams({ sort, direction, limit: String(LIMIT), offset: String(offset) })
  if (type) query.set('type', type)
  for (const key of filters) query.set(key, get(key))
  const path = `/admin/content?${query}`

  const { data, error, loading, reload } = useApi<Page<ContentItem>>(path)
  const categories = useApi<Page<Category>>(!type || SETUP[type].terms ? '/categories' : null)
  const { pillars } = usePillars()
  const team = useApi<Page<Profile>>(admin ? '/team' : null)

  // Keep the last rows on screen while the next ones load, so filtering does not flash.
  const last = useRef<Page<ContentItem>>(undefined)
  useEffect(() => {
    if (data) last.current = data
  }, [data])
  const loaded = data ?? (error ? undefined : last.current)
  const [moving, setMoving] = useState<ContentItem[]>()
  const page = loaded && byOrder ? { ...loaded, items: moving ?? inSiteOrder(loaded.items) } : loaded
  useEffect(() => setMoving(undefined), [data])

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

  /** Moves one item and numbers the whole kind again in tens, saving only the items whose number changed. */
  const [said, setSaid] = useState('')
  async function reorder(from: number, to: number) {
    if (!page) return
    const next = [...page.items]
    next.splice(to, 0, ...next.splice(from, 1))
    setMoving(next)
    setSaid(`${next[to]!.title} is now ${to + 1} of ${next.length}.`)
    await attempt(async () => {
      // With a search or filter on, the items on screen trade places among themselves, and the hidden ones stay put.
      const all = filters.length ? inSiteOrder((await api.get<Page<ContentItem>>(`/admin/content?type=${type}&limit=200`)).items) : page.items
      const shown = new Set(next.map(({ id }) => id))
      const fresh = new Map(all.map((item) => [item.id, item]))
      const queue = next.flatMap(({ id }) => fresh.get(id) ?? [])
      const order = all.map((item) => (shown.has(item.id) ? queue.shift()! : item))
      const changes = order.map((item, i) => ({ item, order: (i + 1) * 10 })).filter(({ item, order }) => item.sort_order !== order)
      await Promise.all(changes.map(({ item, order }) => api.put(`/content/${item.id}`, { sort_order: order, expected_updated_at: item.updated_at })))
    })
    reload()
  }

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
        // The API takes a hundred at a time.
        changed = 0
        for (let at = 0; at < chosen.length; at += 100)
          changed += (await api.post<{ changed: number }>('/admin/content/bulk', { ids: chosen.slice(at, at + 100).map((item) => item.id), action })).changed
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

  const pillarNames = new Map(pillars?.map((pillar) => [pillar.id, pillarLabel(pillar)]))

  const allSelected = Boolean(page?.items.length) && selected.size === page?.items.length

  return (
    <>
      <PageHeader
        title={type ? KINDS[type].many : 'All content'}
        description={setup ? setup.description : 'Everything on the public site that is written, scheduled or waiting for review.'}
        actions={
          type ? (
            <ButtonLink to={newLink(type)}>
              <Plus size={17} aria-hidden />
              New {TYPE_NAMES[type].one.toLowerCase()}
            </ButtonLink>
          ) : (
            <Menu
              label="New content"
              items={KIND_GROUPS.flatMap(({ kinds }, g) => kinds.map((name, i) => ({ label: KINDS[name].one, apart: g > 0 && i === 0, onSelect: () => navigate(newLink(name)) })))}
            >
              <Plus size={17} aria-hidden />
              New
              <ChevronDown size={16} aria-hidden />
            </Menu>
          )
        }
      />

      <div className="mb-5 flex flex-wrap gap-3">
        <SearchInput value={get('q')} onChange={search} label="Search titles and summaries" />
        {/* On wide screens the menu beside the page lists the kinds. */}
        <FilterSelect label="Kind" className="lg:hidden" value={type ?? ''} onChange={(kind) => change({ type: kind, sort: '', direction: '', pillar: '', kind: '', collection: '', category: '' })}>
          <option value="">All kinds</option>
          {KIND_GROUPS.map(({ heading, kinds }) => (
            <optgroup key={heading} label={heading}>
              {kinds.map((name) => (
                <option key={name} value={name}>
                  {KINDS[name].many}
                </option>
              ))}
            </optgroup>
          ))}
        </FilterSelect>
        {(type === 'initiative' || type === 'story') && (
          <FilterSelect label="Pillar" value={get('pillar')} onChange={(pillar) => change({ pillar })}>
            <option value="">Any pillar</option>
            {pillars?.map((pillar) => (
              <option key={pillar.id} value={pillar.id}>
                {pillarLabel(pillar)}
              </option>
            ))}
          </FilterSelect>
        )}
        {type === 'story' && (
          <FilterSelect label="Type" value={get('kind')} onChange={(kind) => change({ kind })}>
            <option value="">Any type</option>
            {Object.entries(PUBLICATION_TYPES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </FilterSelect>
        )}
        {type === 'gallery' && (
          <FilterSelect label="Library tab" value={get('collection')} onChange={(collection) => change({ collection })}>
            <option value="">Every tab</option>
            {Object.entries(LIBRARY_COLLECTIONS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </FilterSelect>
        )}
        <FilterSelect label="Status" value={get('status')} onChange={(status) => change({ status })}>
          <option value="">Any status</option>
          {STATUSES.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </FilterSelect>
        {(!type || SETUP[type].terms) && (
        <FilterSelect label="Category" value={get('category')} onChange={(category) => change({ category })}>
          <option value="">Any category</option>
          {categories.data?.items.map(({ id, name, slug }) => (
            <option key={id} value={slug}>
              {name}
            </option>
          ))}
        </FilterSelect>
        )}
        {/* Phones have no column headings to sort by. */}
        <FilterSelect
          label="Sort"
          className="lg:hidden"
          value={byOrder ? 'order' : `${sort}:${direction}`}
          onChange={(value) => {
            const [name, way = ''] = value.split(':')
            change({ sort: name!, direction: way })
          }}
        >
          {canOrder && <option value="order">{type === 'pillar' ? 'By number' : 'Order on site'}</option>}
          <option value="updated_at:desc">Last changed</option>
          <option value="title:asc">Title, A to Z</option>
          <option value="published_at:desc">Last published</option>
          <option value="status:asc">Status</option>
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
            <EmptyState title="Nothing matches" action={<Button variant="outline" onClick={() => change({ status: '', category: '', author: '', q: '', pillar: '', kind: '', collection: '' })}>Clear filters</Button>}>
              No content fits this search and these filters together.
            </EmptyState>
          ) : (
            <EmptyState title={type ? `No ${KINDS[type].many.toLowerCase()} yet` : 'Nothing written yet'} action={<ButtonLink to={newLink(type ?? 'story')}>Write the first one</ButtonLink>}>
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
                  {canOrder && <OrderHeader active={byOrder} pillars={type === 'pillar'} change={change} />}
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
                {page.items.map((item, i) => (
                  <tr key={item.id} className="border-b transition-colors last:border-0 hover:bg-bg has-[input:checked]:bg-bg">
                    <td className="pl-3">
                      <Check label={`Select ${item.title}`} checked={selected.has(item.id)} onChange={() => toggle(item.id)} />
                    </td>
                    {canOrder && (
                      <td className="px-1 whitespace-nowrap">
                        <OrderCell item={item} index={i} items={page.items} byOrder={byOrder} movable={byOrder && admin && type !== 'pillar' && !loading} onMove={reorder} />
                      </td>
                    )}
                    <td className="px-3 py-2.5">
                      <TitleCell item={item} pillars={pillarNames} />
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
                    <TitleCell item={item} pillars={pillarNames} />
                    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <StatusBadge status={item.status} />
                      {!type && <span>{TYPE_NAMES[item.type].one}</span>}
                      <span>{item.status === 'scheduled' ? <PublishDate item={item} /> : `Updated ${timeAgo(item.updated_at)}`}</span>
                    </p>
                  </div>
                  {byOrder && admin && type !== 'pillar' ? (
                    <OrderCell item={item} index={page.items.indexOf(item)} items={page.items} byOrder movable={!loading} onMove={reorder} stacked />
                  ) : null}
                  <Menu label={`Actions for ${item.title}`} items={actionsFor(item)} />
                </li>
              ))}
            </ul>
          </div>
          {byOrder ? (
            <p className="mt-4 text-sm text-muted">
              {type === 'pillar'
                ? 'In the order of their numbers, as on the site. Change a pillar’s number to move it.'
                : admin
                  ? `In the order the site shows them${setup?.featured ? ', featured ones first' : ''}. Use the arrows to move an item; the change is saved at once.`
                  : 'In the order the site shows them. An administrator can change it.'}
            </p>
          ) : (
            <Pagination offset={offset} limit={LIMIT} count={page.count} onChange={(next) => change({ offset: next ? String(next) : '' })} />
          )}
          <p role="status" className="sr-only">
            {said}
          </p>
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

/** The site's order: pillars by number, everything else as the API lists it. */
function inSiteOrder(items: ContentItem[]) {
  const number = (item: ContentItem) => (item.type === 'pillar' ? Number((item.details as { number?: number }).number) || 99 : 0)
  return [...items].sort((a, b) => number(a) - number(b) || bySiteOrder(a, b))
}

function OrderHeader({ active, pillars, change }: { active: boolean; pillars: boolean; change: (next: Record<string, string>) => void }) {
  return (
    <th scope="col" aria-sort={active ? 'ascending' : undefined} className="w-28 px-3">
      <button
        type="button"
        onClick={() => change({ sort: 'order', direction: '' })}
        className={`-mx-1 inline-flex min-h-11 items-center gap-1 px-1 font-semibold whitespace-nowrap hover:text-ink ${active ? 'text-ink' : ''}`}
      >
        {pillars ? 'Number' : 'Order on site'}
        <ArrowUp size={14} aria-hidden className={active ? '' : 'invisible'} />
      </button>
    </th>
  )
}

interface OrderCellProps {
  item: ContentItem
  index: number
  items: ContentItem[]
  byOrder: boolean
  movable: boolean
  onMove: (from: number, to: number) => void
  stacked?: boolean
}

/** Its place on the site, with arrows to move it. The keyboard stays on the arrow that was pressed. */
function OrderCell({ item, index, items, byOrder, movable, onMove, stacked }: OrderCellProps) {
  const place = item.type === 'pillar' ? (item.details as { number?: number }).number || '–' : byOrder ? index + 1 : item.sort_order
  // Featured items stand before the rest whatever their numbers, so nothing moves across that line.
  const free = (to: number) => items[to]?.is_featured === item.is_featured
  const arrow = 'grid size-11 place-items-center rounded-md text-muted hover:bg-line hover:text-ink disabled:opacity-30'
  const move = (to: number, direction: 'up' | 'down') => {
    onMove(index, to)
    requestAnimationFrame(() => {
      const same = document.querySelector<HTMLButtonElement>(`[data-move="${item.id}-${direction}"]`)
      const other = document.querySelector<HTMLButtonElement>(`[data-move="${item.id}-${direction === 'up' ? 'down' : 'up'}"]`)
      ;(same && !same.disabled ? same : other)?.focus({ preventScroll: true })
    })
  }
  return (
    <div className={`flex items-center ${stacked ? 'flex-col' : 'gap-0.5'}`}>
      {!stacked && <span className={`w-7 text-center lining-nums tabular-nums ${byOrder || item.type === 'pillar' ? 'font-display text-lg' : 'text-muted'}`}>{place}</span>}
      {movable && (
        <>
          <button type="button" data-move={`${item.id}-up`} className={arrow} disabled={!free(index - 1)} onClick={() => move(index - 1, 'up')} aria-label={`Move ${item.title} up`}>
            <ArrowUp size={16} />
          </button>
          <button type="button" data-move={`${item.id}-down`} className={arrow} disabled={!free(index + 1)} onClick={() => move(index + 1, 'down')} aria-label={`Move ${item.title} down`}>
            <ArrowDown size={16} />
          </button>
        </>
      )}
    </div>
  )
}

/** The few facts that tell items of one kind apart in a list. */
function factsOf(item: ContentItem, pillars: Map<string, string>): string[] {
  const details = item.details as Record<string, unknown>
  const pillar = item.pillar_id ? pillars.get(item.pillar_id) : undefined
  switch (item.type) {
    case 'initiative':
      return [pillar && `Pillar ${pillar}`, details.level ? CHAPTER_LEVELS[details.level as keyof typeof CHAPTER_LEVELS] : ''].filter(Boolean) as string[]
    case 'story':
      return [PUBLICATION_TYPES[details.kind as keyof typeof PUBLICATION_TYPES] ?? '', pillar ? `Pillar ${pillar}` : ''].filter(Boolean)
    case 'gallery':
      return [LIBRARY_COLLECTIONS[details.collection as keyof typeof LIBRARY_COLLECTIONS] ?? '']
    case 'chapter':
      return [CHAPTER_LEVELS[details.level as keyof typeof CHAPTER_LEVELS] ?? '', String(details.country ?? '')].filter(Boolean)
    case 'decade':
      return [String(details.decade ?? '')].filter(Boolean)
    case 'canon':
      return [item.media_url ? 'PDF attached' : 'No PDF yet']
    default:
      return []
  }
}

function TitleCell({ item, pillars }: { item: ContentItem; pillars: Map<string, string> }) {
  const facts = factsOf(item, pillars)
  const flagship = item.type === 'story' && (item.details as { flagship?: boolean }).flagship
  return (
    <div className="flex items-center gap-4">
      {item.image_url ? (
        <img src={item.image_url} alt="" loading="lazy" className="size-12 shrink-0 rounded-sm object-cover" />
      ) : !SETUP[item.type].image ? null : (
        <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-sm bg-line text-muted">
          <ImageOff size={16} />
        </span>
      )}
      <div className="min-w-0">
        <Link to={`/admin/content/${item.id}`} className="line-clamp-2 py-0.5 font-semibold underline decoration-transparent underline-offset-4 transition-colors hover:decoration-accent">
          {item.title}
        </Link>
        {(item.is_featured || item.is_sample || flagship || facts.length > 0) && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
            {flagship && (
              <span className="inline-flex items-center gap-1 font-semibold text-ink">
                <Star size={12} aria-hidden className="fill-accent text-accent" />
                Flagship
              </span>
            )}
            {facts.map((fact) => (
              <span key={fact}>{fact}</span>
            ))}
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
