import { ArrowUpRight } from 'lucide-react'
import type { FormEventHandler, ReactNode, Ref } from 'react'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { Notice } from '../library/Notice'
import { Panel } from '../ui'

export function ViewOnSite({ path }: { path: string }) {
  return (
    <a href={path} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline decoration-line underline-offset-8 hover:decoration-accent">
      View on site
      <ArrowUpRight size={15} aria-hidden="true" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

interface SectionFrameProps {
  title: string
  description: string
  /** Where on the public site the result can be seen. */
  sitePath?: string
  dirty: boolean
  busy: boolean
  saved: boolean
  /** Why the last attempt to save did not work. */
  problem: string
  /** There when somebody else saved this section after it was opened here. */
  conflict?: { loadNewer: () => Promise<void>; replace: () => Promise<void>; close: () => void }
  onSubmit: FormEventHandler<HTMLFormElement>
  onDiscard: () => void
  ref: Ref<HTMLFormElement>
  children: ReactNode
}

/** The panel around one section, with the bar that saves it. The bar follows the page while there is something to save. */
export function SectionFrame({ title, description, sitePath, dirty, busy, saved, problem, conflict, onSubmit, onDiscard, ref, children }: SectionFrameProps) {
  return (
    <form ref={ref} onSubmit={onSubmit} noValidate>
      <Panel>
        <div className="mb-7 flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
          <div>
            <h2 className="text-3xl">{title}</h2>
            <p className="mt-1.5 max-w-[56ch] text-sm text-muted">{description}</p>
          </div>
          {sitePath && <ViewOnSite path={sitePath} />}
        </div>
        <div className="flex flex-col gap-6">{children}</div>
        <div className={`${dirty ? 'sticky bottom-0 z-10' : ''} -mx-5 mt-8 -mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-b-lg border-t bg-surface px-5 py-4 md:-mx-7 md:-mb-7 md:px-7`}>
          {problem && dirty && (
            <div className="mb-2 w-full">
              <Notice kind="error">{problem}</Notice>
            </div>
          )}
          <Button type="submit" busy={busy} disabled={!dirty}>
            Save {title.toLowerCase()}
          </Button>
          {dirty && !busy && (
            <Button variant="quiet" onClick={onDiscard}>
              Discard changes
            </Button>
          )}
          <p role="status" className="text-sm text-muted">
            {dirty ? 'Not saved yet' : !saved ? '' : sitePath ? 'Saved. The site shows it now.' : 'Saved.'}
          </p>
        </div>
      </Panel>
      {conflict && (
        <Dialog open onClose={conflict.close} title="Someone else changed this">
          <p className="text-sm">
            “{title}” was saved from another window or by a colleague after you opened it here. You can load that version and lose what you have changed, or replace it with yours.
          </p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button variant="outline" disabled={busy} onClick={conflict.loadNewer}>
              Load the newer version
            </Button>
            <Button busy={busy} onClick={conflict.replace}>
              Save mine anyway
            </Button>
          </div>
        </Dialog>
      )}
    </form>
  )
}

/** Takes people to the first marked field after an attempt to save. */
export function showFirstProblem(form: HTMLFormElement | null) {
  const wrong = form?.querySelector<HTMLElement>('[aria-invalid=true]')
  wrong?.focus({ preventScroll: true })
  wrong?.scrollIntoView({ block: 'center' })
}
