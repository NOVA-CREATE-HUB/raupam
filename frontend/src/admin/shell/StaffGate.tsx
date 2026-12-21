import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { getToken, onSessionEnd, signOut } from '../../lib/session'
import { useToast } from '../../lib/toast'
import type { Profile } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { SetStaffContext, StaffContext } from '../session'
import { AdminLoading } from './AdminLoading'
import { AuthLayout } from './AuthLayout'
import { Shell } from './Shell'

/** Lets signed-in staff through to the CMS and sends everyone else to sign in, remembering where they were going. */
export function StaffGate() {
  const [signedIn, setSignedIn] = useState(false)
  const { data: staff, error, reload, setData } = useApi<Profile>(signedIn ? '/auth/me' : null)
  const { pathname, search, hash } = useLocation()
  const navigate = useNavigate()
  const toast = useToast()
  const leaving = useRef(false)

  useEffect(() => {
    let active = true
    const toLogin = (ended: boolean) => {
      if (active && !leaving.current) navigate(`/admin/login?next=${encodeURIComponent(pathname + search + hash)}`, { replace: true, state: { ended } })
    }
    void getToken().then((token) => (token ? active && setSignedIn(true) : toLogin(false)))
    // One tick later, so a form whose save was refused can keep a copy of its text before it is taken off the screen.
    const stop = onSessionEnd(() => setTimeout(() => toLogin(true)))
    return () => {
      active = false
      stop()
    }
  }, [pathname, search, hash, navigate])

  const leave = async () => {
    leaving.current = true
    try {
      await signOut()
      navigate('/admin/login', { replace: true, state: { left: true } })
    } catch (problem) {
      leaving.current = false
      toast((problem as Error).message, 'error')
    }
  }

  if (error && error.status !== 401) {
    const noProfile = error.status === 403
    return (
      <AuthLayout title={noProfile ? 'Your account is not set up yet' : 'The CMS did not load'}>
        <p className="text-muted">
          {noProfile
            ? 'You signed in correctly, but nobody has given this account a role. Ask a super administrator to add you to the team, then try again.'
            : error.message}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button onClick={reload}>Try again</Button>
          <Button variant="outline" onClick={leave}>
            Sign out
          </Button>
        </div>
      </AuthLayout>
    )
  }
  if (!staff) return <AdminLoading />
  return (
    <SetStaffContext value={(next) => setData(() => next)}>
      <StaffContext value={staff}>
        <Shell onSignOut={leave} />
      </StaffContext>
    </SetStaffContext>
  )
}
