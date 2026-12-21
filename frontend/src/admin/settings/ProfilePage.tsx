import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Field'
import { api } from '../../lib/api'
import { requestReset, usesSupabase } from '../../lib/session'
import type { Profile } from '../../lib/types'
import { Notice } from '../library/Notice'
import { useSetStaff, useStaff } from '../session'
import { ROLE_NAMES } from '../shell/navigation'
import { PageHeader, Panel } from '../ui'
import { showServerErrors } from './formErrors'
import { ROLES } from './roles'

const schema = z.object({ full_name: z.string().trim().min(1, 'Add your name').max(120, 'Use 120 characters or fewer') })

export default function ProfilePage() {
  const { full_name, email, role } = useStaff()
  const setStaff = useSetStaff()
  const [result, setResult] = useState<{ kind: 'success' | 'error'; text: string }>()
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { full_name } })
  const { errors, isDirty, isSubmitting } = form.formState

  const save = form.handleSubmit(async (values) => {
    setResult(undefined)
    const typed = form.getValues('full_name')
    try {
      const saved = await api.patch<Profile>('/auth/me', values)
      setStaff(saved)
      // Whatever was typed while the name was on its way stays, and still has to be saved.
      if (form.getValues('full_name') === typed) form.reset({ full_name: saved.full_name })
      else form.reset({ full_name: saved.full_name }, { keepValues: true, keepDirty: true })
      setResult({ kind: 'success', text: 'Your name is saved.' })
    } catch (error) {
      setResult({ kind: 'error', text: showServerErrors(error, form) })
    }
  })

  return (
    <>
      <PageHeader title="Profile" description="Your own account." />
      <div className="flex max-w-3xl flex-col gap-6">
        <Panel>
          <h2 className="mb-5 text-2xl">Your details</h2>
          <form onSubmit={save} noValidate className="flex flex-col gap-5">
            <Input label="Name" autoComplete="name" hint="Shown beside what you write and in the activity list." {...form.register('full_name')} error={errors.full_name?.message} />
            <Input label="Email" value={email} readOnly className="text-muted" hint="This is how you sign in. To use another address, ask a super administrator to add you again with it." />
            <div>
              <p className="text-sm font-semibold">Role</p>
              <p className="mt-1">{ROLE_NAMES[role]}</p>
              <p className="mt-1 max-w-[60ch] text-sm text-muted">{ROLES.find((each) => each.role === role)?.summary}</p>
            </div>
            {result && !(result.kind === 'success' && isDirty) && <Notice kind={result.kind}>{result.text}</Notice>}
            <Button type="submit" busy={isSubmitting} disabled={!isDirty} className="self-start">
              Save name
            </Button>
          </form>
        </Panel>
        <Password email={email} />
      </div>
    </>
  )
}

/** Goes through the reset link, which proves that the person at the keyboard owns the account. */
function Password({ email }: { email: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle')
  const [problem, setProblem] = useState('')

  const send = async () => {
    setState('busy')
    setProblem('')
    try {
      await requestReset(email)
      setState('sent')
    } catch (error) {
      setState('idle')
      setProblem((error as Error).message)
    }
  }

  return (
    <Panel>
      <h2 className="text-2xl">Password</h2>
      <p className="mt-2 mb-5 max-w-[60ch] text-sm text-muted">We email you a link that opens a page for choosing a new password. You will then sign in again with it.</p>
      {problem && (
        <div className="mb-5">
          <Notice kind="error">{problem}</Notice>
        </div>
      )}
      {state === 'sent' && (
        <div className="mb-5">
          <Notice kind="success">
            A link is on its way to {email}. It works once and expires in an hour.
            {!usesSupabase && ' If email is not connected yet, the link is in the server log.'}
          </Notice>
        </div>
      )}
      <Button variant="outline" busy={state === 'busy'} onClick={send}>
        {state === 'sent' ? 'Send the link again' : 'Email me a link'}
      </Button>
    </Panel>
  )
}
