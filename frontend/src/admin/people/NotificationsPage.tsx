import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../ui'
import { Broadcast } from './Broadcast'
import { oneOf } from './data'
import { DeliveryLog } from './DeliveryLog'
import { Tabs } from './Tabs'

export default function NotificationsPage() {
  const [params, setParams] = useSearchParams()
  const [sending, setSending] = useState(false)
  const channel = oneOf(params.get('channel'), ['email', 'sms'])
  const status = oneOf(params.get('status'), ['sent', 'simulated', 'failed', 'pending'])
  // A link that names a status or channel, such as the dashboard's, is about the log.
  const view = params.get('view') === 'log' || channel || status ? 'log' : 'send'

  const showLog = (filters: { channel: string; status: string }) =>
    setParams({ view: 'log', ...(filters.channel && { channel: filters.channel }), ...(filters.status && { status: filters.status }) })

  return (
    <>
      <PageHeader title="Notifications" description="Write to a group by email or SMS, and check what was delivered." />
      <div className="mb-6" inert={sending}>
        <Tabs
          label="Notifications"
          value={view}
          options={[
            { value: 'send', label: 'Send a message' },
            { value: 'log', label: 'Delivery log' },
          ]}
          onChange={(next) => setParams(next === 'log' ? { view: 'log' } : {})}
        />
      </div>
      {/* Kept in place while the log is open, so a half-written message is not lost. */}
      <div hidden={view !== 'send'}>
        <Broadcast onSending={setSending} onSeeLog={() => setParams({ view: 'log' })} />
      </div>
      {view === 'log' && <DeliveryLog channel={channel} status={status} onFilter={(change) => showLog({ channel, status, ...change })} />}
    </>
  )
}
