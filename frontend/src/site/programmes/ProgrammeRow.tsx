import { Link } from 'react-router-dom'
import type { ChapterLevel } from '../../../../backend/src/shared/kinds'
import { CHAPTER_LEVELS } from '../../../../backend/src/shared/kinds'
import { Reveal } from '../../components/Reveal'
import { formatEvent } from '../../lib/content'
import { useWords } from '../../lib/settings'
import type { ContentItem } from '../../lib/types'
import { useImageSizes, useNear } from '../GalleryImages'
import { SampleTag } from '../SectionParts'
import { detailsOf, pathOf } from '../work/data'

export const isLevel = (value: unknown): value is ChapterLevel => typeof value === 'string' && value in CHAPTER_LEVELS

/** The chapter level's name as worded in the CMS, or nothing. */
export function useLevelName() {
  const words = useWords()
  return (level: unknown) => (isLevel(level) ? words(`programmes.level_${level}` as const) : '')
}

/** One programme in a list: its name and summary, with its level and any date beside them. */
export function ProgrammeRow({ item, compact = false, heading = 'h3' }: { item: ContentItem; compact?: boolean; heading?: 'h2' | 'h3' }) {
  const words = useWords()
  const levelName = useLevelName()
  const level = levelName(detailsOf(item, 'initiative').level)
  const [ref, near] = useNear<HTMLLIElement>()
  const { ready, frameOf } = useImageSizes([item.image_url], near)
  const frame = frameOf(item.image_url)
  const Heading = heading
  return (
    <li ref={ref} className="border-t">
      <Reveal>
        <Link to={pathOf(item)} className={`group grid gap-x-12 gap-y-4 md:grid-cols-12 ${compact ? 'py-8 md:py-10' : 'py-10 md:py-14'}`}>
          <div className={frame ? 'md:col-span-7' : 'md:col-span-9'}>
            <Heading dir="auto" className={`leading-[1.02] text-balance ${compact ? 'text-3xl md:text-4xl' : 'text-4xl md:text-5xl xl:text-6xl'}`}>
              <span className="underline decoration-transparent decoration-1 underline-offset-[0.12em] transition-colors duration-500 group-hover:decoration-accent">{item.title}</span>
            </Heading>
            {item.summary && (
              <p dir="auto" className="mt-4 max-w-[56ch] text-lg leading-relaxed text-muted">
                {item.summary}
              </p>
            )}
            <p className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
              {level && (
                <span>
                  <span className="sr-only">{words('programmes.level')}: </span>
                  <span className="font-semibold">{level}</span>
                </span>
              )}
              {item.event_date && <span className="text-muted">{formatEvent(item.event_date, words)}</span>}
              {item.location && <span className="text-muted">{item.location}</span>}
              {item.is_sample && <SampleTag />}
            </p>
          </div>
          {frame && (
            <div className="overflow-hidden bg-line/60 max-md:order-first max-md:max-w-72 md:col-span-4 md:col-start-9" style={{ aspectRatio: `${frame.width} / ${frame.height}` }}>
              {near && ready && <img src={item.image_url} alt={item.image_alt} className="size-full object-cover transition-transform duration-1000 ease-out group-hover:scale-[1.025]" />}
            </div>
          )}
        </Link>
      </Reveal>
    </li>
  )
}
