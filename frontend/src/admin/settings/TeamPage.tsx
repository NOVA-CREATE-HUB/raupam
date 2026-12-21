import { Trash2, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { api } from '../../lib/api'
import { formatDate } from '../../lib/content'
import { useToast } from '../../lib/toast'
import type { Page, Profile, Role } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { useStaff } from '../session'
import { ROLE_NAMES } from '../shell/navigation'
import { ConfirmDialog, ErrorState, PageHeader, Panel, Skeleton } from '../ui'
import { AddPerson } from './AddPerson'
import { ROLES } from './roles'

export default function TeamPage() {
  const me = useStaff()
  const toast = useToast()
  const { data, error, loading, reload, setData } = useApi<Page<Profile>>('/team')
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<Profile>()
  const [changing, setChanging] = useState<{ person: Profile; role: Role }>()

  const changeRole = async () => {
    const { person, role } = changing!
    try {
      const saved = await api.patch<Profile>(`/team/${person.user_id}`, { role })
      setData((page) => ({ ...page, items: page.items.map((each) => (each.user_id === saved.user_id ? saved : each)) }))
      toast(`${nameOf(saved)} is now ${article(saved.role)}.`)
    } catch (problem) {
      toast((problem as Error).message, 'error')
    } finally {
      setChanging(undefined)
    }
  }

  const remove = async () => {
    const person = removing!
    try {
      await api.delete(`/team/${person.user_id}`)
      setData((page) => ({ items: page.items.filter((each) => each.user_id !== person.user_id), count: page.count - 1 }))
      toast(`${nameOf(person)} can no longer sign in.`)
    } catch (problem) {
      toast((problem as Error).message, 'error')
    } finally {
      setRemoving(undefined)
    }
  }

  return (
    <>
      <PageHeader
        title="Team"
        description="Everyone who can sign in here, and what they may do."
        actions={
          <Button onClick={() => setAdding(true)}>
            <UserPlus size={16} />
            Add a person
          </Button>
        }
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        {error ? (
          <ErrorState error={error} retry={reload} />
        ) : loading ? (
          <Skeleton rows={4} />
        ) : (
          <ul className="overflow-hidden rounded-lg bg-surface shadow-soft">
            {data?.items.map((person) => {
              const self = person.user_id === me.user_id
              return (
                <li key={person.user_id} className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t px-5 py-4 first:border-t-0">
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="font-semibold break-words">
                      {nameOf(person)}
                      {self && <span className="font-normal text-muted"> (you)</span>}
                    </p>
                    <p className="text-sm break-all text-muted">{person.email}</p>
                    <p className="text-xs text-muted">Added {formatDate(person.created_at)}</p>
                  </div>
                  {self ? (
                    <p className="text-sm text-muted md:w-64 md:text-right">
                      <span className="font-medium text-ink">{ROLE_NAMES[person.role]}.</span> Another super administrator has to change your role.
                    </p>
                  ) : (
                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Role of ${nameOf(person)}`}
                        value={person.role}
                        onChange={(event) => setChanging({ person, role: event.target.value as Role })}
                        className="min-h-11 rounded-md border border-muted/60 bg-surface px-3 text-base md:text-sm"
                      >
                        {ROLES.map(({ role }) => (
                          <option key={role} value={role}>
                            {ROLE_NAMES[role]}
                          </option>
                        ))}
                      </select>
                      <button type="button" onClick={() => setRemoving(person)} aria-label={`Remove ${nameOf(person)}`} className="grid size-11 place-items-center rounded-md text-muted hover:bg-line hover:text-ink">
                        <Trash2 size={17} />
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        <Panel>
          <h2 className="text-2xl">What each role can do</h2>
          <dl className="mt-4 flex flex-col gap-4 text-sm">
            {ROLES.map(({ role, summary }) => (
              <div key={role}>
                <dt className="font-semibold">{ROLE_NAMES[role]}</dt>
                <dd className="mt-0.5 text-muted">{summary}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      {adding && (
        <AddPerson
          onClose={() => setAdding(false)}
          onAdded={(person) => {
            setAdding(false)
            setData((page) => ({ items: [...page.items, person], count: page.count + 1 }))
            toast(`${nameOf(person)} can now sign in.`)
          }}
        />
      )}
      <ConfirmDialog open={Boolean(changing)} title="Change this role?" confirmLabel="Change role" onConfirm={changeRole} onClose={() => setChanging(undefined)}>
        {changing && (
          <p>
            {nameOf(changing.person)} will be {article(changing.role)}. {ROLES.find(({ role }) => role === changing.role)?.summary}
          </p>
        )}
      </ConfirmDialog>
      <ConfirmDialog open={Boolean(removing)} title="Remove this person?" confirmLabel="Remove person" onConfirm={remove} onClose={() => setRemoving(undefined)}>
        <p>{removing && nameOf(removing)} will be signed out and their account deleted. What they wrote stays on the site. To let them back in, add them again.</p>
      </ConfirmDialog>
    </>
  )
}

const nameOf = ({ full_name, email }: Profile) => full_name || email
const article = (role: Role) => `${role === 'super_admin' ? 'a' : 'an'} ${ROLE_NAMES[role].toLowerCase()}`
