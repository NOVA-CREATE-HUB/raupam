import { Fragment, lazy, Suspense, type CSSProperties, type ReactNode } from 'react'
import { GravityHeadline } from '../effects/GravityHeadline'
import { useLocation } from 'react-router-dom'
import { useSettings, useWords } from '../lib/settings'
import type { HomePart } from '../lib/types'
import { usePageMeta } from '../lib/usePageMeta'
import { useNear } from './GalleryImages'
import { HomeEmblem } from './HomeEmblem'
import { HomeGallery } from './HomeGallery'
import { HomeHero } from './HomeHero'
import { HomeInitiatives } from './HomeInitiatives'
import { HomeStory } from './HomeStory'
import { HomeUpdates } from './HomeUpdates'

// The form brings its validation library with it, and nobody needs either before reaching the foot of the page.
const JoinSection = lazy(() => import('./JoinSection').then((module) => ({ default: module.JoinSection })))
const JoinClosed = lazy(() => import('./JoinClosed').then((module) => ({ default: module.JoinClosed })))

const PARTS: Record<HomePart, () => ReactNode> = {
  emblem: HomeEmblem,
  divided: Divided,
  story: HomeStory,
  initiatives: HomeInitiatives,
  updates: HomeUpdates,
  gallery: HomeGallery,
  join: Join,
}

/** The opening, then the parts in the order chosen in the CMS. How neighbours meet is settled in styles.css, by `data-part`. */
export function HomePage() {
  usePageMeta()
  const { sections } = useSettings().settings
  return (
    <>
      <HomeHero />
      {sections.order.map((part) => {
        const Part = PARTS[part]
        return <Fragment key={part}>{sections[part] && <Part />}</Fragment>
      })}
    </>
  )
}

/** The falling line and its answer. Longer wording is set smaller, so that it still falls as a line or two. */
function Divided() {
  const words = useWords()
  const fallen = words('home.divided_fallen')
  const risen = words('home.divided_risen')
  const longest = Math.max(fallen.length, risen.length)
  const size = longest <= 32 ? 'text-[clamp(3.25rem,10vw,18rem)]' : longest <= 64 ? 'text-[clamp(2.5rem,6.4vw,11rem)]' : 'text-[clamp(2.1rem,4.4vw,8rem)]'
  return (
    <section data-part="divided" style={{ '--ink': 'var(--on-leaf)', '--accent': 'var(--on-leaf-accent)' } as CSSProperties} className="dark bg-leaf py-16 text-ink lg:py-24">
      <div className="frame max-w-none">
        <GravityHeadline fallen={fallen} risen={risen} className={`${size} leading-none tracking-[-0.03em] wrap-anywhere`} />
      </div>
    </section>
  )
}

function Join() {
  const { join_form } = useSettings().settings.features
  const { hash } = useLocation()
  const [ref, near] = useNear<HTMLDivElement>()
  // Without the form there may be nothing to show, and then the line above goes too.
  return (
    <div ref={ref} data-part="join" className="border-t empty:hidden [&_.frame]:max-w-none">
      {near || !join_form || hash === '#join' ? (
        <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}>{join_form ? <JoinSection /> : <JoinClosed />}</Suspense>
      ) : (
        <div className="min-h-dvh" />
      )}
    </div>
  )
}
