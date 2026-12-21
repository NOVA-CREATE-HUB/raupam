import { lazy } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useSettings, useWords } from '../lib/settings'
import { usePageMeta } from '../lib/usePageMeta'
import { ContactWays, useHasContact } from './ContactWays'
import { ChapterFinder } from './join/ChapterFinder'
import { isPathway } from './join/schema'

const JoinPathways = lazy(() => import('./join/JoinPathways').then((module) => ({ default: module.JoinPathways })))
const JoinClosed = lazy(() => import('./JoinClosed').then((module) => ({ default: module.JoinClosed })))

/** The four pathways, the chapters that have registered, and the Secretariat's own details. A chosen pathway has the page to itself. */
export default function JoinPage() {
  const words = useWords()
  usePageMeta(words('join.title'), words('join.description'))
  const { join_form } = useSettings().settings.features
  const hasContact = useHasContact()
  const path = useSearchParams()[0].get('path')
  const choosing = !join_form || !isPathway(path)

  return (
    <>
      {join_form ? <JoinPathways /> : <JoinClosed as="h1" />}
      {(choosing || path === 'chapter') && <ChapterFinder />}
      {join_form && hasContact && choosing && (
        <section id="contact" aria-labelledby="contact-heading" className="border-t">
          <div className="frame grid gap-x-16 gap-y-10 py-16 md:py-24 lg:grid-cols-2 xl:gap-x-24">
            <h2 id="contact-heading" className="text-4xl wrap-anywhere md:text-6xl">
              {words('join.contact_heading')}
            </h2>
            <ContactWays />
          </div>
        </section>
      )}
    </>
  )
}
