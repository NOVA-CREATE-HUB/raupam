import type { ReactNode } from 'react'
import { Controller, type FieldErrors, type UseFormReturn } from 'react-hook-form'
import { CHAPTER_LEVELS, KINDS, LIBRARY_COLLECTIONS, PUBLICATION_TYPES, type Kind } from '../../../../../backend/src/shared/kinds'
import { Input, Select, Switch, Textarea } from '../../../components/ui/Field'
import type { ContentItem, Page } from '../../../lib/types'
import { useApi } from '../../../lib/useApi'
import { MediaPicker } from '../../library/MediaPicker'
import { TextList } from '../../settings/Lists'
import type { Values } from './values'

type Form = UseFormReturn<Values>
type DetailPath = `details.${string}`

/** The message for one field of the details, wherever it sits in the error tree. */
function errorAt(errors: FieldErrors<Values>, ...path: (string | number)[]): string | undefined {
  let at: unknown = errors.details
  for (const key of path) at = at && typeof at === 'object' ? (at as Record<string | number, unknown>)[key] : undefined
  return at && typeof at === 'object' && 'message' in at ? (at as { message?: string }).message : undefined
}

/** Problems with the lines of a list, by position, in the shape TextList reads. */
function listErrors(errors: FieldErrors<Values>, field: string) {
  const at = (errors.details as Record<string, unknown> | undefined)?.[field]
  return at as Parameters<typeof TextList>[0]['errors']
}

interface FieldProps {
  form: Form
  field: string
  label: string
  hint?: string
  disabled: boolean
}

function TextField({ form, field, label, hint, disabled, long }: FieldProps & { long?: boolean }) {
  const { errors } = form.formState
  const Control = long ? Textarea : Input
  return (
    <Controller
      control={form.control}
      name={`details.${field}` as DetailPath}
      render={({ field: input }) => (
        <Control
          label={label}
          hint={hint}
          dir="auto"
          {...(long ? { rows: 3, className: 'field-sizing-content' } : {})}
          value={(input.value as string | undefined) ?? ''}
          onChange={(event) => input.onChange(event.target.value)}
          onBlur={input.onBlur}
          disabled={disabled}
          error={errorAt(errors, field)}
        />
      )}
    />
  )
}

function ListField({ form, field, label, one, hint, disabled }: FieldProps & { one: string }) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 text-sm font-semibold">{label}</legend>
      <Controller
        control={form.control}
        name={`details.${field}` as DetailPath}
        render={({ field: list }) => (
          <TextList
            label={one}
            addLabel={`Add ${one.toLowerCase()}`}
            ordered
            max={20}
            hint={hint}
            disabled={disabled}
            values={(list.value as string[] | undefined) ?? []}
            onChange={list.onChange}
            errors={listErrors(form.formState.errors, field)}
          />
        )}
      />
    </fieldset>
  )
}

/** A titled block of the kind's own fields, in the main column under the summary. */
function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="mt-8 flex flex-col gap-6 border-t pt-7">
      <h2 className="text-2xl">{title}</h2>
      {children}
    </section>
  )
}

/** The fields that make up the content of the short kinds: a pillar's mission, an engine's outputs and so on. */
export function DetailsFields({ form, type, disabled }: { form: Form; type: Kind; disabled: boolean }) {
  const { errors } = form.formState
  const common = { form, disabled }
  switch (type) {
    case 'pillar':
      return (
        <Block title="The pillar">
          <div className="grid gap-6 @xl:grid-cols-[9rem_minmax(0,1fr)]">
            <Controller
              control={form.control}
              name="details.number"
              render={({ field }) => (
                <Input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={12}
                  label="Number"
                  hint="1 to 12. Sets the order."
                  value={Number(field.value) || ''}
                  onChange={(event) => field.onChange(event.target.value === '' ? 0 : Number(event.target.value))}
                  disabled={disabled}
                  error={errorAt(errors, 'number')}
                />
              )}
            />
            <TextField {...common} field="metric" label="Output metric" hint="How the pillar’s progress is measured." />
          </div>
          <TextField {...common} field="mission" label="Mission" long />
          <ListField {...common} field="structures" label="Core structures" one="Structure" />
          <TextField {...common} field="deployment" label="Deployment" hint="Where and how the pillar is put to work, for example at campus level." long />
        </Block>
      )
    case 'engine':
      return (
        <Block title="The engine">
          <TextField {...common} field="purpose" label="Purpose" long />
          <ListField {...common} field="institutions" label="Institutions" one="Institution" />
          <ListField {...common} field="outputs" label="Outputs" one="Output" />
          <TextField {...common} field="metric" label="Success metric" />
        </Block>
      )
    case 'decade':
      return (
        <Block title="The decade">
          <TextField {...common} field="decade" label="Decade" hint="Shown before the title, such as “First decade”." />
          <ListField {...common} field="sectors" label="Sectors" one="Sector" />
        </Block>
      )
    case 'module':
      return (
        <Block title="The module">
          <TextField {...common} field="purpose" label="Purpose" long />
          <ListField {...common} field="contents" label="Contents" one="Line" hint="What the module covers, one line each." />
        </Block>
      )
    case 'chapter':
      return (
        <Block title="The chapter">
          <div className="grid gap-6 @xl:grid-cols-2">
            <Controller
              control={form.control}
              name="details.level"
              render={({ field }) => (
                <Select label="Type" value={String(field.value ?? 'national')} onChange={(event) => field.onChange(event.target.value)} disabled={disabled} error={errorAt(errors, 'level')}>
                  {(['national', 'campus', 'high_school'] as const).map((level) => (
                    <option key={level} value={level}>
                      {CHAPTER_LEVELS[level]}
                    </option>
                  ))}
                </Select>
              )}
            />
            <TextField {...common} field="country" label="Country" />
          </div>
          <Controller
            control={form.control}
            name="details.contact_email"
            render={({ field }) => (
              <Input
                type="email"
                label="Contact email"
                hint="Shown in the chapter finder. Leave empty to show none."
                autoCapitalize="none"
                spellCheck={false}
                value={String(field.value ?? '')}
                onChange={(event) => field.onChange(event.target.value)}
                disabled={disabled}
                error={errorAt(errors, 'contact_email')}
              />
            )}
          />
        </Block>
      )
    case 'canon':
      return (
        <Block title="The PDF">
          <Controller
            control={form.control}
            name="media_url"
            render={({ field }) => (
              <MediaPicker
                label="PDF"
                kinds={['document']}
                value={field.value}
                onChange={field.onChange}
                error={form.formState.errors.media_url?.message}
                hint="Upload a PDF or choose one from the library. Visitors can open and download it. Leave empty until it is ready."
              />
            )}
          />
        </Block>
      )
    default:
      return null
  }
}

/** Pillars by number, for the pickers. Drafts are listed too, so work can be filed before a pillar goes live. */
export function usePillars() {
  const { data, error, reload } = useApi<Page<ContentItem>>('/admin/content?type=pillar&limit=50&sort=title&direction=asc')
  const pillars = data?.items
    .filter((item) => item.status !== 'archived')
    .sort((a, b) => (Number((a.details as { number?: number }).number) || 99) - (Number((b.details as { number?: number }).number) || 99))
  return { pillars, error, reload }
}

export const pillarLabel = (pillar: Pick<ContentItem, 'title' | 'details' | 'status'>) => {
  const number = (pillar.details as { number?: number }).number
  return `${number ? `${number}. ` : ''}${pillar.title}${pillar.status === 'published' ? '' : ` (${pillar.status === 'pending' ? 'in review' : pillar.status})`}`
}

function PillarPicker({ form, disabled }: { form: Form; disabled: boolean }) {
  const { pillars, error } = usePillars()
  return (
    <Controller
      control={form.control}
      name="pillar_id"
      render={({ field }) => (
        <Select
          label="Pillar"
          hint={error ? `The pillars did not load: ${error.message}` : 'The pillar it belongs to. It is listed on that pillar’s page.'}
          value={field.value ?? ''}
          onChange={(event) => field.onChange(event.target.value || null)}
          disabled={disabled}
          error={form.formState.errors.pillar_id?.message}
        >
          <option value="">No pillar</option>
          {/* Until the list arrives, the chosen pillar keeps its place. */}
          {field.value && !pillars?.some(({ id }) => id === field.value) && <option value={field.value}>{pillars ? 'A pillar that is archived or deleted' : 'Loading…'}</option>}
          {pillars?.map((pillar) => (
            <option key={pillar.id} value={pillar.id}>
              {pillarLabel(pillar)}
            </option>
          ))}
        </Select>
      )}
    />
  )
}

/** The flagship on the site now, if it is another publication. */
function useOtherFlagship(id: string | undefined) {
  const { data } = useApi<Page<ContentItem>>('/admin/content?type=story&status=published&limit=200')
  return data?.items.find((item) => (item.details as { flagship?: boolean }).flagship && item.id !== id)
}

function FlagshipSwitch({ form, item, disabled }: { form: Form; item: ContentItem | undefined; disabled: boolean }) {
  const other = useOtherFlagship(item?.id)
  return (
    <Controller
      control={form.control}
      name="details.flagship"
      render={({ field }) => (
        <div className="flex flex-col gap-2">
          <Switch
            label="Flagship"
            hint="Shown at the top of Publications, larger than the rest."
            checked={Boolean(field.value)}
            onChange={field.onChange}
            disabled={disabled}
          />
          <p className={`rounded-md p-3 text-sm ${field.value && other ? 'bg-hold-fill text-hold' : 'bg-bg text-muted'}`}>
            There is one flagship at a time.{' '}
            {other
              ? field.value
                ? `When this is published, it takes over from “${other.title}”, which becomes an ordinary publication.`
                : `The flagship now is “${other.title}”. Switch this on to replace it when this is published.`
              : 'No publication is the flagship now.'}
          </p>
        </div>
      )}
    />
  )
}

/** Where a programme, publication or library item belongs: shown at the top of the settings column. */
export function PlacementFields({ form, type, item, disabled }: { form: Form; type: Kind; item: ContentItem | undefined; disabled: boolean }) {
  const { errors } = form.formState
  if (type === 'initiative')
    return (
      <>
        <PillarPicker form={form} disabled={disabled} />
        <Controller
          control={form.control}
          name="details.level"
          render={({ field }) => (
            <Select label="Chapter level" value={String(field.value ?? '')} onChange={(event) => field.onChange(event.target.value)} disabled={disabled} error={errorAt(errors, 'level')}>
              <option value="">Any level</option>
              {Object.entries(CHAPTER_LEVELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        />
      </>
    )
  if (type === 'story')
    return (
      <>
        <Controller
          control={form.control}
          name="details.kind"
          render={({ field }) => (
            <Select label="Type" value={String(field.value ?? 'note')} onChange={(event) => field.onChange(event.target.value)} disabled={disabled} error={errorAt(errors, 'kind')}>
              {Object.entries(PUBLICATION_TYPES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        />
        <PillarPicker form={form} disabled={disabled} />
        <FlagshipSwitch form={form} item={item} disabled={disabled} />
      </>
    )
  if (type === 'gallery')
    return (
      <Controller
        control={form.control}
        name="details.collection"
        render={({ field }) => (
          <Select
            label="Library tab"
            hint={`Where it shows in the ${KINDS.gallery.many}.`}
            value={String(field.value ?? 'mural')}
            onChange={(event) => field.onChange(event.target.value)}
            disabled={disabled}
            error={errorAt(errors, 'collection')}
          >
            {Object.entries(LIBRARY_COLLECTIONS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        )}
      />
    )
  return null
}
