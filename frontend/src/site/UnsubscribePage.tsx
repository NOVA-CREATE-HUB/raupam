import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button, ButtonLink } from '../components/ui/Button'
import { api, ApiError } from '../lib/api'
import { useWords } from '../lib/settings'
import { usePageMeta } from '../lib/usePageMeta'

/** Asks first. Mail scanners open every link in an email, so opening this page must not unsubscribe anyone. */
export default function UnsubscribePage() {
  const words = useWords()
  usePageMeta(words('unsubscribe.title'))
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (state === 'done') heading.current?.focus()
  }, [state])

  const confirm = async () => {
    setState('busy')
    setError('')
    try {
      await api.post('/newsletter/unsubscribe', { token })
      setState('done')
    } catch (problem) {
      setError(problem instanceof ApiError ? (problem.fields.token ?? problem.message) : 'Something went wrong. Please try again.')
      setState('idle')
    }
  }

  return (
    <div className="frame flex min-h-[70dvh] flex-col justify-center py-24">
      <h1 ref={heading} tabIndex={-1} className="max-w-4xl text-[clamp(3rem,8vw,7rem)] leading-[0.9] wrap-anywhere outline-none">
        {words(!token ? 'unsubscribe.broken_heading' : state === 'done' ? 'unsubscribe.done_heading' : 'unsubscribe.ask_heading')}
      </h1>
      <div className="mt-8 flex max-w-xl flex-col items-start gap-8 text-lg text-muted">
        {!token && (
          <>
            <p>{words('unsubscribe.broken_text')}</p>
            <ButtonLink to="/" variant="outline">
              {words('missing.button')}
            </ButtonLink>
          </>
        )}
        {token && state === 'done' && (
          <>
            <p>{words('unsubscribe.done_text')}</p>
            <ButtonLink to="/" variant="outline">
              {words('missing.button')}
            </ButtonLink>
          </>
        )}
        {token && state !== 'done' && (
          <>
            <p>{words('unsubscribe.ask_text')}</p>
            {error && (
              <p role="alert" className="border-l border-accent pl-3 text-base font-medium text-ink">
                {error}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-4">
              <Button busy={state === 'busy'} onClick={confirm}>
                {words('unsubscribe.button')}
              </Button>
              <Link to="/" className="inline-flex min-h-11 items-center px-3 text-sm font-semibold text-ink underline decoration-line underline-offset-8 hover:decoration-accent">
                {words('unsubscribe.keep')}
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
