import { TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Controller, type UseFormReturn } from 'react-hook-form'
import { Input, Select, Switch, Textarea } from '../../../components/ui/Field'
import { pathOf } from '../../../lib/content'
import type { ContentItem, Page, Profile } from '../../../lib/types'
import { useApi } from '../../../lib/useApi'
import { MediaPicker } from '../../library/MediaPicker'
import { useStaff } from '../../session'
import { Panel } from '../../ui'
import { KINDS, type Kind } from '../../../../../backend/src/shared/kinds'
import { blankDetails, hasOwnPage, KIND_GROUPS, linksPillar, SETUP } from '../kinds'
import { isAdmin, LAST_DATE, slugify, timeZoneName } from '../shared'
import { PlacementFields } from './DetailsFields'
import { SearchPreview } from './SearchPreview'
import { TermPicker } from './TermPicker'
import type { Values } from './values'

interface Props {
  form: UseFormReturn<Values>
  item: ContentItem | undefined
  editable: boolean
  /** The address still follows the title. */
  autoSlug: boolean
  onSlugTouched: () => void
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-5 border-t py-6 first:border-0 first:pt-0 last:pb-0">
      <h2 className="text-2xl">{title}</h2>
      {children}
    </section>
  )
}

export function SettingsPanel({ form, item, editable, autoSlug, onSlugTouched }: Props) {
  const staff = useStaff()
  const admin = isAdmin(staff)
  const team = useApi<Page<Profile>>(admin ? '/team' : null)
  const { register, control, watch, setValue, formState } = form
  const { errors } = formState
  const [type, title, typedSlug, summary, image_url, author_id, seoTitle, seoDescription] = watch([
    'type',
    'title',
    'slug',
    'summary',
    'image_url',
    'author_id',
    'seo_title',
    'seo_description',
  ])
  const slug = autoSlug ? slugify(title) : typedSlug
  const wasLive = Boolean(item?.published_at)
  const slugChanges = item?.status === 'published' && slug !== item.slug

  const setup = SETUP[type]
  const people = team.data?.items ?? []

  /** A new kind starts its own fields afresh. What was typed into the shared ones stays. */
  const changeKind = (next: Kind) => {
    setValue('type', next, { shouldDirty: true })
    setValue('details', blankDetails(next) as Record<string, unknown>, {
      shouldDirty: true,
    })
    if (!linksPillar(next)) setValue('pillar_id', null, { shouldDirty: true })
  }
  const placement = type === 'initiative' || type === 'story' || type === 'gallery'
  const author = people.find(({ user_id }) => user_id === author_id)

  return (
    // Beside the text it stays in view and scrolls by itself, without moving the page:
    // it is as tall as the room below the action bar before anything is scrolled. Under the text, on a small screen, it scrolls with the page.
    <Panel className="@4xl:sticky @4xl:top-(--editor-bar) @4xl:max-h-[max(20rem,calc(100dvh-15rem))] @4xl:overflow-y-auto @4xl:overscroll-contain @4xl:[scrollbar-width:thin]">
      <fieldset disabled={!editable} aria-label="Settings" className="min-w-0">
        {placement && (
          <Group title={type === 'gallery' ? 'Library' : 'Where it belongs'}>
            <PlacementFields form={form} type={type} item={item} disabled={!editable} />
          </Group>
        )}

        <Group title="Address">
          {!wasLive && (
            <Select
              label="Kind"
              value={type}
              onChange={(event) => changeKind(event.target.value as Kind)}
              hint={item ? 'Changing the kind clears the fields only the old kind has.' : undefined}
            >
              {KIND_GROUPS.map(({ heading, kinds }) => (
                <optgroup key={heading} label={heading}>
                  {kinds.map((name) => (
                    <option key={name} value={name}>
                      {KINDS[name].one}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          )}
          <Input
            label="Address on the site"
            value={slug}
            error={errors.slug?.message}
            hint={!slug && title.trim() ? 'This title has no letters a to z, so type an address that does, such as unity-day' : undefined}
            spellCheck={false}
            autoCapitalize="none"
            onChange={(event) => {
              onSlugTouched()
              setValue('slug', event.target.value.toLowerCase().replace(/\s+/g, '-'), { shouldDirty: true, shouldValidate: Boolean(errors.slug) })
            }}
          />
          <p className="-mt-2 text-sm break-all text-muted">{window.location.origin + pathOf({ type, slug: slug || '…' })}</p>
          {!hasOwnPage(type) && (
            <p className="-mt-2 text-sm text-muted">
              This kind has no page of its own. It is shown within {KINDS[type].path === '/join' ? 'the join page' : 'its section'}, and the address links
              straight to it there.
            </p>
          )}
          {slugChanges && (
            <p className="flex gap-2.5 rounded-md bg-hold-fill p-3 text-sm text-hold">
              <TriangleAlert size={17} className="mt-0.5 shrink-0" aria-hidden />
              This page is live. The menu and the foot of the site follow it to the new address, but links people have already shared to the old one will stop working.
            </p>
          )}
        </Group>

        {setup.image && (
          <Group title="Main image">
            <Controller
              control={control}
              name="image_url"
              render={({ field }) => (
                <MediaPicker
                  label="Image"
                  kinds={['image']}
                  value={field.value}
                  error={errors.image_url?.message}
                  onChange={(url, media) => {
                    field.onChange(url)
                    // A new picture needs its own description, never the last one's.
                    setValue('image_alt', url ? (media?.alt ?? '') : '', {
                      shouldDirty: true,
                      shouldValidate: Boolean(errors.image_alt),
                    })
                  }}
                />
              )}
            />
            {image_url && (
              <Textarea
                label="What the image shows"
                rows={2}
                className="field-sizing-content"
                hint="Read aloud to people who cannot see it. Needed before publishing."
                error={errors.image_alt?.message}
                {...register('image_alt')}
              />
            )}
          </Group>
        )}

        {setup.terms && (
          <Group title="Categories and tags">
            <Controller
              control={control}
              name="categories"
              render={({ field }) => (
                <TermPicker
                  label="Categories"
                  one="category"
                  path="/categories"
                  value={field.value}
                  onChange={field.onChange}
                  canCreate={admin && editable}
                  error={errors.categories?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="tags"
              render={({ field }) => (
                <TermPicker
                  label="Tags"
                  one="tag"
                  path="/tags"
                  value={field.value}
                  onChange={field.onChange}
                  canCreate={admin && editable}
                  error={errors.tags?.message}
                />
              )}
            />
          </Group>
        )}

        {type === 'initiative' && (
          <Group title="Date and place">
            <Input
              type="datetime-local"
              max={LAST_DATE}
              label="When (optional)"
              hint={`Your time zone: ${timeZoneName()}`}
              error={errors.event_date?.message}
              {...register('event_date')}
            />
            <Input label="Where (optional)" error={errors.location?.message} {...register('location')} />
          </Group>
        )}

        {setup.media === 'video-document' && (
          <Group title="Video or document">
            <Controller
              control={control}
              name="media_url"
              render={({ field }) => (
                <MediaPicker
                  label="Video or document"
                  kinds={['video', 'document']}
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.media_url?.message}
                  hint="Shown with the text on its page"
                />
              )}
            />
          </Group>
        )}

        <Group title="In lists">
          {setup.featured && (
            <Controller
              control={control}
              name="is_featured"
              render={({ field }) => (
                <Switch label="Featured" hint="Comes before the others in its list" checked={field.value} onChange={field.onChange} disabled={!editable} />
              )}
            />
          )}
          <Controller
            control={control}
            name="is_sample"
            render={({ field }) => (
              <Switch
                label="Sample"
                hint="Marks this as an example RAU-PAM has not confirmed yet"
                checked={field.value}
                onChange={field.onChange}
                disabled={!editable}
              />
            )}
          />
          {type === 'pillar' ? (
            <p className="text-sm text-muted">Pillars are listed by their number.</p>
          ) : type === 'story' ? (
            <p className="text-sm text-muted">Publications are listed by date, the newest first. The flagship stands on top.</p>
          ) : (
            setup.ordered && (
            <Input
              type="number"
              inputMode="numeric"
              label="Order"
              hint={`Lower numbers come first. You can also reorder in the list of ${KINDS[type].many.toLowerCase()}.`}
              error={errors.sort_order?.message}
              {...register('sort_order', { valueAsNumber: true })}
            />
            )
          )}
          {admin && (
            <Select
              label="Author"
              value={author_id ?? ''}
              onChange={(event) =>
                setValue('author_id', event.target.value || null, {
                  shouldDirty: true,
                })
              }
            >
              <option value="">No author</option>
              {author_id && !author && <option value={author_id}>{item?.author_name || staff.full_name || staff.email}</option>}
              {people.map(({ user_id, full_name, email }) => (
                <option key={user_id} value={user_id}>
                  {full_name || email}
                </option>
              ))}
            </Select>
          )}
        </Group>

        {hasOwnPage(type) && (
          <Group title="Search and sharing">
            <Input
              label="Title in search results"
              placeholder={title}
              hint={<Count text={seoTitle || title} max={60} fallback={!seoTitle && 'Uses the title.'} />}
              error={errors.seo_title?.message}
              {...register('seo_title')}
            />
            <Textarea
              label="Description"
              rows={3}
              placeholder={summary}
              hint={<Count text={seoDescription || summary} max={155} fallback={!seoDescription && 'Uses the summary.'} />}
              error={errors.seo_description?.message}
              {...register('seo_description')}
            />
            <SearchPreview control={control} />
          </Group>
        )}
      </fieldset>
    </Panel>
  )
}

/** Advice, not a limit: search engines cut longer texts off. */
function Count({ text, max, fallback }: { text: string; max: number; fallback: string | false }) {
  const { length } = text
  return (
    <>
      {fallback && `${fallback} `}
      {length > max ? `${length} characters. Search engines usually cut it off after ${max}.` : `${length} of ${max} characters`}
    </>
  )
}
