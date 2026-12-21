import type { ApiError } from '../lib/api'

/** Holds a section's place while it loads, and offers another try if it fails. */
export function HomeStatus({ name, error, retry }: { name: string; error?: ApiError; retry: () => void }) {
  if (!error) return <div className="min-h-[36rem]" aria-busy="true" />
  return (
    <div className="frame flex flex-wrap items-center gap-x-6 py-10" role="alert">
      <p className="text-muted">
        We could not load the {name}. {error.message}
      </p>
      <button onClick={retry} className="min-h-11 text-sm font-semibold underline decoration-accent underline-offset-8">
        Try again
      </button>
    </div>
  )
}
