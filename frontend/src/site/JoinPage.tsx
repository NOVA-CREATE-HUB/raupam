import { lazy } from 'react'
import { useSettings, useWords } from '../lib/settings'
import { usePageMeta } from '../lib/usePageMeta'
import { ContactWays, useHasContact } from './ContactWays'

const JoinSection = lazy(() => import('./JoinSection').then((module) => ({ default: module.JoinSection })))
const JoinClosed = lazy(() => import('./JoinClosed').then((module) => ({ default: module.JoinClosed })))

export default function JoinPage() {
  const words = useWords()
  usePageMeta(words('join.title'), words('join.description'))
  const { join_form } = useSettings().settings.features
  const hasContact = useHasContact()

  if (!join_form) return <JoinClosed as="h1" />
  return (
    <>
      <JoinSection as="h1" />
      {hasContact && (
        <section aria-labelledby="contact-heading" className="border-t">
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
