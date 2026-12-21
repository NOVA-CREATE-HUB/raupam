import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, Eye, EyeOff } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Controller, useForm, type FieldErrors, type FieldPath, type Resolver } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { Dialog } from '../../../components/ui/Dialog'
import { Textarea } from '../../../components/ui/Field'
import { api, ApiError } from '../../../lib/api'
import { formatDateTime, TYPE_NAMES } from '../../../lib/content'
import { onSessionEnd } from '../../../lib/session'
import { useToast } from '../../../lib/toast'
import type { ContentItem, ContentStatus, ContentType } from '../../../lib/types'
import { refreshCounts, useStaff } from '../../session'
import { ConfirmDialog, Panel, StatusBadge } from '../../ui'
import { LiveNotice } from '../LiveNotice'
import { Menu, type MenuItem } from '../Menu'
import { timeAgo } from '../../shell/time'
import { canEdit, clockTime, isAdmin, slugify, TAKE_DOWN, TAKE_DOWN_EFFECT, timeZoneName } from '../shared'
import { dropCopy, keepCopy, keptCopy } from './keptCopy'
import { PreviewPane } from './PreviewPane'
import { RichText } from './RichText'
import { ScheduleDialog } from './ScheduleDialog'
import { SectionBuilder } from './SectionBuilder'
import { SettingsPanel } from './SettingsPanel'
import { useGoingLive, wentLive } from './useGoingLive'
import { useUnsavedGuard } from './useUnsavedGuard'
import { blankValues, changedKeys, formField, schema, toPayload, toValues, type Values } from './values'
import { DetailsFields } from './DetailsFields'
import { SETUP } from '../kinds'
import { setEditingKind } from '../../shell/navigation'

interface Change {
  status?: ContentStatus
  scheduled_for?: string
}

interface Props {
  type: ContentType
  loaded?: ContentItem
  onCreated?: (item: ContentItem) => void
}

/** Turns nested form errors into { "0.heading": "message" }. */
function flatten(errors: unknown, path = ''): Record<string, string> {
  if (!errors || typeof errors !== 'object') return {}
  const { message } = errors as { message?: unknown }
  if (typeof message === 'string') return { [path]: message }
  return Object.assign({}, ...Object.entries(errors).map(([key, value]) => flatten(value, path ? `${path}.${key}` : key)))
}

const doneMessage = (from: ContentStatus | undefined, saved: ContentItem): string => {
  if (from === saved.status) return saved.status === 'published' ? 'Changes published' : 'Saved'
  switch (saved.status) {
    case 'published':
      return 'Published'
    case 'pending':
      return 'Sent for review. An administrator will publish it.'
    case 'scheduled':
      return `Scheduled for ${formatDateTime(saved.scheduled_for!)}`
    case 'archived':
      return 'Archived'
    case 'draft':
      return from === 'published' ? 'Taken off the site. It is a draft again.' : from ? 'Moved to draft' : 'Draft saved'
  }
}

export function Editor({ type, loaded, onCreated }: Props) {
  const staff = useStaff()
  const admin = isAdmin(staff)
  const toast = useToast()
  const navigate = useNavigate()

  const [kept] = useState(() => keptCopy(staff.user_id))
  const [item, setItem] = useState(() => (loaded && kept?.updated_at ? { ...loaded, updated_at: kept.updated_at } : loaded))
  const [restored, setRestored] = useState(Boolean(kept))
  const [autoSlug, setAutoSlug] = useState(!loaded && !kept?.values.slug)
  const [busy, setBusy] = useState<ContentStatus | 'save'>()
  const [preview, setPreview] = useState(false)
  const [live, setLive] = useState<ContentItem>()
  const [scheduling, setScheduling] = useState(false)
  const [confirming, setConfirming] = useState<'draft' | 'archived' | 'delete'>()
  const [problems, setProblems] = useState(0)
  const [conflict, setConflict] = useState<{ current: ContentItem; change: Change }>()

  const form = useForm<Values>({
    defaultValues: loaded ? toValues(loaded) : blankValues(type, staff.user_id),
    // The schema covers the typed-in fields only; the rest are picked from lists and pass through.
    resolver: zodResolver(schema.loose()) as unknown as Resolver<Values>,
  })
  const { register, control, reset, getValues, setValue, setError, formState } = form
  const { errors, isDirty } = formState

  const kind = form.watch('type')
  useEffect(() => {
    setEditingKind(kind)
    return () => setEditingKind(undefined)
  }, [kind])
  const setup = SETUP[kind]
  /** Kinds whose own fields come before the body, which then gets a heading of its own. */
  const hasBlock = ['pillar', 'engine', 'decade', 'module', 'chapter', 'canon'].includes(kind)

  const editable = canEdit(staff, item?.status ?? 'draft')
  const dirty = isDirty && editable
  const guard = useUnsavedGuard(dirty)

  useEffect(() => {
    if (!kept) return
    for (const key of Object.keys(kept.values) as (keyof Values)[]) setValue(key, kept.values[key], { shouldDirty: true })
    dropCopy()
  }, [kept, setValue])

  const onEnd = useEffectEvent(() => {
    if (!dirty) return
    keepCopy({ user_id: staff.user_id, updated_at: item?.updated_at, values: getValues() })
    guard.releaseNow()
  })
  useEffect(() => onSessionEnd(() => onEnd()), [])

  /** The time came while this was open. What is typed here stays, and is not live until it is saved. */
  function goLive(current: ContentItem) {
    setItem(current)
    setLive(current)
    toast(`This went live at ${clockTime(current.updated_at)}.${dirty ? ' Your changes are kept, and not live yet.' : ''}`)
    refreshCounts()
  }
  useGoingLive(item, goLive)

  /** After a save: the stored version becomes the starting point, and anything typed meanwhile stays unsaved. */
  function settle(saved: ContentItem, sent: Values) {
    const now = structuredClone(getValues())
    const typed = changedKeys(now, sent)
    setItem(saved)
    setAutoSlug(false)
    reset(toValues(saved))
    for (const key of typed) setValue(key, now[key], { shouldDirty: true })
  }

  function showProblems(fields: Record<string, string>) {
    for (const [field, message] of Object.entries(fields)) setError(formField(field) as FieldPath<Values>, { message })
    revealProblem()
  }

  /** Problems may sit in the settings, which the preview covers. */
  function revealProblem() {
    setPreview(false)
    setProblems((count) => count + 1)
  }

  useEffect(() => {
    if (problems === 0) return
    // Problems with a whole list have words but no input of their own.
    const first = document.querySelector<HTMLElement>('[data-editor] :is([aria-invalid=true], [role=alert])')
    first?.focus({ preventScroll: true })
    first?.scrollIntoView({ block: 'center' })
  }, [problems])

  async function send(change: Change, over?: ContentItem) {
    const values = structuredClone(getValues())
    const base = over ?? item
    const keys = changedKeys(values, base ? toValues(base) : blankValues(type, ''))
    const status = change.status ?? base?.status ?? 'draft'
    if (base && keys.length === 0 && !change.status) return toast('Everything is already saved')
    if ((status === 'published' || status === 'scheduled') && values.image_url && !values.image_alt.trim()) {
      toast('Describe the image first, for people who cannot see it.', 'error')
      return showProblems({ image_alt: 'Describe what the image shows' })
    }

    if (!values.slug && !slugify(values.title)) {
      toast('This needs an address on the site first.', 'error')
      return showProblems({ slug: 'The title has no letters a to z, so type an address that does, such as unity-day' })
    }

    pressed.current = document.activeElement
    setBusy(change.status ?? 'save')
    try {
      const body = { ...toPayload(values, base ? keys : (Object.keys(values) as (keyof Values)[])), ...change }
      const saved = base
        ? await api.put<ContentItem>(`/content/${base.id}`, { ...body, expected_updated_at: base.updated_at })
        : // A blank address lets the server pick a free one from the title.
          await api.post<ContentItem>('/content', { ...body, status, slug: autoSlug ? '' : values.slug })
      settle(saved, values)
      setRestored(false)
      setConflict(undefined)
      setLive(saved.status === 'published' ? saved : undefined)
      toast(doneMessage(base?.status, saved))
      if (base?.status !== saved.status) refreshCounts()
      if (!base) {
        const { scrollY } = window
        await guard.release()
        onCreated?.(saved)
        navigate(`/admin/content/${saved.id}`, { replace: true })
        requestAnimationFrame(() => window.scrollTo(0, scrollY))
      }
    } catch (failure) {
      await explain(failure instanceof ApiError ? failure : new ApiError(0, 'Something went wrong. Please try again.'), change, base)
    } finally {
      setBusy(undefined)
    }
  }

  async function explain(problem: ApiError, change: Change, base: ContentItem | undefined) {
    if (problem.status === 409) {
      // The same code means "someone else saved" and "that address is taken". The stored version tells which.
      const current = base && (await api.get<ContentItem>(`/admin/content/${base.id}`).catch(() => undefined))
      if (current && wentLive(base, current)) return goLive(current)
      if (current && current.updated_at !== base.updated_at) return setConflict({ current, change })
      toast('That address is already in use.', 'error')
      setAutoSlug(false)
      if (!getValues('slug')) setValue('slug', '')
      return showProblems({ slug: 'Another item has this address. Choose a different one.' })
    }
    toast(problem.message, 'error')
    if (Object.keys(problem.fields).length > 0) showProblems(problem.fields)
  }

  const save = (change: Change = {}) => {
    if (busy || !editable) return
    void form.handleSubmit(
      () => send(change),
      () => {
        toast('Some details need another look.', 'error')
        revealProblem()
      },
    )()
  }

  // The pressed button is switched off while saving, which drops the keyboard's place on the page.
  const pressed = useRef<Element>(null)
  useEffect(() => {
    if (busy) return
    if (pressed.current instanceof HTMLElement && document.activeElement === document.body) pressed.current.focus({ preventScroll: true })
    pressed.current = null
  }, [busy])

  const onShortcut = useEffectEvent((event: KeyboardEvent) => {
    if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== 's') return
    event.preventDefault()
    if (!document.querySelector('dialog[open]')) save()
  })
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onShortcut(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  async function remove() {
    try {
      await api.delete(`/content/${item!.id}`)
      toast(`“${item!.title}” deleted`)
      refreshCounts()
      await guard.release()
      navigate('/admin/content')
    } catch (failure) {
      toast((failure as ApiError).message, 'error')
      setConfirming(undefined)
    }
  }

  const status = item?.status
  const name = TYPE_NAMES[kind].one.toLowerCase()

  /** The one action most likely to come next. */
  const primary: { label: string; change: Change } = !admin
    ? status === 'pending'
      ? { label: 'Save', change: {} }
      : { label: 'Submit for review', change: { status: 'pending' } }
    : status === 'published'
      ? { label: 'Publish changes', change: {} }
      : status === 'scheduled'
        ? { label: 'Save', change: {} }
        : { label: 'Publish', change: { status: 'published' } }
  const quiet = primary.change.status ? (status === 'draft' || !status ? 'Save draft' : 'Save') : undefined

  const more: MenuItem[] = []
  if (admin) {
    if (status === 'scheduled') more.push({ label: 'Publish now', onSelect: () => save({ status: 'published' }) }, { label: 'Change the time', onSelect: () => setScheduling(true) })
    else if (status !== 'published') more.push({ label: 'Schedule', onSelect: () => setScheduling(true) })
    if (status === 'published') more.push({ label: 'Unpublish', onSelect: () => setConfirming('draft') })
    if (status === 'pending' || status === 'scheduled' || status === 'archived') more.push({ label: 'Move to draft', onSelect: () => save({ status: 'draft' }) })
    if (status && status !== 'archived') more.push({ label: 'Archive', onSelect: () => (status === 'published' ? setConfirming('archived') : save({ status: 'archived' })) })
    if (item) more.push({ label: 'Delete', apart: true, onSelect: () => setConfirming('delete') })
  } else if (status === 'pending') more.push({ label: 'Move back to draft', onSelect: () => save({ status: 'draft' }) })

  const title = register('title', {
    onChange: () => setLive(undefined),
  })

  return (
    // --editor-bar: where the sticky toolbars below the action bar begin. The bar has two rows on phones.
    <div data-editor className="@container [--editor-bar:9.5rem] sm:[--editor-bar:8rem]">
      <h1 className="sr-only">
        {item ? (editable ? 'Edit' : 'View') : 'New'} {name}
        {item && `: ${item.title}`}
      </h1>

      <Link to={`/admin/content?type=${kind}`} className="-mt-3 mb-1 inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-ink">
        <ArrowLeft size={16} aria-hidden />
        {TYPE_NAMES[kind].many}
      </Link>

      <div className="sticky top-16 z-20 -mx-4 mb-5 flex h-22 flex-col justify-center gap-x-4 gap-y-2 bg-bg px-4 sm:h-16 sm:flex-row sm:items-center md:-mx-8 md:px-8">
        <div className="flex min-w-0 items-center gap-x-3 text-sm whitespace-nowrap text-muted sm:flex-1">
          <StatusBadge status={status ?? 'draft'} />
          <SaveState item={item} dirty={dirty} busy={Boolean(busy)} editable={editable} />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            aria-pressed={preview}
            aria-label="Preview"
            onClick={() => setPreview(!preview)}
            className="inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-semibold transition-colors hover:bg-line aria-pressed:bg-line max-sm:mr-auto"
          >
            {preview ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
            <span className="max-sm:sr-only">Preview</span>
          </button>
          {editable && quiet && (
            <Button variant="outline" className="whitespace-nowrap max-sm:px-3!" busy={busy === 'save'} disabled={Boolean(busy)} onClick={() => save()}>
              {quiet}
            </Button>
          )}
          {editable && (
            <Button className="whitespace-nowrap max-sm:px-3!" busy={Boolean(busy) && busy === (primary.change.status ?? 'save')} disabled={Boolean(busy)} onClick={() => save(primary.change)}>
              {primary.label}
            </Button>
          )}
          {editable && more.length > 0 && <Menu label="More actions" items={more} />}
        </div>
      </div>

      {live && <LiveNotice item={live} onClose={() => setLive(undefined)} />}
      {status === 'scheduled' && item?.scheduled_for && (
        <p className="mb-5 rounded-lg bg-hold-fill px-5 py-3.5 text-sm text-hold">
          Goes live on <strong>{formatDateTime(item.scheduled_for)}</strong>, your time ({timeZoneName(new Date(item.scheduled_for))}).
        </p>
      )}
      {restored && <p className="mb-5 rounded-lg bg-hold-fill px-5 py-3.5 text-sm text-hold">Your unsaved changes were kept while you were signed out. Save to keep them.</p>}
      {!editable && (
        <p className="mb-5 rounded-lg bg-surface px-5 py-3.5 text-sm shadow-soft">
          {status === 'published' ? 'This is live on the site' : status === 'scheduled' ? 'This is approved and scheduled' : 'This is archived'}, so only an administrator can change it.
          You can read it here and preview it. To suggest a new version, duplicate it from the content list.
        </p>
      )}

      <div className={`grid grid-cols-[minmax(0,1fr)] items-start gap-6 ${preview ? '@4xl:grid-cols-2' : '@4xl:grid-cols-[minmax(0,1fr)_21rem]'}`}>
        <Panel className={preview ? 'hidden @4xl:block' : ''}>
          <fieldset disabled={!editable} className="min-w-0">
            <label className="block">
              <span className="sr-only">Title</span>
              <textarea
                rows={1}
                dir="auto"
                placeholder={`Title of this ${name}`}
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? 'title-error' : undefined}
                {...title}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.preventDefault() // a title is one line
                }}
                className="field-sizing-content block w-full resize-none border-b border-transparent bg-transparent pb-2 font-display text-4xl leading-[1.05] font-medium tracking-tight transition-colors outline-none placeholder:text-muted/80 enabled:hover:border-line focus:border-ink aria-invalid:border-accent md:text-5xl"
              />
            </label>
            {errors.title && (
              <p id="title-error" role="alert" className="mt-2 border-l border-accent pl-3 text-sm font-medium">
                {errors.title.message}
              </p>
            )}
            <div className="mt-6">
              <Textarea
                label={setup.summary.label}
                dir="auto"
                rows={2}
                className="field-sizing-content"
                hint={setup.summary.hint}
                error={errors.summary?.message}
                {...register('summary')}
              />
            </div>
            <DetailsFields form={form} type={kind} disabled={!editable} />
            <Controller
              control={control}
              name="body"
              render={({ field }) =>
                // A kind without a body still shows one that was written before, so nothing is hidden.
                setup.body || field.value ? (
                  <div className={hasBlock ? 'mt-8 flex flex-col gap-3 border-t pt-7' : 'mt-7'}>
                    {hasBlock && (
                      <div>
                        <h2 className="text-2xl">{setup.body ? setup.body.label : 'Body'}</h2>
                        {setup.body && setup.body.hint && <p className="mt-1 text-sm text-muted">{setup.body.hint}</p>}
                      </div>
                    )}
                    <RichText
                      label={setup.body ? setup.body.label : 'Body'}
                      value={field.value}
                      onChange={field.onChange}
                      error={errors.body?.message}
                      disabled={!editable}
                      placeholder={hasBlock ? 'Optional' : 'Start writing here'}
                    />
                  </div>
                ) : (
                  <></>
                )
              }
            />
            <Controller
              control={control}
              name="sections"
              render={({ field }) =>
                kind === 'page' || field.value.length > 0 ? (
                  <div className="mt-10 border-t pt-8">
                    <SectionBuilder value={field.value} onChange={field.onChange} disabled={!editable} errors={flatten(errors.sections as FieldErrors)} />
                  </div>
                ) : (
                  <></>
                )
              }
            />
          </fieldset>
        </Panel>

        {preview ? (
          <PreviewPane control={control} saved={item} />
        ) : (
          <SettingsPanel form={form} item={item} editable={editable} autoSlug={autoSlug} onSlugTouched={() => setAutoSlug(false)} />
        )}
      </div>

      {scheduling && (
        <ScheduleDialog
          current={item?.scheduled_for ?? null}
          onClose={() => setScheduling(false)}
          onSchedule={(scheduled_for) => {
            setScheduling(false)
            save({ status: 'scheduled', scheduled_for })
          }}
        />
      )}
      {confirming && (
        <ConfirmDialog
          open
          {...(confirming === 'delete' ? { title: 'Delete this for good?', confirmLabel: 'Delete' } : TAKE_DOWN[confirming])}
          onClose={() => setConfirming(undefined)}
          onConfirm={() => {
            if (confirming === 'delete') return remove()
            setConfirming(undefined)
            save({ status: confirming })
          }}
        >
          {confirming === 'delete'
            ? 'It will be removed for good and cannot be brought back. To keep a copy out of sight, archive it instead.'
            : TAKE_DOWN_EFFECT}
        </ConfirmDialog>
      )}
      {conflict && (
        <Dialog open onClose={() => setConflict(undefined)} title="Someone else saved this">
          <p className="text-sm">
            It changed {timeAgo(conflict.current.updated_at)}, after you opened it. You can load that version and lose what you have typed, or replace it with
            yours.
          </p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button
              variant="outline"
              onClick={() => {
                setItem(conflict.current)
                reset(toValues(conflict.current))
                setConflict(undefined)
                toast('The newer version is loaded')
              }}
            >
              Load their version
            </Button>
            <Button busy={Boolean(busy)} onClick={() => send(conflict.change, conflict.current)}>
              Replace it with mine
            </Button>
          </div>
        </Dialog>
      )}
      {guard.pending && (
        <Dialog open onClose={guard.stay} title="Leave without saving?">
          <p className="text-sm">What you changed since the last save will be lost.</p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button variant="outline" onClick={guard.leave}>
              Leave without saving
            </Button>
            <Button onClick={guard.stay}>Keep editing</Button>
          </div>
        </Dialog>
      )}
    </div>
  )
}

function SaveState({ item, dirty, busy, editable }: { item: ContentItem | undefined; dirty: boolean; busy: boolean; editable: boolean }) {
  // Keeps "2 minutes ago" true while the page stays open.
  const [, tick] = useState(0)
  const timer = useRef<ReturnType<typeof setInterval>>(undefined)
  useEffect(() => {
    timer.current = setInterval(() => tick((n) => n + 1), 30_000)
    return () => clearInterval(timer.current)
  }, [])

  const saved = item && `Saved ${timeAgo(item.updated_at)}`
  const text = busy ? 'Saving' : !item ? 'Not saved yet' : dirty ? `Unsaved changes. ${saved}` : saved
  return (
    <span role="status" className="truncate" title={item && formatDateTime(item.updated_at)}>
      {editable ? text : `Last saved ${timeAgo(item!.updated_at)}`}
    </span>
  )
}
