import { useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import { Dialog } from '../../../components/ui/Dialog'
import { Input } from '../../../components/ui/Field'
import { fromLocalInput, LAST_DATE, timeZoneName, toLocalInput } from '../shared'

/** Tomorrow at nine, unless a time was already chosen. */
function firstChoice(current: string | null) {
  if (current && new Date(current) > new Date()) return toLocalInput(current)
  const date = new Date()
  date.setDate(date.getDate() + 1)
  date.setHours(9, 0, 0, 0)
  return toLocalInput(date.toISOString())
}

export function ScheduleDialog({ current, onSchedule, onClose }: { current: string | null; onSchedule: (iso: string) => void; onClose: () => void }) {
  const [value, setValue] = useState(() => firstChoice(current))
  const [error, setError] = useState('')
  const iso = fromLocalInput(value)
  const at = iso ? new Date(iso) : undefined

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!iso) return setError('Choose a date and a time')
    if (new Date(iso) <= new Date()) return setError('Choose a time that has not passed yet')
    onSchedule(iso)
  }

  return (
    <Dialog open onClose={onClose} title="Schedule">
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <Input
          type="datetime-local"
          label="Goes live on"
          value={value}
          min={toLocalInput(new Date().toISOString())}
          max={LAST_DATE}
          error={error}
          onChange={(event) => {
            setValue(event.target.value)
            setError('')
          }}
        />
        <p className="text-sm text-muted">
          {at && (
            <span className="block font-semibold text-ink">
              {at.toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          This is your own time zone ({timeZoneName(at)}). It stays private until then.
        </p>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Schedule</Button>
        </div>
      </form>
    </Dialog>
  )
}
