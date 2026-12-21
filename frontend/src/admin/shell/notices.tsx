import { Outlet } from 'react-router-dom'
import { ButtonLink } from '../../components/ui/Button'
import type { Role } from '../../lib/types'
import { useStaff } from '../session'
import { allows, ROLE_NAMES } from './navigation'

function Notice({ title, children }: { title: string; children: string }) {
  return (
    <div className="max-w-xl py-10 md:py-20">
      <h1 className="text-4xl md:text-5xl">{title}</h1>
      <p className="mt-4 text-muted">{children}</p>
      <ButtonLink to="/admin" variant="outline" className="mt-8">
        Back to the dashboard
      </ButtonLink>
    </div>
  )
}

/** Shows the routes inside it only to people senior enough. The API enforces the same rule. */
export function Restricted({ to }: { to: Role }) {
  const { role } = useStaff()
  if (allows(role, to)) return <Outlet />
  return (
    <Notice title="This page needs a different role">
      {`You are signed in as an ${ROLE_NAMES[role].toLowerCase()}. Only ${to === 'admin' ? 'administrators' : 'super administrators'} can open this page. If you need it, ask one of them to change your role.`}
    </Notice>
  )
}

export const AdminNotFound = () => (
  <Notice title="There is no page here">The address may be mistyped, or the page may have moved. Everything you can open is in the menu.</Notice>
)
