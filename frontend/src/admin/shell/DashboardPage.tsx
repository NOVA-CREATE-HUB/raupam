import { Plus } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ButtonLink } from '../../components/ui/Button'
import { TYPE_NAMES } from '../../lib/content'
import type { Activity, ContentItem, Page, Stats } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { useStaff } from '../session'
import { ErrorState, Panel, Skeleton, StatusBadge } from '../ui'
import { Attention } from './Attention'
import { allows } from './navigation'
import { greeting, plural, timeAgo } from './time'
import { Deliveries, Trends } from './Trends'

const PERIODS = [7, 30, 90] as const

const Heading = ({ children }: { children: ReactNode }) => <h2 className="text-3xl">{children}</h2>

/** Current totals, each a way into the list it counts. */
function Totals({ stats, admin }: { stats: Stats; admin: boolean }) {
  const { content } = stats
  const figures = [
    [content.published, 'Published', '/admin/content?status=published'],
    [content.draft, content.draft === 1 ? 'Draft' : 'Drafts', '/admin/content?status=draft'],
    [content.pending, 'In review', '/admin/content?status=pending'],
    [content.scheduled, 'Scheduled', '/admin/content?status=scheduled'],
    [stats.media, stats.media === 1 ? 'Media file' : 'Media files', '/admin/media'],
    ...(admin ? ([[stats.subscribers, stats.subscribers === 1 ? 'Subscriber' : 'Subscribers', '/admin/subscribers']] as const) : []),
  ] as const
  return (
    <ul aria-label="Totals now" className="grid grid-cols-3 gap-y-5 sm:flex sm:flex-wrap sm:gap-x-12">
      {figures.map(([value, label, to]) => (
        <li key={label}>
          <Link to={to} className="group block min-h-11">
            <span className="block text-2xl leading-tight font-semibold">{value.toLocaleString('en-GB')}</span>
            <span className="text-sm text-muted decoration-accent underline-offset-4 group-hover:text-ink group-hover:underline">{label}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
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

      <Attention staff={staff} />

      <section className="mt-12" aria-labelledby="period">
        {error && !stats ? (
          <Panel>
            <ErrorState error={error} retry={reload} />
          </Panel>
        ) : !stats ? (
          <Skeleton rows={4} />
        ) : (
          <>
            <Totals stats={stats} admin={admin} />
            <div className="mt-12 mb-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 id="period" className="text-3xl">
                  The last {days} days
                </h2>
                <p className="mt-1 text-sm text-muted">{plural(stats.period.published, 'item')} published.</p>
              </div>
              <PeriodFilter days={days} onChange={setDays} />
            </div>
            {error && (
              <p role="alert" className="mb-4 text-sm">
                These figures are for the last {stats.period.days} days. The new ones did not load: {error.message}
              </p>
            )}
            <Panel className={`transition-opacity ${data ? '' : 'opacity-60'}`}>
              <div className={admin ? 'grid grid-cols-1 gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_19rem]' : ''}>
                <Trends daily={stats.period.daily} />
                {admin && <Deliveries email={stats.period.email} sms={stats.period.sms} />}
              </div>
            </Panel>
          </>
        )}
      </section>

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
