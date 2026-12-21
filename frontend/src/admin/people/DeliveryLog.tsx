import { ChevronDown, Mail, MessageSquareText } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { formatDateTime } from '../../lib/content'
import type { CommunicationLog, Page } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { EmptyState, ErrorState, FilterSelect, Pagination, Skeleton, StatusBadge } from '../ui'
import { query, shortDate } from './data'
import { SIMULATED } from './useSender'

const LIMIT = 50
const EVENTS: Record<string, string> = {
  manual: 'Sent by staff',
  'submission.confirmation': 'Thank-you note after a message',
  'submission.alert': 'Alert to staff about a new message',
  'subscriber.welcome': 'Welcome to a new subscriber',
  'content.published': 'Alert to staff about something published',
  'content.announcement': 'News to subscribers about something published',
  'account.reset': 'Password reset',
}

interface DeliveryLogProps {
  channel: string
  status: string
  onFilter: (change: { channel?: string; status?: string }) => void
}

export function DeliveryLog({ channel, status, onFilter }: DeliveryLogProps) {
  const [offset, setOffset] = useState(0)
  const { data, error, loading, reload } = useApi<Page<CommunicationLog>>(`/comms/logs?${query({ channel, status, limit: LIMIT, offset })}`)
  const filter = (change: { channel?: string; status?: string }) => {
    setOffset(0)
    onFilter(change)
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <FilterSelect value={channel} onChange={(value) => filter({ channel: value })} label="Channel">
          <option value="">Email and SMS</option>
          <option value="email">Email</option>
          <option value="sms">SMS</option>
        </FilterSelect>
        <FilterSelect value={status} onChange={(value) => filter({ status: value })} label="Status">
          <option value="">Any status</option>
          <option value="sent">Sent</option>
          <option value="simulated">Simulated</option>
          <option value="failed">Failed</option>
          <option value="pending">Unconfirmed</option>
        </FilterSelect>
        <Button variant="quiet" onClick={reload}>
          Refresh
        </Button>
      </div>

      {error ? (
        <ErrorState error={error} retry={reload} />
      ) : loading ? (
        <Skeleton rows={8} />
      ) : data?.items.length ? (
        <>
          {data.items.some((log) => log.status === 'pending') && <p className="mb-4 max-w-[75ch] text-sm text-muted">Unconfirmed means sending started but no answer was recorded. It may still be on its way, or the server stopped part way through.</p>}
          {data.items.some((log) => log.status === 'simulated') && <p className="mb-4 max-w-[75ch] text-sm text-muted">{SIMULATED}</p>}
          <ul className="overflow-hidden rounded-lg bg-surface shadow-soft">
            {data.items.map((log) => (
              <li key={log.id} className="border-t first:border-t-0">
                <LogRow log={log} />
              </li>
            ))}
          </ul>
          <Pagination offset={offset} limit={LIMIT} count={data.count} onChange={setOffset} />
        </>
      ) : channel || status ? (
        <EmptyState title="No match" action={<Button variant="outline" onClick={() => filter({ channel: '', status: '' })}>Clear filters</Button>}>
          No delivery fits those filters.
        </EmptyState>
      ) : (
        <EmptyState title="Nothing sent yet">Every email and text the site sends is listed here, with the provider's answer.</EmptyState>
      )}
    </>
  )
}

function LogRow({ log }: { log: CommunicationLog }) {
  const Icon = log.channel === 'email' ? Mail : MessageSquareText
  const { uncertain, ...response } = log.provider_response ?? {}
  const answer = Object.entries(response)
  return (
    <details className="group">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-4 px-5 py-3 text-sm -outline-offset-2 hover:bg-bg [&::-webkit-details-marker]:hidden">
        <Icon size={18} className="shrink-0 text-muted" aria-label={log.channel === 'email' ? 'Email' : 'SMS'} />
        <span className="min-w-0 flex-1 md:grid md:grid-cols-2 md:gap-6">
          <span className="block truncate font-medium">{log.recipient}</span>
          <span className="block truncate text-muted">{log.subject_or_type}</span>
        </span>
        <StatusBadge status={log.status === 'pending' ? 'Unconfirmed' : log.status} />
        <time dateTime={log.created_at} className="w-14 shrink-0 text-right text-xs text-muted max-sm:hidden">
          {shortDate(log.created_at)}
        </time>
        <ChevronDown size={17} className="shrink-0 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <dl className="grid grid-cols-[6rem_1fr] gap-x-4 gap-y-2 px-5 pt-1 pb-5 text-sm md:pl-[3.4rem]">
        <dt className="text-muted">When</dt>
        <dd>{formatDateTime(log.created_at)}</dd>
        <dt className="text-muted">Why</dt>
        <dd>{EVENTS[log.event] ?? log.event}</dd>
        <dt className="text-muted">Subject</dt>
        <dd className="break-words">{log.subject_or_type}</dd>
        <dt className="text-muted">Provider</dt>
        <dd className="min-w-0">
          {Boolean(uncertain) && <p className="mb-1 font-medium">The result is unclear: it may have arrived.</p>}
          {answer.length ? (
            <ul>
              {answer.map(([name, value]) => (
                <li key={name} className="break-words">
                  <span className="text-muted">{name.replace(/_/g, ' ')}:</span> {typeof value === 'string' ? value : JSON.stringify(value)}
                </li>
              ))}
            </ul>
          ) : (
            'No answer recorded'
          )}
        </dd>
      </dl>
    </details>
  )
}
