import { useSettings } from '../../lib/settings'
import { SmsCount } from './SmsCount'
import type { Channel } from './useSender'

/** What the person receiving it will see. Follows the layout in backend/src/services/templates.ts. */
export function MessagePreview({ channel, subject, message }: { channel: Channel; subject: string; message: string }) {
  const { brand } = useSettings().settings
  if (channel === 'sms')
    return (
      <div className="flex flex-col gap-2">
        <p className="max-w-[20rem] self-start rounded-lg bg-neutral-fill px-4 py-3 text-sm break-words whitespace-pre-wrap text-neutral">{message || 'Your text will appear here.'}</p>
        <p className="text-xs text-muted">
          <SmsCount message={message} />
        </p>
      </div>
    )
  return (
    <div>
      <p className="font-semibold break-words">{subject || 'No subject yet'}</p>
      <div className="mt-4 rounded-md bg-bg text-sm">
        <p className="border-b px-5 py-4 font-display text-2xl">{brand.name}</p>
        <div className="flex max-h-96 flex-col gap-4 overflow-y-auto px-5 py-6 break-words">
          {(message || 'Your message will appear here.').split(/\n{2,}/).map((paragraph, i) => (
            <p key={i} className="whitespace-pre-wrap">
              {paragraph}
            </p>
          ))}
        </div>
        <p className="border-t px-5 py-4 text-xs text-muted">{[brand.full_name, brand.strapline].filter(Boolean).join(', ')}</p>
      </div>
    </div>
  )
}
