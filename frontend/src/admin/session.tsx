import { createContext, useContext } from 'react'
import type { Profile } from '../lib/types'

export const StaffContext = createContext<Profile | null>(null)
export const SetStaffContext = createContext<(next: Profile) => void>(() => {})

/** The signed-in person. Only available inside AdminApp. */
export function useStaff(): Profile {
  const staff = useContext(StaffContext)
  if (!staff) throw new Error('useStaff needs a signed-in person')
  return staff
}

/** Call with the result of PATCH /auth/me so the menus show the new name. */
export const useSetStaff = () => useContext(SetStaffContext)

const COUNTS_EVENT = 'raupam-counts'

/** Call after changing something the sidebar counts: a message's status or an item awaiting review. */
export const refreshCounts = () => window.dispatchEvent(new Event(COUNTS_EVENT))

export function onRefreshCounts(listener: () => void) {
  window.addEventListener(COUNTS_EVENT, listener)
  return () => window.removeEventListener(COUNTS_EVENT, listener)
}
