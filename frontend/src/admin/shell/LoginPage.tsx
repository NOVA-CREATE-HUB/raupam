import { Check } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Checkbox } from '../../components/ui/Checkbox'
import { Input, PasswordInput } from '../../components/ui/Field'
import { getToken, signIn, usesSupabase } from '../../lib/session'
import { useSettings } from '../../lib/settings'
import { AuthActions } from './auth/AuthActions'
import { keepEmail, rememberedEmail } from './auth/remembered'
import { CapsLockStatus, useCapsLock } from './auth/useCapsLock'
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
  const { name } = useSettings().settings.brand
  const [known] = useState(rememberedEmail)
  const [email, setEmail] = useState(known)
  const [problems, setProblems] = useState<{ email?: string; password?: string; form?: string }>({})
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const caps = useCapsLock()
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
      keepEmail(email, data.get('keep') === 'on')
      setDone(true)
      // A moment to see that it worked before the CMS takes over the screen.
      setTimeout(() => navigate(next, { replace: true }), 450)
    } catch (error) {
      setProblems({ form: (error as Error).message })
      setBusy(false)
      form.current?.querySelector<HTMLInputElement>('[name=password]')?.select()
    }
  }

  const notice = !problems.form && (
    <>
      {arrival.ended && <Message>Your session ended. {next === '/admin' ? 'Sign in to carry on.' : 'Sign in and you will go back to the page you were on.'}</Message>}
      {arrival.left && <Message kind="done">You are signed out.</Message>}
      {arrival.passwordChanged && <Message kind="done">Your password is changed. Sign in with the new one.</Message>}
    </>
  )

  return (
    <AuthLayout title="Sign in" intro={
        known ? (
          'Welcome back. Enter your password to carry on.'
        ) : (
          <>
            For the team who look after the <span className="whitespace-nowrap">{name}</span> site.
          </>
        )
      }>
      {notice}
      <form ref={form} onSubmit={submit} noValidate aria-busy={busy} className="flex flex-col gap-6 [&_input]:scroll-mb-40">
        <Input label="Email" name="email" type="email" autoComplete="username" spellCheck={false} value={email} onChange={(event) => setEmail(event.target.value)} autoFocus={!known} error={problems.email} />
        <PasswordInput label="Password" name="password" autoComplete="current-password" autoFocus={Boolean(known)} hint={caps.note} error={problems.password} {...caps.events} />
        <CapsLockStatus on={caps.on} />
        <div className="-my-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-0">
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <Checkbox name="keep" defaultChecked={Boolean(known)} />
            Remember me
          </label>
          <Link to="/admin/forgot" state={{ email: email.trim() }} className="inline-flex min-h-11 items-center text-sm font-medium underline decoration-accent underline-offset-4 transition-colors hover:decoration-ink">
            Forgot your password?
          </Link>
        </div>
        <AuthActions message={problems.form && <Message kind="problem">{problems.form}</Message>}>
          {done ? (
            <p role="status" className="flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-good-fill text-sm font-semibold text-good">
              <Check size={17} strokeWidth={2.25} aria-hidden="true" />
              Signed in. Opening the CMS
            </p>
          ) : (
            <Button type="submit" busy={busy} className="w-full">
              {busy ? 'Signing in' : 'Sign in'}
            </Button>
          )}
        </AuthActions>
      </form>
      {import.meta.env.DEV && !usesSupabase && (
        <p className="mt-8 border-t pt-5 text-sm text-muted">This copy runs on the local database. The first account’s email and password were printed in the terminal when it first started, unless you set them in backend/.env.</p>
      )}
    </AuthLayout>
  )
}
