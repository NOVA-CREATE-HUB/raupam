import { useSettings } from '../lib/settings'

/** The lettering is a mask, so it takes the text colour of whatever it sits in. */
const mask = (file: string) => ({ mask: `url(/images/derived/${file}.webp) left center / contain no-repeat` })

export function Wordmark({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`block aspect-[800/161] bg-current ${className}`} style={mask('wordmark')} />
}

/** The emblem. Its figures are nearly black, so on dark grounds the inverse takes its place, with ivory figures. */
export function Emblem({ width, className = '', alt = '' }: { width: 160 | 480; className?: string; alt?: string }) {
  const size = { alt, width, height: Math.round(width * 0.7875) }
  return (
    <span className={`block ${className}`}>
      <img src={`/images/derived/emblem-${width}.webp`} {...size} className="h-auto w-full dark:hidden" />
      {/* Only fetched where it shows. */}
      <img src={`/images/derived/emblem-inverse-${width}.webp`} {...size} loading="lazy" className="hidden h-auto w-full dark:block" />
    </span>
  )
}

/** The emblem and lettering, or an uploaded logo. `full` adds the full name and the strapline beside them where there is room: on a tablet, and on a wide screen. A phone or a small tablet has them under the header row. */
export function Logo({ full = false }: { full?: boolean }) {
  const { brand } = useSettings().settings
  return (
    <span className="flex items-center gap-3">
      {brand.logo_url ? (
        <img src={brand.logo_url} alt={brand.name} className="h-11 w-auto max-w-44 object-contain dark:bg-ink dark:p-1" />
      ) : (
        <>
          <Emblem width={160} className="w-13" />
          <Wordmark className="w-27 sm:w-31" />
          <span className="sr-only">{brand.name}</span>
        </>
      )}
      {full && brand.full_name && (
        <span className="hidden max-w-[12.5rem] border-l pl-3 text-xs leading-snug text-balance text-muted md:max-lg:block min-[87.5rem]:block">
          <span className={`font-medium ${brand.strapline ? 'line-clamp-2' : 'line-clamp-3'}`}>{brand.full_name}</span>
          {/* Two lines of each are the most the header holds. */}
          {brand.strapline && <span className="line-clamp-2">{brand.strapline}</span>}
        </span>
      )}
    </span>
  )
}
