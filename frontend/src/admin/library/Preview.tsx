import { FileText, Film, ImageOff } from 'lucide-react'
import { useState } from 'react'
import type { Kind } from './files'

interface PreviewProps {
  url: string
  kind: Kind
  alt?: string
  /** Shows video controls. Thumbnails stay still. */
  playable?: boolean
  className?: string
}

/** Artwork whole and on plain white in both themes, because a tinted wall changes how colours look. */
export function Preview({ url, kind, alt = '', playable, className = '' }: PreviewProps) {
  const [broken, setBroken] = useState('')
  const frame = `grid place-items-center overflow-hidden bg-white text-black/60 ${className}`

  if (kind === 'document')
    return (
      <div className={frame}>
        <FileText size={36} strokeWidth={1.25} />
      </div>
    )
  if (broken === url)
    return (
      <div className={`${frame} content-center gap-2 p-3 text-center text-xs`}>
        {kind === 'image' ? <ImageOff size={28} strokeWidth={1.25} /> : <Film size={28} strokeWidth={1.25} />}
        {kind === 'image' ? 'This image did not load' : 'No preview'}
      </div>
    )
  return (
    <div className={frame}>
      {kind === 'image' ? (
        <img src={url} alt={alt} loading="lazy" decoding="async" onError={() => setBroken(url)} className="size-full object-contain" />
      ) : (
        <video src={url} controls={playable} muted={!playable} preload="metadata" playsInline aria-label={alt || undefined} onError={() => setBroken(url)} className="size-full object-contain" />
      )}
    </div>
  )
}
