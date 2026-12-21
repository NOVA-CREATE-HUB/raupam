import { AnimatePresence, motion } from 'framer-motion'
import { Link, useLocation } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { chooseCookies, useAskingAboutCookies, useCookieChoice } from '../lib/consent'
import { useSettings, useWords } from '../lib/settings'

/** Asks once, at the foot of the screen, whether outside video players may load. Never over a CMS preview. */
export function CookieBanner() {
  const { features } = useSettings().settings
  const words = useWords()
  const choice = useCookieChoice()
  const asking = useAskingAboutCookies()
  const { pathname } = useLocation()
  const open = features.cookie_banner && !pathname.startsWith('/preview/') && (asking || !choice)
  const privacy = words('footer.privacy_link')

  return (
    <AnimatePresence>
      {open && (
        <motion.section
          role="region"
          aria-label={words('cookies.label')}
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 24, opacity: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-3xl border bg-bg/80 p-5 shadow-[0_1.5rem_3rem_-1rem_var(--fall)] backdrop-blur-xl sm:inset-x-6 sm:bottom-6 sm:p-6"
        >
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between md:gap-8">
            <div className="max-w-prose">
              <h2 className="font-display text-2xl leading-tight">{words('cookies.heading')}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {words('cookies.text')}{' '}
                {privacy && (
                  <Link to={words('footer.privacy_path')} className="text-ink underline decoration-accent underline-offset-4">
                    {privacy}
                  </Link>
                )}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Button variant="outline" onClick={() => chooseCookies('essential')}>
                {words('cookies.essential')}
              </Button>
              <Button onClick={() => chooseCookies('all')}>{words('cookies.accept')}</Button>
            </div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  )
}
