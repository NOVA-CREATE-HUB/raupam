/**
 * Returns the number in +233… form, or null when it is not a plausible phone number.
 * Ghanaian numbers may be typed locally (024 123 4567).
 */
export function normalisePhone(input: string): string | null {
  let digits = input.replace(/[\s().-]/g, '').replace(/^00/, '+')
  if (/^0\d{9}$/.test(digits)) digits = `+233${digits.slice(1)}`
  if (/^233\d{9}$/.test(digits)) digits = `+${digits}`
  if (digits.startsWith('+233')) return /^\+233[1-9]\d{8}$/.test(digits) ? digits : null
  return /^\+[1-9]\d{7,14}$/.test(digits) ? digits : null
}

export const isGhanaian = (phone: string) => phone.startsWith('+233')
