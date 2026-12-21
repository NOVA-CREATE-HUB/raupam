import { TriangleAlert } from 'lucide-react'
import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Field'
import { api, type ApiError } from '../lib/api'

type Errors = { email?: string; consent?: string; form?: string }

export function SiteNewsletter() {
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  const [errors, setErrors] = useState<Errors>({})
  const form = useRef<HTMLFormElement>(null)

  function fail(next: Errors) {
    setErrors(next)
    setState('idle')
    const name = next.email ? 'email' : next.consent ? 'consent' : undefined
    if (name) form.current?.querySelector<HTMLInputElement>(`[name=${name}]`)?.focus()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const email = String(data.get('email')).trim()
    const found: Errors = {}
    if (!/^\S+@\S+\.\S+$/.test(email)) found.email = 'Enter an email address, such as ama@example.com.'
    if (!data.get('consent')) found.consent = 'Tick the box so we know you want these emails.'
    if (found.email || found.consent) return fail(found)

    setState('busy')
    setErrors({})
    try {
      await api.post('/newsletter', { email, consent: true, website: String(data.get('website')) })
      setState('done')
    } catch (error) {
      const { fields, message } = error as ApiError
      fail(fields.email ? { email: fields.email } : { form: message })
    }
  }

  return (
    <section aria-labelledby="newsletter-title">
      <h2 id="newsletter-title" className="text-3xl">
        News by email
      </h2>
      <div aria-live="polite">
        {state === 'done' && <p className="mt-4 border-l border-gold pl-4">Thank you. Your address is on the list. Every email has a link to leave it.</p>}
      </div>
      {state !== 'done' && (
        <form ref={form} onSubmit={submit} noValidate className="mt-5 flex flex-col gap-4">
          <div className="grid items-start gap-3 sm:grid-cols-[1fr_auto]">
            <Input label="Email address" name="email" type="email" autoComplete="email" error={errors.email} required />
            <Button type="submit" busy={state === 'busy'} className="min-h-12.5 sm:mt-7">
              Sign up
            </Button>
          </div>
          <div>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
              <input
                type="checkbox"
                name="consent"
                required
                aria-invalid={Boolean(errors.consent)}
                aria-describedby={errors.consent ? 'consent-note' : undefined}
                className="size-5 shrink-0 accent-button"
              />
              Email me news about the work. I can unsubscribe at any time.
            </label>
            {errors.consent && (
              <div id="consent-note">
                <Problem>{errors.consent}</Problem>
              </div>
            )}
          </div>
          {/* Honeypot: people never see it, bots fill it in. */}
          <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[999rem]" />
          {errors.form && (
            <div role="alert">
              <Problem>{errors.form}</Problem>
            </div>
          )}
        </form>
      )}
    </section>
  )
}

/** Matches the errors under the shared fields. */
function Problem({ children }: { children: ReactNode }) {
  return (
    <p className="flex gap-2 text-sm font-medium">
      <TriangleAlert size={16} strokeWidth={2} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
      {children}
    </p>
  )
}
