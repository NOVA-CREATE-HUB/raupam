import { createContext, useContext } from 'react'
import type { Profile } from '../lib/types'

export const StaffContext = createContext<Profile | null>(null)

/** The signed-in person. Only available inside AdminApp. */
export function useStaff(): Profile {
  const staff = useContext(StaffContext)
  if (!staff) throw new Error('useStaff needs a signed-in person')
  return staff
}
