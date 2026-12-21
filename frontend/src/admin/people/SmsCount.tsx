import { plural } from '../content/shared'
import { countSms, SMS_MAX } from './sms'

export function SmsCount({ message }: { message: string }) {
  const { length, segments, basic } = countSms(message)
  return (
    <>
      {length} of {SMS_MAX} characters, {plural(segments, 'text')} per person.
      {!basic && ' An emoji or special letter means each text holds less.'}
    </>
  )
}
