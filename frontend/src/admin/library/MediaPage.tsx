import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { useToast } from '../../lib/toast'
import type { Media, Page } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { EmptyState, ErrorState, FilterSelect, PageHeader, SearchInput, Skeleton } from '../ui'
import { ALL_KINDS, fileName, filterMedia, foldersOf, KIND_NAMES } from './files'
import { MediaDetail } from './MediaDetail'
import { MediaGrid } from './MediaGrid'
import { Uploader } from './Uploader'
import { useUploads } from './useUploads'

export default function MediaPage() {
  const toast = useToast()
  const { data, error, loading, reload, setData } = useApi<Page<Media>>('/media')
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const [folder, setFolder] = useState('')
  const [open, setOpen] = useState<Media>()
  const uploads = useUploads({
    kinds: ALL_KINDS,
    folder,
    onUploaded: (media) => setData((page) => ({ items: [media, ...page.items], count: page.count + 1 })),
  })

  const items = data?.items ?? []
  const folders = foldersOf(items)
  const shown = filterMedia(items, { q, kind, folder, kinds: ALL_KINDS })
  const clear = () => {
    setQ('')
    setKind('')
    setFolder('')
  }

  return (
    <>
      <PageHeader title="Media" description="Artwork, photographs, films and documents. Shown whole on plain white, so colours can be judged." />
      <div className="flex flex-col gap-6">
        <Uploader uploads={uploads} kinds={ALL_KINDS} folder={folder} />

        {items.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput value={q} onChange={setQ} label="Search the library" />
            <FilterSelect value={kind} onChange={setKind} label="Kind of file">
              <option value="">All kinds</option>
              {ALL_KINDS.map((each) => (
                <option key={each} value={each}>
                  {KIND_NAMES[each].many}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect value={folder} onChange={setFolder} label="Folder">
              <option value="">All folders</option>
              {folders.map((each) => (
                <option key={each}>{each}</option>
              ))}
            </FilterSelect>
            <p aria-live="polite" className="text-sm text-muted">
              {shown.length} {shown.length === 1 ? 'file' : 'files'}
            </p>
          </div>
        )}

        {error ? (
          <ErrorState error={error} retry={reload} />
        ) : loading ? (
          <Skeleton rows={6} />
        ) : shown.length ? (
          <MediaGrid items={shown} verb="Open" onOpen={setOpen} />
        ) : items.length ? (
          <EmptyState title="No match" action={<Button variant="outline" onClick={clear}>Clear filters</Button>}>
            No file fits that search.
          </EmptyState>
        ) : (
          <EmptyState title="The library is empty">Upload the first file above. It can then be used on any page, programme, publication or library item.</EmptyState>
        )}
      </div>

      {open && (
        <MediaDetail
          key={open.id}
          media={open}
          folders={folders}
          onSaved={(saved) => {
            // The panel may have been closed, or moved to another file, while this was saving.
            setOpen((now) => (now?.id === saved.id ? saved : now))
            setData((page) => ({ ...page, items: page.items.map((item) => (item.id === saved.id ? saved : item)) }))
          }}
          onDeleted={(gone) => {
            setOpen(undefined)
            setData((page) => ({ items: page.items.filter((item) => item.id !== gone.id), count: page.count - 1 }))
            toast(`Deleted “${fileName(gone)}”.`)
          }}
          onClose={() => setOpen(undefined)}
        />
      )}
    </>
  )
}
