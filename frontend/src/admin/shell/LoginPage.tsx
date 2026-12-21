import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Input, PasswordInput } from '../../components/ui/Field'
import { getToken, signIn, usesSupabase } from '../../lib/session'
import { AuthLayout } from './AuthLayout'
import { Message } from './Message'
import { safeNext } from './next'

interface Arrival {
  /** The session ran out or was ended elsewhere. */
  ended?: boolean
  /** They signed out themselves. */
  left?: boolean
  passwordChanged?: boolean
}

export default function LoginPage() {
  const navigate = useNavigate()
  const arrival = (useLocation().state ?? {}) as Arrival
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const [problems, setProblems] = useState<{ email?: string; password?: string; form?: string }>({})
  const [busy, setBusy] = useState(false)
  const form = useRef<HTMLFormElement>(null)

  useEffect(() => {
    void getToken().then((token) => token && navigate(next, { replace: true }))
  }, [navigate, next])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const email = String(data.get('email')).trim()
    const password = String(data.get('password'))
    const missing = { email: email ? undefined : 'Enter your email address.', password: password ? undefined : 'Enter your password.' }
    setProblems(missing)
    if (missing.email || missing.password) {
      form.current?.querySelector<HTMLInputElement>(missing.email ? '[name=email]' : '[name=password]')?.focus()
      return
    }
    setBusy(true)
    try {
      await signIn(email, password)
      navigate(next, { replace: true })
    } catch (error) {
      setProblems({ form: (error as Error).message })
      setBusy(false)
      form.current?.querySelector<HTMLInputElement>('[name=password]')?.select()
    }
  }

  return (
    <AuthLayout title="Sign in">
      {arrival.ended && !problems.form && (
        <Message>Your session ended. {next === '/admin' ? 'Sign in to carry on.' : 'Sign in and you will go back to the page you were on.'}</Message>
      )}
      {arrival.left && !problems.form && <Message kind="done">You are signed out.</Message>}
      {arrival.passwordChanged && !problems.form && <Message kind="done">Your password is changed. Sign in with the new one.</Message>}
      {problems.form && <Message kind="problem">{problems.form}</Message>}
      <form ref={form} onSubmit={submit} noValidate className="flex flex-col gap-6">
        <Input label="Email" name="email" type="email" autoComplete="username" autoFocus error={problems.email} />
        <PasswordInput label="Password" name="password" autoComplete="current-password" error={problems.password} />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Button type="submit" busy={busy} className="min-w-36">
            Sign in
          </Button>
          <Link to="/admin/forgot" className="inline-flex min-h-11 items-center text-sm font-medium underline decoration-accent underline-offset-4">
            Forgot your password?
          </Link>
        </div>
      </form>
      {import.meta.env.DEV && !usesSupabase && (
        <p className="mt-10 border-t pt-5 text-sm text-muted">This copy runs on the local database. The first account’s email and password are in backend/.env.</p>
      )}
    </AuthLayout>
  )
}
