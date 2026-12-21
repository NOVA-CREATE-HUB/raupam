import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import { ApiError } from '../../lib/api'

/**
 * Puts the server's messages beside the inputs they are about ("links.0.url") and returns what is
 * left to show above the form. Fields that are not on screen are named in that message.
 */
export function showServerErrors<T extends FieldValues>(error: unknown, form: UseFormReturn<T, unknown, T>): string {
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.'
  const known = Object.keys(form.getValues())
  const unplaced: string[] = []
  let shouldFocus = true
  for (const [name, message] of Object.entries(error.fields)) {
    const path = name.replace(/^value\./, '')
    if (known.includes(path.split('.')[0]!)) {
      form.setError(path as Path<T>, { type: 'server', message }, { shouldFocus })
      shouldFocus = false
    } else unplaced.push(message)
  }
  return [error.message, ...unplaced].join(' ')
}
