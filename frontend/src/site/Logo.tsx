import { useSettings } from '../lib/settings'

/** The lettering is a mask, so it takes the text colour of whatever it sits in. */
const mask = (file: string) => ({ mask: `url(/images/derived/${file}.webp) left center / contain no-repeat` })

export function Wordmark({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`block aspect-[800/161] bg-current ${className}`} style={mask('wordmark')} />
}

/** "Real African Union, The Pan-African Mandate" in the organisation's own lettering. */
export function LockupLettering({ className = '' }: { className?: string }) {
  return <span role="img" aria-label="Real African Union, The Pan-African Mandate" className={`block aspect-[1200/237] bg-current ${className}`} style={mask('lockup-text')} />
}

/**
 * The figures are nearly black, so on dark grounds the emblem stands on a linen plate.
 * The supplied file has white inside the heart; multiplying turns that into the ground colour.
 */
export function Emblem({ width, className = '', alt = '' }: { width: 160 | 480 | 960; className?: string; alt?: string }) {
  return (
    <span className={`isolate block bg-bg dark:bg-ink ${className}`}>
      <img src={`/images/derived/emblem-${width}.webp`} alt={alt} width={width} height={Math.round(width * 0.7875)} className="h-auto w-full mix-blend-multiply" />
    </span>
  )
}

export function Logo() {
  const { brand } = useSettings().settings
  if (brand.logo_url) return <img src={brand.logo_url} alt={brand.name} className="h-11 w-auto max-w-44 object-contain dark:bg-ink dark:p-1" />
  return (
    <span className="flex items-center gap-3">
      <Emblem width={160} className="w-13 dark:p-1" />
      <Wordmark className="w-27 sm:w-31" />
      <span className="sr-only">{brand.name}</span>
    </span>
  )
}
