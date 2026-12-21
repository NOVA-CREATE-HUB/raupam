import { zodResolver } from '@hookform/resolvers/zod'
import { Copy, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { Input, PasswordInput, Select } from '../../components/ui/Field'
import { api } from '../../lib/api'
import type { Profile } from '../../lib/types'
import { Notice } from '../library/Notice'
import { ROLE_NAMES } from '../shell/navigation'
import { showServerErrors } from './formErrors'
import { ROLES } from './roles'

const schema = z.object({
  full_name: z.string().trim().min(1, 'Add their name').max(120, 'Use 120 characters or fewer'),
  email: z.string().trim().pipe(z.email('Enter an address like name@example.com')),
  role: z.enum(['editor', 'admin', 'super_admin']),
  password: z.string().min(10, 'Use at least 10 characters').max(72, 'Use at most 72 characters'),
})
type Person = z.infer<typeof schema>

/** Leaves out characters that are easy to mix up when read aloud, such as l, 1, O and 0. */
const LETTERS = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function makePassword() {
  const letters: string[] = []
  while (letters.length < 16) {
    const [value] = crypto.getRandomValues(new Uint8Array(1))
    // Values past the last whole multiple would make some letters likelier than others.
    if (value! < 256 - (256 % LETTERS.length)) letters.push(LETTERS[value! % LETTERS.length]!)
  }
  return letters.join('').replace(/(.{4})(?=.)/g, '$1-')
}

export function AddPerson({ onAdded, onClose }: { onAdded: (person: Profile) => void; onClose: () => void }) {
  const [problem, setProblem] = useState('')
  const [copied, setCopied] = useState('')
  const form = useForm<Person>({ resolver: zodResolver(schema), defaultValues: { full_name: '', email: '', role: 'editor', password: '' } })
  const { register, formState, setValue, watch } = form
  const { errors, isSubmitting } = formState
  const { role, password } = watch()

  const copy = () =>
    navigator.clipboard.writeText(password).then(
      () => setCopied('Copied'),
      () => setCopied('Your browser did not allow copying. Show the password and copy it by hand.'),
    )

  const submit = form.handleSubmit(async (person) => {
    setProblem('')
    try {
      onAdded(await api.post<Profile>('/team', person))
    } catch (error) {
      setProblem(showServerErrors(error, form))
    }
  })

  return (
    <Dialog open onClose={onClose} title="Add a person">
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        {problem && <Notice kind="error">{problem}</Notice>}
        <Input label="Name" autoComplete="off" {...register('full_name')} error={errors.full_name?.message} />
        <Input label="Email" type="email" autoComplete="off" hint="They sign in with this address." {...register('email')} error={errors.email?.message} />
        <Select label="Role" hint={ROLES.find((each) => each.role === role)?.summary} {...register('role')} error={errors.role?.message}>
          {ROLES.map((each) => (
            <option key={each.role} value={each.role}>
              {ROLE_NAMES[each.role]}
            </option>
          ))}
        </Select>
        <div className="flex flex-col gap-2">
          <PasswordInput
            label="Temporary password"
            autoComplete="new-password"
            hint="At least 10 characters. It is not emailed: pass it on yourself, and ask them to change it from their profile."
            {...register('password')}
            error={errors.password?.message}
          />
          <div className="-ml-3 flex flex-wrap items-center">
            <Button
              variant="quiet"
              onClick={() => {
                setValue('password', makePassword(), { shouldDirty: true, shouldValidate: true })
                setCopied('')
              }}
            >
              <RefreshCw size={15} />
              Make one
            </Button>
            <Button variant="quiet" disabled={!password} onClick={copy}>
              <Copy size={15} />
              Copy
            </Button>
            <span role="status" className="px-3 text-sm text-muted">
              {copied}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" busy={isSubmitting}>
            Add person
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
