import { forget, recall, remember } from '../../../lib/storage'

/** Only the address is kept, never the password. */
const KEY = 'raupam-admin-email'

export const rememberedEmail = () => recall(KEY) ?? ''

export function keepEmail(email: string, keep: boolean) {
  if (keep) remember(KEY, email)
  else forget(KEY)
}
