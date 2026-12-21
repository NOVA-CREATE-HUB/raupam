import { useId, useState, type SyntheticEvent } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { Input } from '../../components/ui/Field'
import { embedUrl } from '../../lib/content'
import type { Media, Page } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { EmptyState, ErrorState, FilterSelect, SearchInput, Skeleton } from '../ui'
import { ALL_KINDS, filterMedia, foldersOf, KIND_NAMES, kindOf, type Kind } from './files'
import { MediaGrid } from './MediaGrid'
import { Preview } from './Preview'
import { Uploader } from './Uploader'
import { useUploads } from './useUploads'

interface MediaPickerProps {
  label: string
  value: string
  /** `media` is there when the file came from the library, so its alt text can be copied. */
  onChange: (url: string, media?: Media) => void
  kinds?: Kind[]
  hint?: string
  error?: string
}

/** Labelled field that shows the current file and lets staff choose or upload another. */
export function MediaPicker({ label, value, onChange, kinds = ALL_KINDS, hint, error }: MediaPickerProps) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const kind = (kindOf(value) ?? (embedUrl(value) ? 'video' : kinds[0])) || 'image'

  const choose = (url: string, media?: Media) => {
    setName(media?.title ?? '')
    onChange(url, media)
    setOpen(false)
  }

  return (
    <div role="group" aria-labelledby={id} aria-describedby={hint || error ? `${id}-note` : undefined} className="flex flex-col gap-2">
      <span id={id} className="text-sm font-semibold">
        {label}
      </span>
      <div className="flex flex-wrap items-center gap-4">
        {value && <Preview url={value} kind={kind} className="h-28 w-36 shrink-0 rounded-md border p-2" />}
        <div className="min-w-0">
          {value && <p className="max-w-[36ch] truncate text-sm text-muted">{name || value.split('/').pop() || value}</p>}
          <div className="flex flex-wrap gap-x-2">
            <Button variant="outline" className="mt-1" onClick={() => setOpen(true)} aria-label={`${value ? 'Replace' : 'Choose'} ${label.toLowerCase()}`}>
              {value ? 'Replace' : 'Choose a file'}
            </Button>
            {value && (
              <Button variant="quiet" className="mt-1" onClick={() => choose('')} aria-label={`Remove ${label.toLowerCase()}`}>
                Remove
              </Button>
            )}
          </div>
        </div>
      </div>
      {(error || hint) && (
        <p id={`${id}-note`} className={error ? 'border-l border-accent pl-3 text-sm font-medium' : 'text-sm text-muted'}>
          {error ?? hint}
        </p>
      )}
      {open && <Library label={label} value={value} kinds={kinds} onChoose={choose} onClose={() => setOpen(false)} />}
    </div>
  )
}

const stop = (event: SyntheticEvent) => event.stopPropagation()

interface LibraryProps {
  label: string
  value: string
  kinds: Kind[]
  onChoose: (url: string, media?: Media) => void
  onClose: () => void
}

/**
 * Drawn outside the page's own form, because forms cannot be nested. React still sends events
 * up to that form, so they are stopped here.
 */
function Library(props: LibraryProps) {
  return createPortal(
    <div onSubmit={stop} onClick={stop} onChange={stop} onBlur={stop} onKeyDown={stop}>
      <Dialog open onClose={props.onClose} title={`Choose: ${props.label.toLowerCase()}`} shape="wide">
        <LibraryContents {...props} />
      </Dialog>
    </div>,
    document.querySelector('.cms') ?? document.body,
  )
}

function LibraryContents({ value, kinds, onChoose }: LibraryProps) {
  const { data, error, loading, reload, setData } = useApi<Page<Media>>('/media')
  const [q, setQ] = useState('')
  const [folder, setFolder] = useState('')
  const [kind, setKind] = useState('')
  const uploads = useUploads({
    kinds,
    folder,
    onUploaded: (media, together) => {
      // One file means "use this one". Several are added to the library to choose from.
      if (together === 1) onChoose(media.url, media)
      else setData((page) => ({ items: [media, ...page.items], count: page.count + 1 }))
    },
  })
  const usable = data?.items.filter((item) => kinds.includes(item.kind)) ?? []
  const shown = filterMedia(usable, { q, kind, folder, kinds })
  const folders = foldersOf(usable)

  return (
    <div className="flex flex-col gap-6">
      <Uploader uploads={uploads} kinds={kinds} folder={folder} />
      <AddressForm initial={/^https:/.test(value) && !data?.items.some((item) => item.url === value) ? value : ''} kinds={kinds} onUse={onChoose} />

      {usable.length > 0 && (
        <div className="flex flex-wrap gap-3">
          <SearchInput value={q} onChange={setQ} label="Search the library" />
          {kinds.length > 1 && (
            <FilterSelect value={kind} onChange={setKind} label="Kind of file">
              <option value="">All kinds</option>
              {kinds.map((each) => (
                <option key={each} value={each}>
                  {KIND_NAMES[each].many}
                </option>
              ))}
            </FilterSelect>
          )}
          {folders.length > 1 && (
            <FilterSelect value={folder} onChange={setFolder} label="Folder">
              <option value="">All folders</option>
              {folders.map((each) => (
                <option key={each}>{each}</option>
              ))}
            </FilterSelect>
          )}
        </div>
      )}

      {error ? (
        <ErrorState error={error} retry={reload} />
      ) : loading ? (
        <Skeleton rows={4} />
      ) : shown.length ? (
        <MediaGrid items={shown} selectedUrl={value} verb="Use" onOpen={(media) => onChoose(media.url, media)} />
      ) : usable.length ? (
        <EmptyState title="No match">Try another word, or clear the filters.</EmptyState>
      ) : (
        <EmptyState title="Nothing here yet">Upload a file above and it will be used straight away.</EmptyState>
      )}
    </div>
  )
}

function AddressForm({ initial, kinds, onUse }: { initial: string; kinds: Kind[]; onUse: (url: string) => void }) {
  const [address, setAddress] = useState(initial)
  const [problem, setProblem] = useState('')
  const check = () => {
    const url = address.trim()
    if (!/^https:\/\/[^\s/]+\.[^\s]+$/.test(url)) return setProblem('Paste a full address that starts with https://')
    if (url.length > 1000) return setProblem('That address is too long.')
    onUse(url)
  }
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        check()
      }}
      className="flex flex-wrap items-start gap-3"
    >
      <div className="min-w-64 flex-1">
        <Input
          label="Or paste a web address"
          type="url"
          inputMode="url"
          placeholder="https://"
          value={address}
          error={problem}
          hint={kinds.includes('video') ? 'YouTube and Vimeo links work too.' : undefined}
          onChange={(event) => {
            setAddress(event.target.value)
            setProblem('')
          }}
        />
      </div>
      <Button type="submit" variant="outline" className="sm:mt-7" disabled={!address.trim()}>
        Use this address
      </Button>
    </form>
  )
}
