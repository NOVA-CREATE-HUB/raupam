import { useSettings, useWords } from '../lib/settings'

/** In reading order. `place` is where the caption stands beside the picture when there is room. */
export const PARTS = [
  { id: 'figures', place: '@4xl:col-start-1 @4xl:row-start-1' },
  { id: 'cloth', place: '@4xl:col-start-3 @4xl:row-start-1' },
  { id: 'hands', place: '@4xl:col-start-1 @4xl:row-start-2' },
  { id: 'continent', place: '@4xl:col-start-3 @4xl:row-start-2' },
] as const

export type Part = (typeof PARTS)[number]['id']

export const nameStyle = 'font-display text-2xl leading-tight'
export const textStyle = 'mt-1.5 block text-pretty text-[0.9375rem] leading-relaxed text-muted dark:text-bg/75'

/** The emblem in one piece, with the same captions. */
export function EmblemStill({ className = '' }: { className?: string }) {
  const { brand } = useSettings().settings
  const words = useWords()
  return (
    <div className={`@container ${className}`}>
      <div className="grid gap-x-8 gap-y-8 py-8 @xl:py-12 @4xl:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_minmax(0,13rem)] @4xl:grid-rows-2">
        <img
          src="/images/derived/emblem-960.webp"
          alt={`The ${brand.name} emblem: two figures clasp hands in front of the African continent, inside a heart of woven cloth.`}
          width={960}
          height={756}
          loading="lazy"
          className="mx-auto h-auto w-full max-w-[60rem] @4xl:col-start-2 @4xl:row-span-2 @4xl:row-start-1 @4xl:px-[6%]"
        />
        <ul className="grid gap-x-8 @xl:grid-cols-2 @4xl:contents">
          {PARTS.map(({ id, place }) => (
            <li key={id} className={`border-t border-gold/60 py-3 wrap-anywhere @4xl:self-center @4xl:border-0 ${place}`}>
              <span className={nameStyle}>{words(`emblem.${id}_name`)}</span>
              {words(`emblem.${id}_text`) && <span className={textStyle}>{words(`emblem.${id}_text`)}</span>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
