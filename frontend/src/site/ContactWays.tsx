import type { ReactNode } from 'react'
import { useSettings, useWords } from '../lib/settings'

/** Whether there is any way to reach the organisation besides the form. */
export function useHasContact() {
  const { contact, social } = useSettings().settings
  return Boolean(contact.email || contact.phone || contact.address || social.links.length)
}

export function ContactWays({ className = '' }: { className?: string }) {
  const { contact, social } = useSettings().settings
  const words = useWords()
  return (
    <dl className={`grid gap-x-10 gap-y-8 sm:grid-cols-2 ${className}`}>
      {contact.email && (
        <Way name={words('join.contact_email')}>
          <ContactLink href={`mailto:${contact.email}`}>{contact.email}</ContactLink>
        </Way>
      )}
      {contact.phone && (
        <Way name={words('join.contact_phone')}>
          <ContactLink href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}>{contact.phone}</ContactLink>
        </Way>
      )}
      {contact.address && (
        <Way name={words('join.contact_address')}>
          <address className="whitespace-pre-line not-italic">{contact.address}</address>
        </Way>
      )}
      {social.links.length > 0 && (
        <Way name={words('join.contact_social')}>
          <ul>
            {social.links.map(({ label, url }, index) => (
              <li key={index}>
                <ContactLink href={url}>{label}</ContactLink>
              </li>
            ))}
          </ul>
        </Way>
      )}
    </dl>
  )
}

function Way({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted">{name}</dt>
      <dd className="mt-1 text-lg wrap-anywhere">{children}</dd>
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
