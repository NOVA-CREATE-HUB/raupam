import { useEffect, useState, type ReactNode } from 'react'
import { Link, Route, Routes, useParams, useSearchParams } from 'react-router-dom'
import { ButtonLink } from '../components/ui/Button'
import { formatDateTime } from '../lib/content'
import type { ContentItem, ContentStatus, ContentType } from '../lib/types'
import { useApi } from '../lib/useApi'
import { ItemView } from '../site/ItemView'
import { Document } from '../site/PageView'
import { SiteLayout } from '../site/SiteLayout'
import { PREVIEW_ITEM, PREVIEW_READY, type PreviewMessage } from './content/editor/previewChannel'

export default function PreviewPage() {
  const [params] = useSearchParams()
  return params.has('embed') && window.parent !== window ? <LivePreview /> : <SavedPreview />
}

/** What the public site draws each kind with, so that a preview is what visitors will get. */
const ON_SITE: Partial<Record<ContentType, (props: { item: ContentItem }) => ReactNode>> = {
  page: Document,
}

/** An item in the real public layout, whatever its status. */
function OnSite({ item }: { item: ContentItem }) {
  const View = ON_SITE[item.type] ?? ItemView
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route path="*" element={<View item={item} />} />
      </Route>
    </Routes>
  )
}

/** Inside the editor's preview frame: draws whatever the editor sends. */
function LivePreview() {
  const [item, setItem] = useState<ContentItem>()

  useEffect(() => {
    const onMessage = (event: MessageEvent<PreviewMessage>) => {
      if (event.origin !== window.location.origin || event.source !== window.parent || event.data?.kind !== PREVIEW_ITEM) return
      setItem(event.data.item)
      document.documentElement.classList.toggle('dark', event.data.dark)
    }
    // Following a link here would lose the preview.
    const onClick = (event: MouseEvent) => {
      if ((event.target as Element).closest('a')) event.preventDefault()
    }
    const onSubmit = (event: SubmitEvent) => {
      event.preventDefault()
      event.stopPropagation()
    }
    window.addEventListener('message', onMessage)
    window.addEventListener('click', onClick, { capture: true })
    window.addEventListener('submit', onSubmit, { capture: true })
    window.parent.postMessage(PREVIEW_READY, window.location.origin)
    return () => {
      window.removeEventListener('message', onMessage)
      window.removeEventListener('click', onClick, { capture: true })
      window.removeEventListener('submit', onSubmit, { capture: true })
    }
  }, [])

  return item ? <OnSite item={item} /> : <div className="min-h-dvh" aria-busy="true" />
}

const STATES: Record<ContentStatus, string> = {
  draft: 'This is a draft',
  pending: 'This is waiting for review',
  published: 'This is live on the site',
  scheduled: 'This is scheduled',
  archived: 'This is archived',
}

/** The last saved version, for signed-in staff to open or share with one another. */
function SavedPreview() {
  const { id = '' } = useParams()
  const { data: item, error, loading } = useApi<ContentItem>(`/admin/content/${id}`)

  useEffect(() => {
    if (item) document.title = `Preview: ${item.title}`
  }, [item])

  if (loading) return <div className="min-h-dvh" aria-busy="true" />
  if (!item) {
    const signedOut = error?.status === 401
    return (
      <main className="frame flex min-h-dvh flex-col items-start justify-center gap-6">
        <h1 className="text-5xl md:text-6xl">{signedOut ? 'Sign in to see this preview' : 'There is nothing to preview'}</h1>
        <p className="max-w-md text-muted">{signedOut ? 'Previews are for the team, because they show work that is not public yet.' : error?.message}</p>
        {signedOut ? (
          <ButtonLink to={`/admin/login?next=${encodeURIComponent(`/preview/${id}`)}`}>Sign in</ButtonLink>
        ) : (
          <ButtonLink to="/admin/content">Back to content</ButtonLink>
        )}
      </main>
    )
  }

  return (
    <>
      <OnSite item={item} />
      <aside aria-label="Preview" className="sticky bottom-0 z-50 flex flex-wrap items-center justify-between gap-x-8 gap-y-1 bg-ink px-5 py-2 text-sm text-bg md:px-10">
        <p>
          {STATES[item.status]}
          {item.status === 'scheduled' && item.scheduled_for && ` for ${formatDateTime(item.scheduled_for)}`}. {item.status !== 'published' && 'Only the team can see this page.'}
        </p>
        <Link to={`/admin/content/${item.id}`} className="inline-flex min-h-11 items-center font-semibold underline decoration-accent underline-offset-8">
          Back to the editor
        </Link>
      </aside>
    </>
  )
}
