import { Skeleton } from '../ui'

/**
 * The shape of the CMS while it starts: the menu, the top bar and a page of placeholders. Shown instead
 * of a blank screen while the account is checked and the screen's code arrives, which on a sleeping
 * server can take several seconds.
 */
export function AdminLoading() {
  return (
    <div className="flex min-h-dvh" role="status" aria-label="Loading the CMS">
      <div className="sticky top-0 hidden h-dvh w-64 shrink-0 bg-rail lg:block" aria-hidden="true" />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="h-16 border-b" aria-hidden="true" />
        <div className="mx-auto w-full max-w-[96rem] px-4 pt-7 md:px-8 md:pt-10 2xl:px-12">
          <div className="mb-8 h-12 w-64 max-w-full animate-pulse rounded-md bg-line" aria-hidden="true" />
          <Skeleton rows={6} />
        </div>
      </div>
    </div>
  )
}
