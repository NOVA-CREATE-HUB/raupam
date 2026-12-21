import { Controller, useFieldArray } from 'react-hook-form'
import { PAGE_WORDS } from '../../../../backend/src/shared/words'
import { Input, Select, Switch, Textarea } from '../../components/ui/Field'
import { useSettings } from '../../lib/settings'
import type { NotificationSettings } from '../../lib/types'
import { MediaPicker } from '../library/MediaPicker'
import { AddButton, Group, RowTools, TextList } from './Lists'
import type { FormOf } from './SectionForm'
import { SharePreview } from './SharePreview'

export function SeoFields({ form }: { form: FormOf<'seo'> }) {
  const { brand, words } = useSettings().settings
  /** The fixed pages, as Site wording has them. Items made in the CMS carry their own search title and description. */
  const own = (path: string) => (Object.hasOwn(PAGE_WORDS, path) ? PAGE_WORDS[path as keyof typeof PAGE_WORDS] : undefined)
  const nameOf = (path: string) => (own(path) ? words[own(path)!.title] : path)
  const { register, control, formState, watch } = form
  const { errors } = formState
  const { fields, append, move, remove } = useFieldArray({ control, name: 'pages' })
  const { title, description, image_url, pages } = watch()
  const free = Object.keys(PAGE_WORDS).filter((path) => !pages.some((page) => page.path === path))
  return (
    <>
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <Input label="Title" hint={`${title.length} of 70 characters. Used for the home page.`} {...register('title')} error={errors.title?.message} />
          <Textarea label="Description" rows={3} hint={`${description.length} of 200 characters. Used wherever a page has none of its own.`} {...register('description')} error={errors.description?.message} />
          <Controller
            control={control}
            name="image_url"
            render={({ field, fieldState }) => (
              <MediaPicker label="Sharing image" kinds={['image']} hint="Best at 1200 × 630 pixels. Leave empty to use the mural." value={field.value} onChange={field.onChange} error={fieldState.error?.message} />
            )}
          />
        </div>
        <SharePreview title={title} description={description} image={image_url} path="/" />
      </div>

      <Group title="Single pages" hint="A page here goes by this title and description in searches and shared links, instead of its name and description in Site wording. Your own pages (such as the Constitution), programmes, publications, pillars and library items have these in their own editor.">
        <ul className="flex flex-col gap-8">
          {fields.map((field, i) => {
            const page = pages[i] ?? field
            const name = nameOf(page.path)
            const problems = errors.pages?.[i]
            return (
              <li key={field.id} className="border-b pb-8">
                <div className="mb-4 flex items-center justify-between gap-4">
                  <h3 className="min-w-0 truncate text-xl">{name}</h3>
                  <RowTools name={`the ${name} page`} index={i} count={fields.length} onMove={move} onRemove={() => remove(i)} />
                </div>
                <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
                  <div className="flex min-w-0 flex-col gap-5">
                    <Select label="Page" {...register(`pages.${i}.path`)} error={problems?.path?.message}>
                      {[page.path, ...free].map((path) => (
                        <option key={path} value={path}>
                          {nameOf(path)}
                        </option>
                      ))}
                    </Select>
                    <Input label="Title" hint={`${page.title.length} of 70 characters. Empty means “${name} | ${brand.name}”.`} {...register(`pages.${i}.title`)} error={problems?.title?.message} />
                    <Textarea label="Description" rows={3} hint={`${page.description.length} of 200 characters. Empty means the one in Site wording, or the general one above.`} {...register(`pages.${i}.description`)} error={problems?.description?.message} />
                  </div>
                  <SharePreview title={page.title || `${name} | ${brand.name}`} description={page.description || (own(page.path) && words[own(page.path)!.description]) || description} image={image_url} path={page.path} />
                </div>
              </li>
            )
          })}
        </ul>
        {free.length > 0 && <AddButton onClick={() => append({ path: free[0]!, title: '', description: '' })}>Add a page</AddButton>}
      </Group>
    </>
  )
}

type Toggle = Exclude<keyof NotificationSettings, 'admin_emails' | 'admin_phones'>
const TO_VISITORS: [Toggle, string, string][] = [
  ['confirm_submission_email', 'Thank-you email', 'Sent to each person who writes through the site.'],
  ['confirm_submission_sms', 'Thank-you SMS', 'Only to people who agreed to texts and gave a Ghanaian number.'],
  ['welcome_subscriber_email', 'Welcome email', 'Sent to each new subscriber.'],
  ['email_subscribers_on_publish', 'Email subscribers about new items', 'Goes to every subscriber when a publication or programme is published. Sample items are left out.'],
]
const TO_STAFF: [Toggle, string][] = [
  ['alert_submission_email', 'Email when a message arrives'],
  ['alert_submission_sms', 'SMS when a message arrives'],
  ['alert_publish_email', 'Email when something is published'],
  ['alert_publish_sms', 'SMS when something is published'],
  ['alert_subscriber_email', 'Email when somebody subscribes, with what they told us'],
]

export function NotificationFields({ form }: { form: FormOf<'notifications'> }) {
  const { control, watch, setValue, formState } = form
  const { errors, isSubmitted } = formState
  const values = watch()
  const setList = (name: 'admin_emails' | 'admin_phones') => (next: string[]) => setValue(name as never, next as never, { shouldDirty: true, shouldValidate: isSubmitted })
  const unheardEmail = !values.admin_emails.length && (values.alert_submission_email || values.alert_publish_email || values.alert_subscriber_email)
  const unheardSms = !values.admin_phones.length && (values.alert_submission_sms || values.alert_publish_sms)
  const toggle = (name: Toggle, label: string, hint?: string) => (
    <div key={name} className="py-3 first:pt-0">
      <Controller control={control} name={name} render={({ field }) => <Switch label={label} hint={hint} checked={field.value} onChange={field.onChange} />} />
    </div>
  )
  return (
    <>
      <div className="divide-y divide-line">{TO_VISITORS.map(([name, label, hint]) => toggle(name, label, hint))}</div>
      <Group title="Alerts to your team" hint="Sent to the addresses and numbers below. Visitors never see them.">
        <div className="divide-y divide-line">{TO_STAFF.map(([name, label]) => toggle(name, label))}</div>
        {(unheardEmail || unheardSms) && (
          <p className="border-l border-accent pl-3 text-sm font-medium">
            Some alerts are on, but there is nobody to send them to. Add {unheardEmail && unheardSms ? 'an email address and a phone number' : unheardEmail ? 'an email address' : 'a phone number'}.
          </p>
        )}
        <div className="grid gap-8 md:grid-cols-2">
          <TextList label="Email address" addLabel="Add an email address" max={10} values={values.admin_emails} onChange={setList('admin_emails')} errors={errors.admin_emails as never} input={{ type: 'email' }} />
          <TextList label="Phone number" addLabel="Add a phone number" max={10} values={values.admin_phones} onChange={setList('admin_phones')} errors={errors.admin_phones as never} input={{ type: 'tel' }} />
        </div>
      </Group>
    </>
  )
}
