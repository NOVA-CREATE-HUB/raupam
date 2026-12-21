import { lazy, Suspense, type CSSProperties } from 'react'
import { GravityHeadline } from '../effects/GravityHeadline'
import { useSettings } from '../lib/settings'
import { usePageMeta } from '../lib/usePageMeta'
import { HomeEmblem } from './HomeEmblem'
import { HomeGallery } from './HomeGallery'
import { HomeHero } from './HomeHero'
import { HomeInitiatives } from './HomeInitiatives'
import { HomeStory } from './HomeStory'
import { HomeUpdates } from './HomeUpdates'

// The form brings its validation library with it, and nobody needs either before reaching the foot of the page.
const JoinSection = lazy(() => import('./JoinSection').then((module) => ({ default: module.JoinSection })))

export function HomePage() {
  usePageMeta()
  const { sections } = useSettings().settings
  return (
    <>
      <HomeHero />
      {sections.emblem && <HomeEmblem />}
      <section style={{ '--accent': 'var(--sun)' } as CSSProperties} className="dark bg-leaf py-24 text-ink lg:py-40">
        <div className="frame max-w-none">
          <GravityHeadline fallen="Divided, we fall." risen="Held together, we stand." className="text-[clamp(3.25rem,10vw,18rem)] leading-none tracking-[-0.03em]" />
        </div>
      </section>
      {sections.story && <HomeStory />}
      {sections.initiatives && <HomeInitiatives />}
      {sections.updates && <HomeUpdates />}
      {sections.gallery && <HomeGallery />}
      {sections.join && (
        <div className="border-t [&_.frame]:max-w-none">
          <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}>
            <JoinSection />
          </Suspense>
        </div>
      )}
    </>
  )
}
