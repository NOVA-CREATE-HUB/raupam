import { Archive, ArchiveRestore, ArrowLeft, Check, MailOpen, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { api } from '../../lib/api'
import { formatDateTime } from '../../lib/content'
import { useToast } from '../../lib/toast'
import type { Submission, SubmissionStatus } from '../../lib/types'
import { ConfirmDialog, StatusBadge } from '../ui'
import type { Draft } from './outgoing'
import { isMinor, PathwayDetailsBlock, PathwayTag, pathwayOf, usePathwayNames } from './pathway'
import { Reply } from './Reply'

interface MessageDetailProps {
  message: Submission
  drafts: RefObject<Map<string, Draft>>
  setStatus: (message: Submission, status: SubmissionStatus) => Promise<boolean>
  onClose: () => void
  /** The message left this view: marked unread, archived, restored or deleted. */
  onGone: () => void
}

const action = 'inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-medium hover:bg-line'
const link = 'inline-flex min-h-11 items-center underline decoration-line underline-offset-4 hover:decoration-accent'

export function MessageDetail({ message, drafts, setStatus, onClose, onGone }: MessageDetailProps) {
  const toast = useToast()
  const heading = useRef<HTMLHeadingElement>(null)
  const [deleting, setDeleting] = useState(false)
  const { id, full_name, email, phone, status } = message
  const pathway = pathwayOf(message)
  const names = usePathwayNames()

  // On a phone the list is replaced by this view, so the reading position has to move with it.
  useEffect(() => {
    if (matchMedia('(min-width: 64rem)').matches) return
    window.scrollTo(0, 0)
    heading.current?.focus()
  }, [id])

  const move = async (next: SubmissionStatus, done: string) => {
    if (!(await setStatus(message, next))) return
    toast(done)
    onGone()
  }

  const remove = async () => {
    try {
      await api.delete(`/submissions/${id}`)
      drafts.current.delete(id)
      toast(`Deleted the message from ${full_name}.`)
      onGone()
    } catch (error) {
      setDeleting(false)
      toast((error as Error).message, 'error')
    }
  }

  return (
    <article aria-label={`Message from ${full_name}`}>
      <div className="-mx-3 mb-5 flex flex-wrap items-center">
        <div className="w-full lg:hidden">
          <button type="button" onClick={onClose} className={action}>
            <ArrowLeft size={17} />
            All messages
          </button>
        </div>
        {status === 'archived' ? (
          <button type="button" className={action} onClick={() => move('reviewed', 'Moved back to the inbox.')}>
            <ArchiveRestore size={17} />
            Move to inbox
          </button>
        ) : (
          <>
            <button type="button" className={action} onClick={() => move('new', 'Marked as unread.')}>
              <MailOpen size={17} />
              Mark unread
            </button>
            {status !== 'contacted' && (
              <button type="button" className={action} onClick={async () => (await setStatus(message, 'contacted')) && toast('Marked as contacted.')}>
                <Check size={17} />
                Mark contacted
              </button>
            )}
            <button type="button" className={action} onClick={() => move('archived', 'Archived. You can find it under Archived.')}>
              <Archive size={17} />
              Archive
            </button>
          </>
        )}
        <button type="button" className={action} onClick={() => setDeleting(true)}>
          <Trash2 size={17} />
          Delete
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 ref={heading} tabIndex={-1} className="min-w-0 text-3xl break-words outline-none md:text-4xl">
          {full_name}
        </h2>
        <StatusBadge status={status} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
        <PathwayTag message={message} />
        <span>{formatDateTime(message.created_at)}</span>
      </div>
      {pathway && <p className="mt-1 text-sm text-muted">{names[pathway].full}</p>}

      <PathwayDetailsBlock message={message} />

      <p className="mt-6 max-w-[68ch] break-words whitespace-pre-wrap">{message.message}</p>

      <dl className="mt-8 grid grid-cols-[6.5rem_1fr] items-center gap-x-4 gap-y-1 border-t pt-4 text-sm">
        <dt className="text-muted">Email</dt>
        <dd>
          <a href={`mailto:${email}`} className={`break-all ${link}`}>
            {email}
          </a>
        </dd>
        <dt className="text-muted">Phone</dt>
        <dd>
          {phone ? (
            <a href={`tel:${phone}`} className={link}>
              {phone}
            </a>
          ) : (
            'Not given'
          )}
        </dd>
        <dt className="text-muted">SMS consent</dt>
        <dd>{message.sms_consent ? 'Yes, they agreed to texts' : isMinor(message) ? 'No (under 18: not offered)' : 'No'}</dd>
        <dt className="text-muted">Thank-you note</dt>
        <dd>
          Email {message.email_sent ? 'sent' : 'not sent'}
          {phone && `, SMS ${message.sms_sent ? 'sent' : 'not sent'}`}
        </dd>
      </dl>

      <div className="mt-8 border-t pt-8">
        <Reply message={message} drafts={drafts} onReplied={() => void setStatus(message, 'contacted')} />
      </div>

      <ConfirmDialog open={deleting} title="Delete this message?" confirmLabel="Delete message" onConfirm={remove} onClose={() => setDeleting(false)}>
        <p>The message from {full_name} and their contact details will be removed for good. To keep it out of the inbox without losing it, archive it instead.</p>
      </ConfirmDialog>
    </article>
  )
}
