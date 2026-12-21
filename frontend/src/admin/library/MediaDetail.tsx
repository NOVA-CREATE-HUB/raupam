import { zodResolver } from '@hookform/resolvers/zod'
import { Copy, ExternalLink, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { Input, Textarea } from '../../components/ui/Field'
import { api } from '../../lib/api'
import { formatDateTime } from '../../lib/content'
import type { Media } from '../../lib/types'
import { useStaff } from '../session'
import { showServerErrors } from '../settings/formErrors'
import { ConfirmDialog } from '../ui'
import { fileName, formatSize, KIND_NAMES } from './files'
import { Notice } from './Notice'
import { Preview } from './Preview'

const schema = z.object({
  title: z.string().trim().min(1, 'Give the file a name people will recognise').max(160, 'Use 160 characters or fewer'),
  alt: z.string().trim().max(300, 'Use 300 characters or fewer'),
  credit: z.string().trim().max(160, 'Use 160 characters or fewer'),
  folder: z.string().trim().min(1, 'Name the folder').max(60, 'Use 60 characters or fewer'),
})
type Details = z.infer<typeof schema>

interface MediaDetailProps {
  media: Media
  folders: string[]
  onSaved: (media: Media) => void
  onDeleted: (media: Media) => void
  onClose: () => void
}

export function MediaDetail({ media, folders, onSaved, onDeleted, onClose }: MediaDetailProps) {
  const canEdit = useStaff().role !== 'editor'
  const address = new URL(media.url, location.origin).href
  const [copied, setCopied] = useState<'yes' | 'no'>()
  const [deleting, setDeleting] = useState(false)
  const [deleteProblem, setDeleteProblem] = useState('')

  const copy = () =>
    navigator.clipboard.writeText(address).then(
      () => setCopied('yes'),
      () => setCopied('no'),
    )

  const remove = async () => {
    try {
      await api.delete(`/media/${media.id}`)
      onDeleted(media)
    } catch (error) {
      setDeleteProblem((error as Error).message)
    }
  }

  const facts: [string, string][] = [
    ['File name', media.path],
    ['Kind', KIND_NAMES[media.kind].one],
    ...(media.width && media.height ? ([['Dimensions', `${media.width} × ${media.height} px`]] as [string, string][]) : []),
    ['Size', formatSize(media.size)],
    ['Uploaded', formatDateTime(media.created_at)],
  ]

  return (
    <Dialog open onClose={onClose} title={fileName(media)} shape="panel">
      <Preview url={media.url} kind={media.kind} alt={media.alt} playable className="h-72 w-full rounded-lg p-4 shadow-soft md:h-96" />

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={copy}>
          <Copy size={16} />
          {copied === 'yes' ? 'Copied' : 'Copy public address'}
        </Button>
        <a href={media.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 px-3 text-sm font-semibold underline decoration-line underline-offset-8 hover:decoration-accent">
          Open full size
          <ExternalLink size={15} />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </div>
      <p aria-live="polite" className={copied === 'no' ? 'mt-2 text-sm' : 'sr-only'}>
        {copied === 'yes' ? 'Address copied' : copied === 'no' ? `Your browser did not allow copying. The address is ${address}` : ''}
      </p>

      <dl className="mt-6 grid grid-cols-[7rem_1fr] gap-x-4 gap-y-2 text-sm">
        {facts.map(([term, value]) => (
          <div key={term} className="contents">
            <dt className="text-muted">{term}</dt>
            <dd className="break-all">{value}</dd>
          </div>
        ))}
      </dl>

      {canEdit ? (
        <>
          <DetailsForm media={media} folders={folders} onSaved={onSaved} />
          <div className="mt-8 border-t pt-4">
            <Button variant="quiet" className="-ml-3" onClick={() => setDeleting(true)}>
              <Trash2 size={16} />
              Delete this file
            </Button>
          </div>
        </>
      ) : (
        <dl className="mt-8 grid grid-cols-[7rem_1fr] gap-x-4 gap-y-2 border-t pt-6 text-sm">
          <dt className="text-muted">Alt text</dt>
          <dd>{media.alt || 'Not written yet'}</dd>
          <dt className="text-muted">Credit</dt>
          <dd>{media.credit || 'None'}</dd>
          <dt className="text-muted">Folder</dt>
          <dd>{media.folder}</dd>
        </dl>
      )}

      <ConfirmDialog
        open={deleting}
        title="Delete this file?"
        confirmLabel="Delete file"
        onConfirm={remove}
        onClose={() => {
          setDeleting(false)
          setDeleteProblem('')
        }}
      >
        <p>“{fileName(media)}” will be removed from the library and its public address will stop working. This cannot be undone.</p>
        {deleteProblem && (
          <div className="mt-4">
            <Notice kind="error">{deleteProblem}</Notice>
          </div>
        )}
      </ConfirmDialog>
    </Dialog>
  )
}

function DetailsForm({ media, folders, onSaved }: Pick<MediaDetailProps, 'media' | 'folders' | 'onSaved'>) {
  const listId = useId()
  const [result, setResult] = useState<{ kind: 'success' | 'error'; text: string }>()
  const { title, alt, credit, folder } = media
  const form = useForm<Details>({ resolver: zodResolver(schema), defaultValues: { title, alt, credit, folder } })
  const { register, formState } = form
  const { errors, isSubmitting, isDirty } = formState

  const save = form.handleSubmit(async (details) => {
    setResult(undefined)
    const sent = { ...form.getValues() }
    try {
      const saved = await api.put<Media>(`/media/${media.id}`, details)
      const now = { ...form.getValues() }
      form.reset({ title: saved.title, alt: saved.alt, credit: saved.credit, folder: saved.folder })
      // What was typed while it was being saved stays, and still needs saving.
      for (const key of Object.keys(now) as (keyof Details)[]) if (now[key] !== sent[key]) form.setValue(key, now[key], { shouldDirty: true })
      onSaved(saved)
      setResult({ kind: 'success', text: 'Details saved.' })
    } catch (error) {
      setResult({ kind: 'error', text: showServerErrors(error, form) })
    }
  })

  return (
    <form onSubmit={save} noValidate className="mt-8 flex flex-col gap-5 border-t pt-6">
      <Input label="Title" {...register('title')} error={errors.title?.message} />
      {media.kind !== 'document' && (
        <Textarea
          label="Alt text"
          rows={3}
          hint="Say what the picture shows, for people who cannot see it. It is copied in when the file is used."
          {...register('alt')}
          error={errors.alt?.message}
        />
      )}
      <Input label="Credit" hint="The artist or photographer, if known. For the team: the site does not show it." {...register('credit')} error={errors.credit?.message} />
      <Input label="Folder" list={listId} hint="Pick one, or type a new name to start a folder." {...register('folder')} error={errors.folder?.message} />
      <datalist id={listId}>
        {folders.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      {result && !(result.kind === 'success' && isDirty) && <Notice kind={result.kind}>{result.text}</Notice>}
      <Button type="submit" busy={isSubmitting} disabled={!isDirty} className="self-start">
        Save details
      </Button>
    </form>
  )
}
