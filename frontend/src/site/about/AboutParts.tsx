import { ArrowRight } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { Markdown } from '../../components/Markdown'
import { useSettings, useWords } from '../../lib/settings'
import type { Leader, Settings } from '../../lib/types'
import { List } from '../home/parts'
import { SiteTextLink } from '../SiteTextLink'

type Story = Settings['story']

/** One part of the page: its heading on the left on wide screens, the matter on the right. */
export function AboutPart({ id, title, intro, wide, children }: { id: string; title: string; intro?: string; wide?: boolean; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t py-20 lg:py-28">
      <div className={`frame max-w-none ${wide ? '' : 'grid gap-x-10 gap-y-10 lg:grid-cols-12'}`}>
        <div className={wide ? 'grid gap-x-10 gap-y-5 lg:grid-cols-12 lg:items-end' : 'lg:col-span-4'}>
          <h2 id={`${id}-title`} className={`text-[clamp(2.5rem,4.6vw,5rem)] leading-[0.95] ${wide ? 'lg:col-span-7' : ''}`}>
            {title}
          </h2>
          {intro && <p className={`max-w-sm text-lg text-muted ${wide ? 'lg:col-span-4 lg:col-start-9 lg:pb-2' : 'mt-5'}`}>{intro}</p>}
        </div>
        <div className={wide ? 'mt-12 lg:mt-16' : 'lg:col-span-8'}>{children}</div>
      </div>
    </section>
  )
}

export function Mandate({ story }: { story: Story }) {
  const words = useWords()
  const { brand } = useSettings().settings
  // Keeps the short name whole: a narrow column would otherwise break it at its hyphen.
  const link = words('about.constitution_link')
  if (!story.intro && !story.roles.length && !link) return null
  const intro = brand.name.includes('-') ? story.intro.replaceAll(brand.name, brand.name.replaceAll('-', '-\u2060')) : story.intro
  return (
    <AboutPart id="mandate" title={words('about.mandate_heading')}>
      {intro && <Markdown className="max-w-[40rem] text-lg leading-[1.75] [&>p:first-child]:font-display [&>p:first-child]:text-[clamp(1.6rem,2.4vw,2.25rem)] [&>p:first-child]:leading-[1.2]">{intro}</Markdown>}
      {story.roles.length > 0 && (
        <div className="mt-12">
          {words('about.roles_lead') && <p className="mb-5 text-sm font-semibold text-muted">{words('about.roles_lead')}</p>}
          <ul className="grid gap-px overflow-clip border-t pb-px sm:grid-cols-2">
            {story.roles.map((role, index) => (
              <li key={index} className="py-6 shadow-[0_0_0_1px_var(--line)] sm:px-6 sm:py-8 sm:odd:pl-0">
                <p className="font-display text-[1.65rem] leading-[1.15] text-balance">{role}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {link && (
        <SiteTextLink to={words('footer.constitution_path')} className="mt-8">
          {link}
        </SiteTextLink>
      )}
    </AboutPart>
  )
}

export function Shift({ shift }: { shift: Story['shift'] }) {
  const words = useWords()
  if (!shift.length) return null
  return (
    <AboutPart id="shift" title={words('about.shift_heading')}>
      <div aria-hidden="true" className="grid grid-cols-[minmax(0,4fr)_2.5rem_minmax(0,6fr)] pb-3 text-sm font-semibold text-muted max-sm:hidden">
        <span>{words('about.shift_from')}</span>
        <span />
        <span>{words('about.shift_to')}</span>
      </div>
      <ul className="border-b">
        {shift.map(({ from, to }, index) => (
          <li key={index} className="grid grid-cols-[1.75rem_1fr] items-baseline gap-x-3 gap-y-1 parted py-5 sm:grid-cols-[minmax(0,4fr)_2.5rem_minmax(0,6fr)] sm:gap-x-0 sm:py-6">
            <p className="text-lg text-muted max-sm:col-span-2">
              <span className="sr-only">{words('about.shift_from')}: </span>
              {from}
            </p>
            <ArrowRight size={20} strokeWidth={1.5} aria-hidden="true" className="translate-y-0.5 text-accent" />
            <p className="font-display text-[1.75rem] leading-tight">
              <span className="sr-only">{words('about.shift_to')}: </span>
              {to}
            </p>
          </li>
        ))}
      </ul>
    </AboutPart>
  )
}

/** The three layers as a stepped cross-section: the council narrowest at the top, the chapters widest at the base. */
export function Structure({ structure }: { structure: Story['structure'] }) {
  const words = useWords()
  if (!structure.length) return null
  const steps = structure.length - 1
  return (
    <AboutPart id="structure" title={words('about.structure_heading')} intro={words('about.structure_intro')} wide>
      <ol className="grid gap-3">
        {structure.map(({ name, role, horizon, organs }, index) => (
          <li
              key={name + index}
              style={{ '--inset': `${steps ? ((steps - index) / steps) * 9 : 0}%` } as CSSProperties}
              className="grid gap-x-10 gap-y-5 border border-line bg-surface p-6 sm:p-8 lg:mx-(--inset) lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)_minmax(0,5fr)]"
            >
              <div>
                <h3 className="text-[clamp(1.9rem,2.6vw,2.6rem)] leading-none">{name}</h3>
                {role && <p className="mt-3 text-lg">{role}</p>}
              </div>
              {horizon && (
                <p className="lg:border-l lg:pl-8">
                  <span className="block text-sm font-semibold text-muted">{words('about.horizon_label')}</span>
                  <span className="mt-1 block font-display text-2xl leading-tight">{horizon}</span>
                </p>
              )}
              {organs.length > 0 && (
                <div className="lg:border-l lg:pl-8">
                  <h4 className="text-sm font-semibold text-muted">{words('about.organs_label')}</h4>
                  <List items={organs} className="mt-2 text-[0.9375rem]" />
                </div>
              )}
            </li>
        ))}
      </ol>
    </AboutPart>
  )
}

/**
 * Five stages that climb from left to right on wide screens, and run down a rail on a phone. The supports
 * span every stage, so they sit under the whole climb.
 */
export function Pipeline({ pipeline, supports }: { pipeline: Story['pipeline']; supports: string[] }) {
  const words = useWords()
  if (!pipeline.length) return null
  const last = pipeline.length - 1
  return (
    <AboutPart id="pipeline" title={words('about.pipeline_heading')} intro={words('about.pipeline_intro')} wide>
      <ol className="relative max-lg:ml-1.5 max-lg:border-l lg:grid lg:auto-cols-fr lg:grid-flow-col lg:items-end">
          {pipeline.map(({ name, ages, body }, index) => (
            <li
              key={name + index}
              style={{ '--rise': `${(last - index) * 2.75}rem` } as CSSProperties}
              className="relative pb-10 pl-8 last:pb-0 lg:mt-(--rise) lg:border-t-2 lg:border-l lg:border-t-ink lg:pt-6 lg:pr-6 lg:pb-0 lg:pl-6 lg:first:border-l-0 lg:first:pl-0"
            >
              <span aria-hidden="true" className="absolute top-1.5 -left-[6.5px] size-3 rotate-45 bg-accent lg:-top-[7px] lg:left-auto lg:right-0 lg:hidden" />
              <p className="text-sm font-semibold text-accent">{words('about.stage_label', { number: index + 1 })}</p>
              <h3 className="mt-2 text-[clamp(1.75rem,2.1vw,2.1rem)] leading-[1.05]">{name}</h3>
              {ages && (
                <p className="mt-4">
                  <span className="sr-only">{words('about.ages_label')}: </span>
                  <span className="font-display text-4xl leading-none font-medium tabular-nums lining-nums">{ages}</span>
                </p>
              )}
              {body && <p className="mt-4 text-[0.9375rem] leading-relaxed text-muted">{body}</p>}
            </li>
          ))}
      </ol>
      {supports.length > 0 && (
        <div className="mt-14 border-t-2 border-gold pt-6 lg:mt-16">
          <h3 className="font-sans text-sm font-semibold text-muted">{words('about.supports_heading')}</h3>
          <ul className="mt-4 grid gap-x-10 gap-y-4 md:grid-cols-3">
            {supports.map((support, index) => (
              <li key={index} className="font-display text-2xl leading-snug">
                {support}
              </li>
            ))}
          </ul>
        </div>
      )}
    </AboutPart>
  )
}

export function Safeguards({ safeguards }: { safeguards: string[] }) {
  const words = useWords()
  if (!safeguards.length) return null
  return (
    <AboutPart id="safeguards" title={words('about.safeguards_heading')}>
      <ul className="border-b">
        {safeguards.map((safeguard, index) => (
          <li key={index} className="flex items-baseline gap-5 parted py-5">
            <span aria-hidden="true" className="size-2 shrink-0 -translate-y-1 rotate-45 border border-accent" />
            <span className="font-display text-[1.75rem] leading-tight">{safeguard}</span>
          </li>
        ))}
      </ul>
    </AboutPart>
  )
}

/** People grouped by their team, in the order the teams first appear in the CMS. */
export function Leadership({ leadership }: { leadership: Leader[] }) {
  const words = useWords()
  const { brand } = useSettings().settings
  if (!leadership.length) return null
  const teams = new Map<string, Leader[]>()
  for (const leader of leadership) {
    const team = (leader.team ?? '').trim()
    teams.set(team, [...(teams.get(team) ?? []), leader])
  }
  return (
    <AboutPart id="leadership" title={words('about.leadership_heading')} intro={words('about.leadership_note')} wide>
      <div className="border-b">
        {[...teams].map(([team, people]) => (
          <section key={team} aria-label={team || brand.name} className="grid gap-x-10 gap-y-4 parted py-8 lg:grid-cols-12">
            {team ? <h3 className="text-3xl leading-tight lg:col-span-5">{team}</h3> : <span className="lg:col-span-5" />}
            <ul className="grid gap-6 lg:col-span-7">
              {people.map((person, index) => (
                <li key={person.name + person.role + index}>
                  <Person leader={person} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </AboutPart>
  )
}

function Person({ leader: { name, role, bio, image_url } }: { leader: Leader }) {
  return (
    <div className="flex gap-5">
      {image_url && <img src={image_url} alt={name} loading="lazy" className="aspect-[4/5] w-20 shrink-0 object-cover sm:w-24" />}
      <div>
        {role && <p className="font-semibold">{role}</p>}
        <p className="text-muted">{name}</p>
        {bio && <p className="mt-2 max-w-xl text-[0.9375rem] whitespace-pre-line">{bio}</p>}
      </div>
    </div>
  )
}
