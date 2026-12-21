import { Mail } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { CHAPTER_LEVELS, type ChapterDetails } from '../../../../backend/src/shared/kinds'
import { Button } from '../../components/ui/Button'
import { Select } from '../../components/ui/Field'
import { useSettings, useWords } from '../../lib/settings'
import type { ContentItem, Page } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { useLevelName } from '../programmes/ProgrammeRow'
import { SampleTag } from '../SectionParts'

type Level = ChapterDetails['level']
const LEVELS = (Object.keys(CHAPTER_LEVELS) as (keyof typeof CHAPTER_LEVELS)[]).filter((key): key is Level => key !== 'continental')

const detailsOf = (item: ContentItem) => item.details as Partial<ChapterDetails>

/** Published chapters, which visitors can narrow by level and country. */
export function ChapterFinder() {
  const words = useWords()
  const levelName = useLevelName()
  const { chapters_empty } = useSettings().settings.join
  const ids = useId()
  const { data, error, loading, reload } = useApi<Page<ContentItem>>('/content?type=chapter&limit=200')
  const [level, setLevel] = useState<Level | ''>('')
  const [country, setCountry] = useState('')

  const all = useMemo(() => data?.items ?? [], [data])
  const countries = useMemo(
    () => [...new Set(all.map((item) => detailsOf(item).country?.trim()).filter((name): name is string => Boolean(name)))].sort((a, b) => a.localeCompare(b)),
    [all],
  )
  const shown = all.filter((item) => (!level || detailsOf(item).level === level) && (!country || detailsOf(item).country?.trim() === country))
  const filtering = all.length > 1

  return (
    <section id="chapters" aria-labelledby={`${ids}-heading`} className="border-t">
      <div className="frame py-16 md:py-24">
        <div className="grid gap-x-16 gap-y-6 lg:grid-cols-2 lg:items-end xl:gap-x-24">
          <h2 id={`${ids}-heading`} className="text-4xl wrap-anywhere md:text-6xl">
            {words('join.chapters_heading')}
          </h2>
          {words('join.chapters_intro') && <p className="max-w-[52ch] text-lg text-muted">{words('join.chapters_intro')}</p>}
        </div>

        {loading ? (
          <div role="status" aria-label="Loading" className="mt-12 grid animate-pulse gap-px sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-40 bg-line/60" />
            ))}
          </div>
        ) : error ? (
          <div role="alert" className="mt-12 flex flex-col items-start gap-4">
            <p className="text-lg">{error.message}</p>
            <Button variant="outline" onClick={reload}>
              {words('home.retry')}
            </Button>
          </div>
        ) : all.length === 0 ? (
          <p className="mt-12 max-w-3xl font-display text-3xl leading-tight md:text-4xl">{chapters_empty || 'Chapters will be listed here as they register.'}</p>
        ) : (
          <>
            {filtering && (
              <div className="mt-12 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
                <fieldset>
                  <legend className="text-sm font-semibold">{words('join.chapters_level')}</legend>
                  <div className="mt-2 flex flex-wrap gap-y-1">
                    {[{ key: '' as const, label: words('join.chapters_all') }, ...LEVELS.map((key) => ({ key, label: levelName(key) }))].map(({ key, label }) => {
                      const count = key ? all.filter((item) => detailsOf(item).level === key).length : all.length
                      return (
                        <button
                          key={key || 'all'}
                          type="button"
                          aria-pressed={level === key}
                          onClick={() => setLevel(key)}
                          className="group flex min-h-11 items-center gap-2 px-4 py-2 text-sm font-semibold transition-colors duration-300 aria-pressed:bg-button aria-pressed:text-on-button"
                        >
                          <span className="underline decoration-transparent underline-offset-8 transition-colors duration-300 group-hover:decoration-accent group-aria-pressed:decoration-transparent">
                            {label}
                          </span>
                          <span className="font-normal tabular-nums text-muted group-aria-pressed:text-on-button">
                            <span className="sr-only">, </span>
                            {count}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </fieldset>
                {countries.length > 1 && (
                  <div className="w-full md:w-72">
                    <Select label={words('join.chapters_country')} value={country} onChange={(event) => setCountry(event.target.value)}>
                      <option value="">{words('join.chapters_any_country')}</option>
                      {countries.map((name) => (
                        <option key={name}>{name}</option>
                      ))}
                    </Select>
                  </div>
                )}
              </div>
            )}

            <p className="sr-only" role="status">
              {shown.length} {shown.length === 1 ? 'chapter' : 'chapters'}
            </p>

            {shown.length ? (
              <ul className="mt-10 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3 xl:gap-x-16">
                {shown.map((item) => (
                  <Chapter key={item.id} item={item} />
                ))}
              </ul>
            ) : (
              <div className="mt-10 border-t pt-10">
                <p className="font-display text-3xl leading-tight">{words('join.chapters_none_match')}</p>
                <button
                  type="button"
                  onClick={() => {
                    setLevel('')
                    setCountry('')
                  }}
                  className="mt-4 inline-flex min-h-11 items-center underline decoration-accent underline-offset-8"
                >
                  {words('join.chapters_show_all')}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}

function Chapter({ item }: { item: ContentItem }) {
  const words = useWords()
  const levelName = useLevelName()
  const { level, country, contact_email } = detailsOf(item)
  const facts = [levelName(level), country].filter(Boolean)
  return (
    <li id={item.slug} className="flex scroll-mt-28 flex-col gap-3 border-t pt-6 pb-10">
      {facts.length > 0 && <p className="text-sm font-semibold text-muted">{facts.join(' · ')}</p>}
      <h3 dir="auto" className="text-3xl leading-tight wrap-anywhere">
        {item.title}
      </h3>
      {item.summary && (
        <p dir="auto" className="text-muted">
          {item.summary}
        </p>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-2">
        {contact_email && (
          <a
            href={`mailto:${contact_email}`}
            className="inline-flex min-h-11 items-center gap-2 break-all underline decoration-line underline-offset-8 transition-colors duration-300 hover:decoration-accent"
          >
            <Mail size={16} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-accent" />
            <span className="sr-only">{words('join.chapters_contact')}: </span>
            {contact_email}
          </a>
        )}
        {item.is_sample && <SampleTag />}
      </div>
    </li>
  )
}
