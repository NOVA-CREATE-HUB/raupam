import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Band } from '../../components/Cloth'
import { TYPE_NAMES } from '../../lib/content'
import type { ContentItem, Page, Profile, Submission } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { ErrorState, Panel, Skeleton } from '../ui'
import { allows } from './navigation'
import { timeAgo } from './time'

const SHOWN = 3

interface QueueProps {
  title: string
  count: number
  allHref: string
  children: ReactNode
}

/** One list of waiting things. Its heading carries the number, because that is what people look for first. */
function Queue({ title, count, allHref, children }: QueueProps) {
  return (
    <div className="min-w-0 flex-1">
      <h2 className="flex items-baseline gap-3 font-sans text-base font-semibold tracking-normal">
        <span className="text-4xl leading-none font-semibold tracking-tight">{count}</span>
        {title}
      </h2>
      <ul className="mt-4">{children}</ul>
      {count > SHOWN && (
        <Link to={allHref} className="mt-1 inline-flex min-h-11 items-center text-sm font-medium underline decoration-accent underline-offset-4">
          See all {count}
        </Link>
      )}
    </div>
  )
}

function Row({ to, title, detail, when }: { to: string; title: string; detail: string; when: string }) {
  return (
    <li className="border-t">
      <Link to={to} className="group block py-3">
        <span className="flex items-baseline justify-between gap-4">
          <span className="truncate font-medium decoration-accent underline-offset-4 group-hover:underline">{title}</span>
          <span className="shrink-0 text-sm text-muted">{when}</span>
        </span>
        <span className="block truncate text-sm text-muted">{detail}</span>
      </Link>
    </li>
  )
}

const Items = ({ items }: { items: ContentItem[] }) =>
  items.map((item) => (
    <Row
      key={item.id}
      to={`/admin/content/${item.id}`}
      title={item.title || 'Untitled'}
      detail={[TYPE_NAMES[item.type].one, item.author_name].filter(Boolean).join(' by ')}
      when={timeAgo(item.updated_at)}
    />
  ))

/** What needs a person today: messages and reviews for administrators, their own drafts for editors. */
export function Attention({ staff }: { staff: Profile }) {
  const admin = allows(staff.role, 'admin')
  const messages = useApi<Page<Submission>>(admin ? `/submissions?status=new&limit=${SHOWN}` : null)
  const review = useApi<Page<ContentItem>>(`/admin/content?status=pending&limit=${SHOWN}${admin ? '' : `&author=${staff.user_id}`}`)
  const drafts = useApi<Page<ContentItem>>(`/admin/content?status=draft&limit=${SHOWN}&author=${staff.user_id}`)

  const failed = [messages, review, drafts].find(({ error }) => error)
  if (failed?.error) {
    return (
      <Panel>
        <ErrorState error={failed.error} retry={failed.reload} />
      </Panel>
    )
  }
  if (messages.loading || review.loading || drafts.loading) {
    return (
      <Panel>
        <Skeleton rows={3} />
      </Panel>
    )
  }

  const queues = [
    messages.data?.count ? (
      <Queue key="messages" title={messages.data.count === 1 ? 'unread message' : 'unread messages'} count={messages.data.count} allHref="/admin/messages?status=new">
        {messages.data.items.map((message) => (
          <Row key={message.id} to="/admin/messages?status=new" title={message.full_name} detail={message.message} when={timeAgo(message.created_at)} />
        ))}
      </Queue>
    ) : null,
    review.data?.count ? (
      <Queue key="review" title={admin ? 'waiting for your approval' : 'of yours in review'} count={review.data.count} allHref="/admin/content?status=pending">
        <Items items={review.data.items} />
      </Queue>
    ) : null,
    drafts.data?.count ? (
      <Queue key="drafts" title={drafts.data.count === 1 ? 'draft of yours to finish' : 'drafts of yours to finish'} count={drafts.data.count} allHref="/admin/content?status=draft">
        <Items items={drafts.data.items} />
      </Queue>
    ) : null,
  ].filter(Boolean)

  if (queues.length === 0) {
    return (
      <Panel className="overflow-hidden">
        <h2 className="text-3xl">Nothing is waiting for you.</h2>
        <p className="mt-2 max-w-[56ch] text-muted">
          {admin ? 'Every message has been read and nothing needs approval. ' : 'You have no unfinished drafts and nothing in review. '}
          A good moment to write something new.
        </p>
        <Band className="-mx-5 mt-6 -mb-5 block w-[calc(100%+2.5rem)] md:-mx-7 md:-mb-7 md:w-[calc(100%+3.5rem)]" />
      </Panel>
    )
  }
  return (
    <Panel>
      <div className="flex flex-col gap-x-12 gap-y-9 lg:flex-row">{queues}</div>
    </Panel>
  )
}
