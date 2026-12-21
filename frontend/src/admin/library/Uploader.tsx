import { Check, Loader, TriangleAlert, Upload as UploadIcon, X } from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { acceptOf, formatNames, formatSize, type Kind } from './files'
import type { Upload, Uploads } from './useUploads'

const STATES: Record<Upload['state'], string> = {
  waiting: 'Waiting',
  sending: 'Uploading',
  done: 'Uploaded',
  failed: 'Not uploaded',
}

export function Uploader({ uploads, kinds, folder, multiple = true }: { uploads: Uploads; kinds: Kind[]; folder?: string; multiple?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)

  const drop = (event: DragEvent) => {
    event.preventDefault()
    setOver(false)
    const files = [...event.dataTransfer.files]
    if (files.length) void uploads.add(multiple ? files : files.slice(0, 1))
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        onDragOver={(event) => {
          event.preventDefault()
          setOver(true)
        }}
        onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as Node | null) && setOver(false)}
        onDrop={drop}
        className={`flex flex-wrap items-center gap-x-6 gap-y-4 rounded-lg border border-dashed p-5 transition-colors ${over ? 'border-ink bg-line' : 'border-muted/50'}`}
      >
        <Button onClick={() => input.current?.click()} variant="outline">
          <UploadIcon size={16} />
          {multiple ? 'Upload files' : 'Upload a file'}
        </Button>
        <p className="min-w-56 flex-1 text-sm">
          {over ? 'Let go to upload.' : <span className="font-medium max-md:hidden">Or drop {multiple ? 'files' : 'a file'} here. </span>}
          <span className="text-muted">
            {formatNames(kinds)}, up to 25 MB{multiple ? ' each' : ''}.{folder && ` Saved in “${folder}”.`}
          </span>
        </p>
        <input
          ref={input}
          type="file"
          multiple={multiple}
          accept={acceptOf(kinds)}
          className="sr-only"
          tabIndex={-1}
          aria-label="Files to upload"
          onChange={(event) => {
            void uploads.add([...(event.target.files ?? [])])
            // Lets the same file be chosen again after a failure.
            event.target.value = ''
          }}
        />
      </div>

      {uploads.uploads.length > 0 && (
        <ul aria-live="polite" className="divide-y divide-line rounded-lg bg-surface px-5 shadow-soft">
          {uploads.uploads.map((upload) => (
            <li key={upload.id} className="flex items-center gap-4 py-2 text-sm">
              {upload.state === 'done' ? (
                <Check size={18} className="shrink-0 text-good" />
              ) : upload.state === 'failed' ? (
                <TriangleAlert size={18} className="shrink-0 text-accent" />
              ) : (
                <Loader size={18} className={`shrink-0 text-muted ${upload.state === 'sending' ? 'animate-spin' : ''}`} />
              )}
              <div className="min-w-0 flex-1 py-1">
                <p className="truncate font-medium">{upload.file.name}</p>
                <p className="text-muted">{upload.problem ?? `${STATES[upload.state]}, ${formatSize(upload.file.size)}`}</p>
              </div>
              {upload.canRetry && upload.state === 'failed' && (
                <Button variant="quiet" onClick={() => uploads.retry(upload)}>
                  Try again
                </Button>
              )}
              {(upload.state === 'failed' || upload.state === 'done') && (
                <button type="button" onClick={() => uploads.dismiss(upload.id)} aria-label={`Clear ${upload.file.name} from this list`} className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-line">
                  <X size={16} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
