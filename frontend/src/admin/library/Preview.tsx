import { FileText, Film, ImageOff } from 'lucide-react'
import { useState } from 'react'
import { kindOf, type Kind } from './files'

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
  const frame = `overflow-hidden bg-white text-black/60 ${className}`
  const centred = `${frame} grid place-items-center`

  if (kind === 'document')
    return (
      <div className={centred}>
        <FileText size={36} strokeWidth={1.25} />
      </div>
    )
  // A YouTube, Vimeo or web page address is not a film the browser can open.
  if (broken === url || (kind === 'video' && !kindOf(url)))
    return (
      <div className={`${centred} content-center gap-2 p-3 text-center text-xs`}>
        {kind === 'image' ? <ImageOff size={28} strokeWidth={1.25} /> : <Film size={28} strokeWidth={1.25} />}
        {kind === 'image' ? 'This image did not load' : 'No preview'}
      </div>
    )
  return (
    <div className={frame}>
      {kind === 'image' ? (
        <img src={url} alt={alt} loading="lazy" decoding="async" onError={() => setBroken(url)} className="block size-full object-contain" />
      ) : (
        <video src={url} controls={playable} muted={!playable} preload="metadata" playsInline aria-label={alt || undefined} onError={() => setBroken(url)} className="block size-full object-contain" />
      )}
    </div>
  )
}
