import type { ReactNode } from 'react'
import { useSettings } from '../lib/settings'
import { usePageMeta } from '../lib/usePageMeta'
import { JoinSection } from './JoinSection'

export default function JoinPage() {
  usePageMeta('Join and contact', 'Write to RAU-PAM, offer your time or make a pledge. Every message adds one strip to a shared cloth.')
  const { contact, social } = useSettings().settings
  const direct = contact.email || contact.phone || contact.address

  return (
    <>
      <JoinSection as="h1" />
      {(direct || social.links.length > 0) && (
        <section aria-labelledby="contact-heading" className="border-t">
          <div className="frame grid gap-x-16 gap-y-10 py-16 md:py-24 lg:grid-cols-2 xl:gap-x-24">
            <h2 id="contact-heading" className="text-4xl md:text-6xl">
              Other ways to reach us
            </h2>
            <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {contact.email && (
                <Way name="Email">
                  <ContactLink href={`mailto:${contact.email}`}>{contact.email}</ContactLink>
                </Way>
              )}
              {contact.phone && (
                <Way name="Phone">
                  <ContactLink href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}>{contact.phone}</ContactLink>
                </Way>
              )}
              {contact.address && (
                <Way name="Address">
                  <address className="whitespace-pre-line not-italic">{contact.address}</address>
                </Way>
              )}
              {social.links.length > 0 && (
                <Way name="Elsewhere">
                  <ul>
                    {social.links.map(({ label, url }) => (
                      <li key={url}>
                        <ContactLink href={url}>{label}</ContactLink>
                      </li>
                    ))}
                  </ul>
                </Way>
              )}
            </dl>
          </div>
        </section>
      )}
    </>
  )
}

function Way({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{name}</dt>
      <dd className="mt-1 text-lg">{children}</dd>
    </div>
  )
}

function ContactLink({ href, children }: { href: string; children: ReactNode }) {
  const external = href.startsWith('https:')
  return (
    <a href={href} {...(external && { target: '_blank', rel: 'noreferrer' })} className="inline-flex min-h-11 items-center break-all underline decoration-line underline-offset-8 transition-colors duration-300 hover:decoration-accent">
      {children}
    </a>
  )
}
