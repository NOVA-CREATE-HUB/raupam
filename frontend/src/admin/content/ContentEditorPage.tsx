import { useState } from 'react'
import { useLocation, useParams, useSearchParams } from 'react-router-dom'
import { ButtonLink } from '../../components/ui/Button'
import type { ContentItem } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { EmptyState, ErrorState, Skeleton } from '../ui'
import { Editor } from './editor/Editor'
import { TYPES } from './shared'

export default function ContentEditorPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { key: visit } = useLocation()
  // A first save gives new work its address. Remembering it keeps the same editor on screen, cursor and all.
  const [created, setCreated] = useState<{ id: string; visit: string }>()
  const fresh = id !== undefined && created?.id === id
  const { data, error, reload } = useApi<ContentItem>(id && !fresh ? `/admin/content/${id}` : null)

  if (error?.status === 404)
    return (
      <EmptyState title="This item is gone" action={<ButtonLink to="/admin/content">Back to content</ButtonLink>}>
        Somebody may have deleted it, or the address is wrong.
      </EmptyState>
    )
  if (error) return <ErrorState error={error} retry={reload} />
  if (id && !fresh) return data ? <Editor key={id} loaded={data} type={data.type} /> : <Skeleton rows={6} />
  return (
    <Editor
      key={`new:${fresh ? created.visit : visit}`}
      type={TYPES.find((name) => name === params.get('type')) ?? 'story'}
      onCreated={(item) => setCreated({ id: item.id, visit })}
    />
  )
}
