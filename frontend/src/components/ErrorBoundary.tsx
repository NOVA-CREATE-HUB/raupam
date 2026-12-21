import { Component, type ReactNode } from 'react'

/**
 * Shows a way on when a page breaks while it is being drawn, or when its code cannot be fetched.
 * It uses no settings, since those may be what went wrong. Going to another address (`at`) tries again.
 */
export class ErrorBoundary extends Component<{ at: string; children: ReactNode }, { broken: boolean }> {
  override state = { broken: false }

  static getDerivedStateFromError() {
    return { broken: true }
  }

  override componentDidUpdate(before: { at: string }) {
    if (this.state.broken && before.at !== this.props.at) this.setState({ broken: false })
  }

  override render() {
    if (!this.state.broken) return this.props.children
    return (
      <div role="alert" className="frame flex min-h-[70dvh] flex-col items-start justify-center gap-6 py-24">
        <h1 className="text-5xl md:text-6xl">This page did not open properly.</h1>
        <p className="max-w-md text-lg text-muted">The fault is ours, not yours. Loading it again often helps.</p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="button" onClick={() => window.location.reload()} className="min-h-11 bg-button px-6 py-3 text-sm font-semibold text-on-button transition-colors duration-300 hover:bg-ink hover:text-bg">
            Load it again
          </button>
          <a href="/" className="inline-flex min-h-11 items-center text-sm font-semibold underline decoration-accent underline-offset-8">
            Go to the home page
          </a>
        </div>
      </div>
    )
  }
}
