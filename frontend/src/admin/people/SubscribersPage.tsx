import { Trash2 } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { api } from '../../lib/api'
import { formatDate } from '../../lib/content'
import { useToast } from '../../lib/toast'
import type { Page, Subscriber } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { plural } from '../content/shared'
import { ConfirmDialog, EmptyState, ErrorState, FilterSelect, PageHeader, Pagination, SearchInput, Skeleton, StatusBadge } from '../ui'
import { oneOf, query } from './data'
import { ExportButton } from './ExportButton'

const LIMIT = 50

export default function SubscribersPage() {
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const status = oneOf(params.get('status'), ['subscribed', 'unsubscribed'])
  const [q, setQ] = useState('')
  const [offset, setOffset] = useState(0)
  const [deleting, setDeleting] = useState<Subscriber>()
  const [returning, setReturning] = useState<Subscriber>()
  const [busy, setBusy] = useState('')
  const { data, error, loading, reload, setData } = useApi<Page<Subscriber>>(`/subscribers?${query({ status, q, limit: LIMIT, offset })}`)

  const search = useCallback((value: string) => {
    setQ(value)
    setOffset(0)
  }, [])
  const choose = (value: string) => {
    setOffset(0)
    setParams(value ? { status: value } : {})
  }

  const change = async (person: Subscriber) => {
    const next = person.status === 'subscribed' ? 'unsubscribed' : 'subscribed'
    setBusy(person.id)
    try {
      const saved = await api.patch<Subscriber>(`/subscribers/${person.id}`, { status: next })
      setData((page) => ({ ...page, items: page.items.map((item) => (item.id === saved.id ? saved : item)) }))
      toast(next === 'subscribed' ? `${person.email} is subscribed again.` : `${person.email} will get no more emails.`)
    } catch (problem) {
      toast((problem as Error).message, 'error')
    } finally {
      setBusy('')
    }
  }

  const remove = async (person: Subscriber) => {
    try {
      await api.delete(`/subscribers/${person.id}`)
      toast(`Deleted ${person.email}.`)
      if (data?.items.length === 1 && offset > 0) setOffset(Math.max(0, offset - LIMIT))
      else reload()
    } catch (problem) {
      toast((problem as Error).message, 'error')
    } finally {
      setDeleting(undefined)
    }
  }

  return (
    <>
      <PageHeader
        title="Subscribers"
        description="People who asked to hear from you by email. Each email carries a link to unsubscribe."
        actions={<ExportButton path="/subscribers/export.csv" name="raupam-subscribers" />}
      />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <SearchInput value={q} onChange={search} label="Search by email" />
        <FilterSelect value={status} onChange={choose} label="Status">
          <option value="">Everyone</option>
          <option value="subscribed">Subscribed</option>
          <option value="unsubscribed">Unsubscribed</option>
        </FilterSelect>
        {data && (
          <p aria-live="polite" className="text-sm text-muted">
            {plural(data.count, 'person', 'people')}
          </p>
        )}
      </div>

      {error ? (
        <ErrorState error={error} retry={reload} />
      ) : loading ? (
        <Skeleton rows={8} />
      ) : data?.items.length ? (
        <>
          <div className="overflow-hidden rounded-lg bg-surface shadow-soft">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs text-muted max-md:sr-only">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Person</th>
                  <th scope="col" className="px-5 py-3 font-medium">Status</th>
                  <th scope="col" className="px-5 py-3 font-medium">Joined</th>
                  <th scope="col" className="px-5 py-3 font-medium">Left</th>
                  <th scope="col" className="px-5 py-3 font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.items.map((person) => (
                  <tr key={person.id} className="max-md:grid max-md:grid-cols-[1fr_auto] max-md:items-center max-md:gap-x-3 max-md:px-5 max-md:py-3">
                    <th scope="row" className="text-left font-normal max-md:col-start-1 md:px-5 md:py-3">
                      <span className="block font-medium break-all">{person.email}</span>
                      {person.about ? (
                        <span className="mt-0.5 block text-muted">
                          {[person.about.full_name, person.about.phone, person.about.country, person.about.pathway].filter(Boolean).join(' · ')}
                          {' · '}
                          <Link to={`/admin/messages?id=${person.about.message_id}`} className="text-ink underline decoration-line underline-offset-2 hover:decoration-accent">
                            Their message<span className="sr-only"> from {person.about.full_name}</span>
                          </Link>
                        </span>
                      ) : (
                        <span className="mt-0.5 block text-muted">Signed up in the footer</span>
                      )}
                    </th>
                    <td className="max-md:col-start-2 max-md:row-start-1 md:px-5 md:py-3">
                      <StatusBadge status={person.status} />
                    </td>
                    <td className="whitespace-nowrap text-muted max-md:col-start-1 md:px-5 md:py-3">
                      <span className="md:hidden">Joined </span>
                      {formatDate(person.consented_at)}
                    </td>
                    <td className="whitespace-nowrap text-muted max-md:hidden md:px-5 md:py-3">{person.unsubscribed_at ? formatDate(person.unsubscribed_at) : 'Still subscribed'}</td>
                    <td className="max-md:col-span-2 max-md:-ml-3 md:px-3 md:py-1">
                      <div className="flex items-center md:justify-end">
                        <Button variant="quiet" busy={busy === person.id} onClick={() => (person.status === 'subscribed' ? change(person) : setReturning(person))}>
                          {person.status === 'subscribed' ? 'Unsubscribe' : 'Resubscribe'}
                          <span className="sr-only"> {person.email}</span>
                        </Button>
                        <button type="button" onClick={() => setDeleting(person)} aria-label={`Delete ${person.email}`} className="grid size-11 place-items-center rounded-md text-muted hover:bg-line hover:text-ink">
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination offset={offset} limit={LIMIT} count={data.count} onChange={setOffset} />
        </>
      ) : q || status ? (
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
          Nobody fits that search.
        </EmptyState>
      ) : (
        <EmptyState title="No subscribers yet">People join through the newsletter form at the foot of the site.</EmptyState>
      )}

      <ConfirmDialog
        open={Boolean(returning)}
        title="Subscribe this person again?"
        confirmLabel="Subscribe again"
        onConfirm={async () => {
          await change(returning!)
          setReturning(undefined)
        }}
        onClose={() => setReturning(undefined)}
      >
        <p>{returning?.email} chose to stop your emails. Only do this if they asked you to.</p>
      </ConfirmDialog>
      <ConfirmDialog open={Boolean(deleting)} title="Delete this subscriber?" confirmLabel="Delete subscriber" onConfirm={() => remove(deleting!)} onClose={() => setDeleting(undefined)}>
        <p>
          {deleting?.email} and the record of their consent will be removed for good. If they only want the emails to stop, unsubscribe them instead, so the site remembers their choice.
        </p>
      </ConfirmDialog>
    </>
  )
}
