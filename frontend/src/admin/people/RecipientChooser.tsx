import { Button } from '../../components/ui/Button'
import { EmptyState, ErrorState, FilterSelect, SearchInput, Skeleton } from '../ui'
import { plural } from '../content/shared'
import type { Recipient, useRecipients } from './useRecipients'
import type { Channel } from './useSender'

interface RecipientChooserProps {
  channel: Channel
  people: ReturnType<typeof useRecipients>
  selected: ReadonlySet<string>
  onSelect: (next: Set<string>) => void
  q: string
  onSearch: (q: string) => void
  category: string
  onCategory: (category: string) => void
  /** Subscribers have no category. */
  withCategories: boolean
}

export function RecipientChooser({ channel, people, selected, onSelect, q, onSearch, category, onCategory, withCategories }: RecipientChooserProps) {
  const { recipients, leftOut, loading, error, reload } = people
  if (error) return <ErrorState error={error} retry={reload} />
  if (loading) return <Skeleton rows={4} />
  if (!recipients.length)
    return (
      <EmptyState title={channel === 'sms' ? 'Nobody to text yet' : 'Nobody to write to yet'}>
        {channel === 'sms' ? 'Only people who gave a phone number and agreed to texts appear here.' : 'People appear here once they subscribe or write through the site.'}
      </EmptyState>
    )

  const text = q.trim().toLowerCase()
  const matches = (person: Recipient) =>
    (!category || person.categories.includes(category)) && (person.name.toLowerCase().includes(text) || person.address.toLowerCase().includes(text))
  const shown = recipients.filter(matches)
  const allShown = shown.length > 0 && shown.every(({ address }) => selected.has(address))
  const categories = [...new Set(recipients.flatMap((person) => person.categories))].sort()

  const set = (addresses: string[], on: boolean) => {
    const next = new Set(selected)
    for (const address of addresses) if (on) next.add(address)
      else next.delete(address)
    onSelect(next)
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Outlined here, because white fields on a white panel have no edge. */}
      <div className="flex flex-wrap gap-3 [&_:is(input,select)]:border [&_:is(input,select)]:border-muted/60 [&_:is(input,select)]:shadow-none">
        <SearchInput value={q} onChange={onSearch} label="Search recipients" />
        {withCategories && (
          <FilterSelect value={category} onChange={onCategory} label="Category">
            <option value="">All categories</option>
            {categories.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </FilterSelect>
        )}
      </div>

      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input type="checkbox" checked={allShown} disabled={!shown.length} onChange={() => set(shown.map(({ address }) => address), !allShown)} className="size-5 accent-(--button)" />
          Select all {q || category ? `${shown.length} shown` : shown.length}
        </label>
        <div className="flex items-center text-sm">
          <p aria-live="polite">
            <strong>{selected.size}</strong> of {recipients.length} selected
          </p>
          {selected.size > 0 && (
            <Button variant="quiet" onClick={() => onSelect(new Set())}>
              Clear
            </Button>
          )}
        </div>
      </div>

      {shown.length ? (
        <ul aria-label="Recipients" className="max-h-80 divide-y divide-line overflow-y-auto border-y">
          {shown.map(({ address, name, categories: about }) => (
            <li key={address}>
              <label className="flex min-h-12 items-center gap-3 py-2 text-sm hover:bg-bg">
                <input type="checkbox" checked={selected.has(address)} onChange={(event) => set([address], event.target.checked)} className="size-5 shrink-0 accent-(--button)" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{name || address}</span>
                  {name && (
                    <span className="block truncate text-muted">
                      {address}, {about.join(', ')}
                    </span>
                  )}
                </span>
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-6 text-center text-sm text-muted">Nobody fits that search.</p>
      )}
      {leftOut > 0 && (
        <p className="text-sm text-muted">
          {plural(leftOut, 'person is', 'people are')} left out: {channel === 'sms' ? 'they gave no number, did not agree to texts, or are under 18.' : withCategories ? 'they unsubscribed from your emails or are under 18.' : 'they are under 18, so they get no news.'}
        </p>
      )}
    </div>
  )
}
