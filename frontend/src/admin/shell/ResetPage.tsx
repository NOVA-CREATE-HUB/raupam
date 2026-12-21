import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, ButtonLink } from '../../components/ui/Button'
import { PasswordInput } from '../../components/ui/Field'
import { canReset, finishReset } from '../../lib/session'
import { AuthActions } from './auth/AuthActions'
import { CapsLockStatus, useCapsLock } from './auth/useCapsLock'
import { AuthLayout } from './AuthLayout'
import { Message } from './Message'

const MINIMUM = 10

export default function ResetPage() {
  const navigate = useNavigate()
  const [usable, setUsable] = useState<boolean>()
  const [problem, setProblem] = useState<{ password?: string; again?: string; form?: string }>({})
  const [busy, setBusy] = useState(false)
  const [length, setLength] = useState(0)
  const caps = useCapsLock()
  const capsAgain = useCapsLock()

  useEffect(() => {
    let active = true
    void canReset()
      .catch(() => false)
      .then((result) => active && setUsable(result))
    return () => {
      active = false
    }
  }, [])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const fields = event.currentTarget.elements
    const password = fields.namedItem('password') as HTMLInputElement
    const again = fields.namedItem('again') as HTMLInputElement
    if (password.value.length < MINIMUM) {
      setProblem({ password: `Use at least ${MINIMUM} characters.` })
      password.focus()
      return
    }
    if (again.value !== password.value) {
      setProblem({ again: 'This does not match the password above.' })
      again.focus()
      return
    }
    setProblem({})
    setBusy(true)
    try {
      await finishReset(password.value)
      navigate('/admin/login', { replace: true, state: { passwordChanged: true } })
    } catch (error) {
      setProblem({ form: (error as Error).message })
      setBusy(false)
    }
  }

  if (usable === undefined) {
    return (
      <AuthLayout title="Choose a new password">
        <p role="status" aria-busy="true" className="text-muted">
          Checking your link.
        </p>
      </AuthLayout>
    )
  }
  if (!usable) {
    return (
      <AuthLayout title="This link no longer works" intro="Reset links work once and run out after a while. Ask for a new one and use the most recent email.">
        <ButtonLink to="/admin/forgot">Send a new link</ButtonLink>
      </AuthLayout>
    )
  }
  const hint = (
    <>
      {/* A thread that is drawn as the password grows, and complete at the minimum length. */}
      <span aria-hidden="true" className="mb-2.5 block h-px bg-line">
        <span className="block h-full bg-accent transition-[width] duration-300 ease-out" style={{ width: `${Math.min(1, length / MINIMUM) * 100}%` }} />
      </span>
      At least {MINIMUM} characters. A few unrelated words work well.
      {caps.note && <span className="mt-1 block">{caps.note}</span>}
    </>
  )
  return (
    <AuthLayout title="Choose a new password" intro="You will sign in with it straight after.">
      <form onSubmit={submit} noValidate aria-busy={busy} className="flex flex-col gap-6 [&_input]:scroll-mb-40">
        <PasswordInput
          label="New password"
          name="password"
          autoComplete="new-password"
          autoFocus
          maxLength={72}
          hint={hint}
          error={problem.password}
          onInput={(event) => setLength(event.currentTarget.value.length)}
          {...caps.events}
        />
        <PasswordInput label="New password again" name="again" autoComplete="new-password" maxLength={72} hint={capsAgain.note} error={problem.again} {...capsAgain.events} />
        <CapsLockStatus on={caps.on || capsAgain.on} />
        <AuthActions
          message={
            problem.form && (
              <Message kind="problem">
                {problem.form}{' '}
                <Link to="/admin/forgot" className="underline underline-offset-4">
                  Send a new link
                </Link>
              </Message>
            )
          }
        >
          <Button type="submit" busy={busy} className="w-full">
            {busy ? 'Saving' : 'Save password'}
          </Button>
        </AuthActions>
      </form>
    </AuthLayout>
  )
}
