import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useSettings, useWords } from '../../lib/settings'
import type { PathwayOption } from './pathways'

interface ChooserProps {
  options: PathwayOption[]
  /** The option whose picture is showing. */
  active: number
  onActive: (position: number) => void
}

/** The four ways to join. Pointing at one shows its picture; choosing one opens its form. */
export function PathwayChooser({ options, active, onActive }: ChooserProps) {
  const { join } = useSettings().settings
  const words = useWords()
  return (
    <div className="flex min-h-full flex-col justify-center gap-10 py-12 lg:gap-8 lg:py-10">
      <div>
        <h1 id="join-heading" tabIndex={-1} className="text-[clamp(2.75rem,4.6vw,5rem)] leading-[0.92] wrap-anywhere outline-none">
          {join.heading}
        </h1>
        {join.intro && <p className="mt-5 max-w-[58ch] text-muted">{join.intro}</p>}
      </div>
      <nav aria-labelledby="join-question">
        <h2 id="join-question" className="font-sans text-sm font-semibold">
          {words('join.category_label')}
        </h2>
        <ul className="mt-3 border-b">
          {options.map(({ key, position, tone, label, description, picture }) => (
            <li key={key} style={tone} className="border-t">
              <Link
                to={`/join?path=${key}`}
                data-active={position === active || undefined}
                onPointerEnter={(event) => event.pointerType !== 'touch' && onActive(position)}
                onFocus={() => onActive(position)}
                className="group relative isolate grid grid-cols-[5.5rem_1fr_auto] items-center gap-x-4 py-4 transition-colors duration-500 lg:-mx-5 lg:grid-cols-[1fr_auto] lg:gap-x-6 lg:px-5 lg:data-active:text-[var(--on-tone)]"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-0 -z-10 origin-left scale-x-0 bg-[var(--tone)] transition-transform duration-500 ease-[cubic-bezier(0.65,0,0.2,1)] group-data-active:scale-x-100 max-lg:hidden motion-reduce:transition-none"
                />
                <img src={picture.srcSet ? picture.src.replace('-1920', '-800') : picture.src} alt="" loading="lazy" style={{ objectPosition: picture.focus }} className="aspect-square w-22 object-cover lg:hidden" />
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="font-display text-[1.65rem] leading-[1.05] font-medium lg:text-3xl">{label}</span>
                  {description && <span className="text-sm text-muted transition-colors duration-500 lg:group-data-active:text-[var(--on-tone)]">{description}</span>}
                </span>
                <ArrowRight size={22} strokeWidth={1.5} aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
