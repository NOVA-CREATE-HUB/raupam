import { useState, type FormEvent } from 'react'
import { Button, ButtonLink } from '../../components/ui/Button'
import { Input } from '../../components/ui/Field'
import { requestReset, usesSupabase } from '../../lib/session'
import { AuthLayout } from './AuthLayout'
import { Message } from './Message'

export default function ForgotPage() {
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
        <div role="status">
          <p>
            If <strong className="font-semibold wrap-anywhere">{sentTo}</strong> has an account, a link to choose a new password is on its way.
          </p>
          <p className="mt-3 text-muted">Nothing after a few minutes? Look in your spam folder, or check the address and try again.</p>
          {!usesSupabase && <p className="mt-3 text-muted">This copy runs on the local database. Without an email provider, the link is printed in the API’s console.</p>}
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink to="/admin/login">Back to sign in</ButtonLink>
          <Button variant="outline" onClick={() => setSentTo('')}>
            Try another address
          </Button>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Forgot your password?">
      <p className="-mt-3 mb-8 text-muted">Enter the email address you sign in with and we will send you a link.</p>
      {problem.form && <Message kind="problem">{problem.form}</Message>}
      <form onSubmit={submit} noValidate className="flex flex-col gap-6">
        <Input label="Email" name="email" type="email" autoComplete="username" autoFocus error={problem.email} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" busy={busy}>
            Send the link
          </Button>
          <ButtonLink to="/admin/login" variant="outline">
            Back to sign in
          </ButtonLink>
        </div>
      </form>
    </AuthLayout>
  )
}
