import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, ButtonLink } from '../../components/ui/Button'
import { PasswordInput } from '../../components/ui/Field'
import { canReset, finishReset } from '../../lib/session'
import { AuthLayout } from './AuthLayout'
import { Message } from './Message'

const MINIMUM = 10

export default function ResetPage() {
  const navigate = useNavigate()
  const [usable, setUsable] = useState<boolean>()
  const [problem, setProblem] = useState<{ password?: string; again?: string; form?: string }>({})
  const [busy, setBusy] = useState(false)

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

  if (usable === undefined) return <div className="min-h-dvh" aria-busy="true" />
  if (!usable) {
    return (
      <AuthLayout title="This link no longer works">
        <p className="text-muted">Reset links work once and run out after a while. Ask for a new one and use the most recent email.</p>
        <ButtonLink to="/admin/forgot" className="mt-8">
          Send a new link
        </ButtonLink>
      </AuthLayout>
    )
  }
  return (
    <AuthLayout title="Choose a new password">
      {problem.form && (
        <Message kind="problem">
          {problem.form}{' '}
          <Link to="/admin/forgot" className="underline underline-offset-4">
            Send a new link
          </Link>
        </Message>
      )}
      <form onSubmit={submit} noValidate className="flex flex-col gap-6">
        <PasswordInput label="New password" name="password" autoComplete="new-password" autoFocus maxLength={72} hint={`At least ${MINIMUM} characters. A few unrelated words work well.`} error={problem.password} />
        <PasswordInput label="New password again" name="again" autoComplete="new-password" maxLength={72} error={problem.again} />
        <div>
          <Button type="submit" busy={busy}>
            Save password
          </Button>
        </div>
      </form>
    </AuthLayout>
  )
}
