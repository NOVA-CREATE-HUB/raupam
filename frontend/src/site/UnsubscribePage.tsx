import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button, ButtonLink } from '../components/ui/Button'
import { api, ApiError } from '../lib/api'
import { usePageMeta } from '../lib/usePageMeta'

/** Asks first. Mail scanners open every link in an email, so opening this page must not unsubscribe anyone. */
export default function UnsubscribePage() {
  usePageMeta('Unsubscribe')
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
      <h1 ref={heading} tabIndex={-1} className="max-w-4xl text-[clamp(3rem,8vw,7rem)] leading-[0.9] outline-none">
        {!token ? 'This link is incomplete.' : state === 'done' ? 'You are unsubscribed.' : 'Stop our emails?'}
      </h1>
      <div className="mt-8 flex max-w-xl flex-col items-start gap-8 text-lg text-muted">
        {!token && (
          <>
            <p>The address is missing the part that says which subscription to stop. Open the unsubscribe link again from one of our emails.</p>
            <ButtonLink to="/" variant="outline">
              Go to the home page
            </ButtonLink>
          </>
        )}
        {token && state === 'done' && (
          <>
            <p>We will not send you any more updates. If you change your mind, you can subscribe again at any time.</p>
            <ButtonLink to="/" variant="outline">
              Go to the home page
            </ButtonLink>
          </>
        )}
        {token && state !== 'done' && (
          <>
            <p>You will no longer get RAU-PAM updates by email. Replies to messages you send us are not affected.</p>
            {error && (
              <p role="alert" className="border-l border-accent pl-3 text-base font-medium text-ink">
                {error}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-4">
              <Button busy={state === 'busy'} onClick={confirm}>
                Unsubscribe
              </Button>
              <Link to="/" className="inline-flex min-h-11 items-center px-3 text-sm font-semibold text-ink underline decoration-line underline-offset-8 hover:decoration-accent">
                Keep getting updates
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
