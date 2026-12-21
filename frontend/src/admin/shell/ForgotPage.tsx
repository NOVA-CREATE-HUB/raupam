import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Button, ButtonLink } from '../../components/ui/Button'
import { Input } from '../../components/ui/Field'
import { requestReset, usesSupabase } from '../../lib/session'
import { AuthActions } from './auth/AuthActions'
import { rememberedEmail } from './auth/remembered'
import { AuthLayout } from './AuthLayout'
import { Message } from './Message'

const backLink = 'inline-flex min-h-11 items-center text-sm font-medium underline decoration-accent underline-offset-4 transition-colors hover:decoration-ink'

export default function ForgotPage() {
  /** What was typed on the sign-in screen, or the address remembered on this device. */
  const carried = ((useLocation().state ?? {}) as { email?: string }).email
  const [start, setStart] = useState(() => carried || rememberedEmail())
  const [sentTo, setSentTo] = useState('')
  const [problem, setProblem] = useState<{ email?: string; form?: string }>({})
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const input = event.currentTarget.elements.namedItem('email') as HTMLInputElement
    const email = input.value.trim()
    if (!email || !input.validity.valid) {
      setProblem({ email: email ? 'Check the address. It should look like name@example.org.' : 'Enter your email address.' })
      input.focus()
      return
    }
    setProblem({})
    setBusy(true)
    try {
      await requestReset(email)
      setSentTo(email)
    } catch (error) {
      setProblem({ form: (error as Error).message })
    } finally {
      setBusy(false)
    }
  }

  if (sentTo) {
    return (
      <AuthLayout title="Check your email">
        <div role="status" className="mb-5">
          <p>
            If <strong className="font-semibold wrap-anywhere">{sentTo}</strong> has an account, a link to choose a new password is on its way.
          </p>
          <p className="mt-3 text-muted">Nothing after a few minutes? Look in your spam folder, or check the address and try again.</p>
          {!usesSupabase && <p className="mt-3 text-muted">This copy runs on the local database. Without an email provider, the link is printed in the API’s console.</p>}
        </div>
        <AuthActions>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <ButtonLink to="/admin/login" className="grow">
              Back to sign in
            </ButtonLink>
            <Button
              variant="outline"
              className="grow"
              onClick={() => {
                setStart(sentTo)
                setSentTo('')
              }}
            >
              Try another address
            </Button>
          </div>
        </AuthActions>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Forgot your password?" intro="Enter the email address you sign in with and we will send you a link.">
      <form onSubmit={submit} noValidate aria-busy={busy} className="flex flex-col gap-6 [&_input]:scroll-mb-40">
        <Input label="Email" name="email" type="email" autoComplete="username" spellCheck={false} defaultValue={start} autoFocus error={problem.email} />
        <AuthActions message={problem.form && <Message kind="problem">{problem.form}</Message>}>
          <Button type="submit" busy={busy} className="w-full">
            {busy ? 'Sending the link' : 'Send the link'}
          </Button>
        </AuthActions>
      </form>
      <p className="mt-3 text-sm text-muted">
        Remembered it?{' '}
        <Link to="/admin/login" className={`${backLink} text-ink`}>
          Back to sign in
        </Link>
      </p>
    </AuthLayout>
  )
}
