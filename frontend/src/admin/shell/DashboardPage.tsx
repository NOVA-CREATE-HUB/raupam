import { Plus } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ButtonLink } from '../../components/ui/Button'
import { TYPE_NAMES } from '../../lib/content'
import type { Activity, ContentItem, Page, Stats } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { useStaff } from '../session'
import { ErrorState, Panel, Skeleton, StatusBadge } from '../ui'
import { KpiGrid, KpiSkeleton, type KpiProps } from './Kpi'
import { allows } from './navigation'
import { greeting, timeAgo } from './time'
import { Trends } from './Trends'

const PERIODS = [7, 30, 90] as const

const Heading = ({ children }: { children: ReactNode }) => <h2 className="text-3xl">{children}</h2>

/** How many of this person's own items have a status: the API counts them for us. */
function useOwnCount(status: 'draft' | 'pending', userId: string | null) {
  return useApi<Page<ContentItem>>(userId && `/admin/content?status=${status}&author=${userId}&limit=1`).data?.count
}

const ofThem = (own: number | undefined, total: number) =>
  own === undefined ? '' : own === 0 ? 'None of them yours' : own === total ? (total === 1 ? 'It is yours' : 'All of them yours') : `${own} of them yours`

/** Where things stand now, each card a way into the list it counts. */
function nowCards(stats: Stats, admin: boolean, own: { drafts?: number; pending?: number }): KpiProps[] {
  const { content } = stats
  const cards: KpiProps[] = [
    {
      label: 'Published',
      value: content.published,
      note: content.scheduled ? `${content.scheduled} more scheduled to go live` : 'Live on the site now',
      to: '/admin/content?status=published',
    },
    {
      label: content.draft === 1 ? 'Draft' : 'Drafts',
      value: content.draft,
      note: content.draft ? ofThem(own.drafts, content.draft) : 'Nothing half written',
      to: '/admin/content?status=draft',
    },
    {
      label: stats.media === 1 ? 'Media file' : 'Media files',
      value: stats.media,
      note: 'Pictures and documents in the library',
      to: '/admin/media',
    },
  ]
  if (!admin) {
    cards.unshift({
      label: 'In review',
      value: content.pending,
      note: content.pending ? `${ofThem(own.pending, content.pending)}. An administrator publishes them.` : 'Nothing is waiting to be published',
      to: '/admin/content?status=pending',
    })
    return cards
  }
  return [
    {
      label: stats.unread_messages === 1 ? 'Unread message' : 'Unread messages',
      value: stats.unread_messages,
      note: stats.unread_messages ? 'Sent through the site and not yet opened' : 'Every message has been read',
      to: '/admin/messages?status=new',
      waiting: stats.unread_messages > 0,
    },
    {
      label: 'Waiting for approval',
      value: content.pending,
      note: content.pending ? 'Sent for review and ready for you to publish' : 'Nothing needs approval',
      to: '/admin/content?status=pending',
      waiting: content.pending > 0,
    },
    ...cards,
    {
      label: stats.subscribers === 1 ? 'Subscriber' : 'Subscribers',
      value: stats.subscribers,
      note: 'Signed up for news by email',
      to: '/admin/subscribers',
    },
  ]
}

/** What happened in the chosen period. Editors see the totals but not the screens behind them. */
function periodCards({ period }: Stats, admin: boolean): KpiProps[] {
  const cards: KpiProps[] = [
    { label: 'Newly published', value: period.published, note: `Went live in the last ${period.days} days` },
    {
      label: 'Messages received',
      value: period.submissions,
      note: period.submissions ? 'From the forms on the site' : 'No one has written in this period',
      to: admin ? '/admin/messages' : undefined,
    },
    {
      label: 'New subscribers',
      value: period.new_subscribers,
      note: period.new_subscribers ? 'Joined the email list' : 'No one joined in this period',
      to: admin ? '/admin/subscribers' : undefined,
    },
  ]
  if (!admin) return cards

  const { email, sms } = period
  const sent = email.sent + sms.sent
  const simulated = email.simulated + sms.simulated
  const failed = email.failed + sms.failed
  const total = sent + simulated + failed
  const note = !total
    ? 'Nothing was sent in this period'
    : failed
      ? `${failed} failed. The log says why.`
      : simulated
        ? `${simulated === total ? 'All' : simulated} simulated: no provider is connected`
        : `${email.sent} by email, ${sms.sent} by SMS`
  return [
    ...cards,
    {
      label: 'Emails and texts',
      value: total,
      note,
      to: failed ? '/admin/notifications?status=failed' : '/admin/notifications',
      waiting: failed > 0,
    },
  ]
}

function PeriodFilter({ days, onChange }: { days: number; onChange: (days: number) => void }) {
  return (
    <fieldset className="flex rounded-md bg-neutral-fill p-1 text-neutral">
      <legend className="sr-only">Period</legend>
      {PERIODS.map((period) => (
        <label
          key={period}
          className="grid min-h-11 cursor-pointer place-items-center rounded-sm px-4 text-sm font-medium transition-colors has-checked:bg-surface has-checked:font-semibold has-checked:shadow-soft dark:has-checked:bg-muted/35 has-focus-visible:outline-2 has-focus-visible:outline-accent"
        >
          <input type="radio" name="period" className="sr-only" checked={days === period} onChange={() => onChange(period)} />
          {period} days
        </label>
      ))}
    </fieldset>
  )
}

function RecentContent() {
  const { data, error, reload } = useApi<Page<ContentItem>>('/admin/content?limit=5')
  if (error) return <ErrorState error={error} retry={reload} />
  if (!data) return <Skeleton />
  if (!data.items.length) return <p className="py-6 text-muted">Nothing has been written yet. Your first piece will appear here.</p>
  return (
    <ul>
      {data.items.map((item) => (
        <li key={item.id} className="border-b last:border-b-0">
          <Link to={`/admin/content/${item.id}`} className="group flex items-center gap-4 py-3">
            {item.image_url ? (
              <img src={item.image_url} alt="" loading="lazy" className="size-12 shrink-0 rounded-sm object-cover" />
            ) : (
              <span className="grid size-12 shrink-0 place-items-center rounded-sm bg-neutral-fill font-display text-xl text-neutral" aria-hidden="true">
                {(item.title || 'U')[0]}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium decoration-accent underline-offset-4 group-hover:underline">{item.title || 'Untitled'}</span>
              <span className="block truncate text-sm text-muted">
                {TYPE_NAMES[item.type].one}, {timeAgo(item.updated_at)}
              </span>
            </span>
            <StatusBadge status={item.status} />
          </Link>
        </li>
      ))}
    </ul>
  )
}

function RecentActivity() {
  const { data, error, reload } = useApi<Page<Activity>>('/activity?limit=8')
  if (error) return <ErrorState error={error} retry={reload} />
  if (!data) return <Skeleton />
  if (!data.items.length) return <p className="pt-1 text-sm text-muted">Changes the team makes will be listed here.</p>
  return (
    <ol className="flex flex-col gap-4 pt-1">
      {data.items.map(({ id, actor_name, action, summary, created_at }) => (
        <li key={id} className="text-sm">
          <p className="wrap-anywhere">
            <strong className="font-semibold">{actor_name}</strong> {action} {summary}
          </p>
          <time dateTime={created_at} className="text-muted">
            {timeAgo(created_at)}
          </time>
        </li>
      ))}
    </ol>
  )
}

export default function DashboardPage() {
  const staff = useStaff()
  const admin = allows(staff.role, 'admin')
  const [days, setDays] = useState<number>(30)
  const { data, error, reload } = useApi<Stats>(`/stats?days=${days}`)
  // The last figures stay in place, dimmed, while another period loads.
  const previous = useRef<Stats>(undefined)
  useEffect(() => {
    if (data) previous.current = data
  }, [data])
  const stats = data ?? previous.current
  const own = { drafts: useOwnCount('draft', staff.user_id), pending: useOwnCount('pending', admin ? null : staff.user_id) }

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <h1 className="text-4xl md:text-5xl">
          {greeting()}, {staff.full_name || staff.email}
        </h1>
        <div className="grid w-full grid-cols-2 gap-3 sm:flex sm:w-auto">
          <ButtonLink to="/admin/content/new?type=story" className="col-span-2">
            <Plus size={17} strokeWidth={2} aria-hidden="true" />
            Write an update
          </ButtonLink>
          <ButtonLink to="/admin/content/new?type=initiative" variant="outline">
            New initiative
          </ButtonLink>
          <ButtonLink to="/admin/media" variant="outline">
            Upload media
          </ButtonLink>
        </div>
      </header>

      {error && !stats ? (
        <Panel>
          <ErrorState error={error} retry={reload} />
        </Panel>
      ) : !stats ? (
        <KpiSkeleton count={admin ? 6 : 4} />
      ) : (
        <>
          <KpiGrid label="Where things stand" cards={nowCards(stats, admin, own)} />

          <section className="mt-14" aria-labelledby="period">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
              <h2 id="period" className="text-3xl">
                The last {days} days
              </h2>
              <PeriodFilter days={days} onChange={setDays} />
            </div>
            {error && (
              <p role="alert" className="mb-4 text-sm">
                These figures are for the last {stats.period.days} days. The new ones did not load: {error.message}
              </p>
            )}
            <div className={`transition-opacity ${data ? '' : 'opacity-60'}`}>
              <KpiGrid label={`The last ${stats.period.days} days`} cards={periodCards(stats, admin)} />
              <Panel className="mt-5">
                <Trends daily={stats.period.daily} />
              </Panel>
            </div>
          </section>
        </>
      )}

      <div className="mt-12 grid grid-cols-1 gap-12 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section>
          <div className="mb-4 flex items-end justify-between gap-4">
            <Heading>Recently changed</Heading>
            <Link to="/admin/content" className="inline-flex min-h-11 items-center text-sm font-medium underline decoration-accent underline-offset-4">
              All content
            </Link>
          </div>
          <Panel className="py-2! md:py-3!">
            <RecentContent />
          </Panel>
        </section>
        <section>
          <div className="mb-4 flex min-h-11 items-end">
            <Heading>Activity</Heading>
          </div>
          <RecentActivity />
        </section>
      </div>
    </>
  )
}
