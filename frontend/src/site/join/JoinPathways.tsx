import { zodResolver } from '@hookform/resolvers/zod'
import { motion } from 'framer-motion'
import { ArrowLeft, Check } from 'lucide-react'
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { Link, useNavigate, useNavigationType, useSearchParams } from 'react-router-dom'
import { ACADEMY_TRACKS, FUND_INTERESTS, POLICY_REQUESTS, SCHOOL_LEVELS, type Pathway } from '../../../../backend/src/shared/kinds'
import type { Thread } from '../../components/Cloth'
import { Button } from '../../components/ui/Button'
import { useStill } from '../../lib/motion'
import { useWords } from '../../lib/settings'
import { useApi } from '../../lib/useApi'
import { JoinLoom } from '../JoinLoom'
import { PathwayChooser } from './PathwayChooser'
import { PathwayForm, type Sent } from './PathwayForm'
import { PathwayScene, usePicturesReady } from './PathwayScene'
import { usePathways, type PathwayOption } from './pathways'
import { blank, isPathway, schema, type Values } from './schema'

const EASE = [0.7, 0, 0.25, 1] as const
/** The margins inside the sheet that the form is on. */
const INSET = 'px-5 sm:px-10'

/**
 * How to join. First the four ways on the left, with the picture of each on the right. Choosing one
 * (its address is /join?path=fund) opens the picture to the whole page, with that pathway's own form on it.
 */
export function JoinPathways() {
  const words = useWords()
  const strips = useStrips()
  const still = useStill()
  const options = usePathways()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const asked = params.get('path')
  const chosen = isPathway(asked) ? options.find(({ key }) => key === asked)! : null

  const { data, error, reload } = useApi<{ total: number; threads: Thread[] }>('/cloth')
  const [added, setAdded] = useState<Thread[]>([])
  const [sent, setSent] = useState<Sent | null>(null)
  const [pointed, setPointed] = useState(chosen?.position ?? 0)
  const shown = chosen ?? options[pointed]!
  usePicturesReady(options)

  // Leaving a field may put a note under it, which pushes down what is being pressed. The note waits until the press is over.
  const form = useForm<Values>({ resolver: zodResolver(schema), mode: 'onTouched', delayError: 300, shouldFocusError: false, defaultValues: blank(chosen?.key ?? '') })
  useArrival(chosen?.key ?? '', (key) => {
    form.setValue('pathway', key)
    form.clearErrors()
    setSent(null)
    if (chosen) setPointed(chosen.position)
  })

  // The list takes the place of the thanks a moment after the address has changed.
  const thanked = useRef(false)
  useEffect(() => {
    if (!sent && thanked.current) document.getElementById('join-heading')?.focus({ preventScroll: true })
    thanked.current = Boolean(sent)
  }, [sent])

  const total = (data?.total ?? 0) + added.length

  const onSent = (result: Sent) => {
    setSent(result)
    if (result.thread) setAdded((all) => [...all, result.thread!])
    form.reset(blank(''))
  }

  if (sent)
    return (
      <section id="join" className="frame grid max-w-none gap-x-16 gap-y-14 py-16 md:py-24 lg:min-h-[calc(100svh-4.5rem)] lg:grid-cols-2 lg:items-center xl:gap-x-24">
        <Thanks sent={sent} first={total === 1} onAgain={() => navigate('/join')} />
        <div>
          <JoinLoom threads={data?.threads ?? []} added={added} label={words('join.cloth_label', { strips: strips(total) })} />
          <Tally loaded={Boolean(data)} total={total} failed={Boolean(error)} retry={reload} />
        </div>
      </section>
    )

  return (
    <section id="join" aria-labelledby="join-heading" style={shown.tone} className="grid">
      {/* Stays in place while the form scrolls over it. In the list on a phone, each option carries its own picture. */}
      <div className={`sticky top-18 col-start-1 row-start-1 h-[max(68svh,calc(33svh+20rem))] overflow-hidden lg:h-[calc(100svh-4.5rem)] ${chosen ? '' : 'max-lg:hidden'}`}>
        <PathwayScene option={shown} near={Boolean(chosen)} className="absolute inset-0" />
        {/* The list lies on this. It slides away to show the rest of the picture, which itself never moves. */}
        <motion.div
          initial={false}
          animate={{ transform: `translate3d(${chosen ? '-101%' : '0%'}, 0, 0)` }}
          transition={{ duration: still ? 0 : 1, ease: EASE }}
          className="absolute inset-y-0 left-0 w-1/2 bg-bg max-lg:hidden"
        />
      </div>
      {chosen ? (
        <Rise key={chosen.key} className="relative z-1 col-start-1 row-start-1 w-full self-start pt-[33svh] lg:ml-[clamp(1.25rem,4.5vw,5rem)] lg:max-w-[min(60rem,66vw)] lg:py-10">
          <ChosenHead option={chosen} form={form} />
          <motion.div variants={FADE} className={`${INSET} bg-bg pt-9 pb-12 shadow-[0_2.5rem_4rem_-1rem_rgb(0_0_0/0.45)]`}>
            <h2 id="join-form-heading" className="mb-8 text-3xl leading-tight md:text-4xl">
              {words('join.form_heading')}
            </h2>
            <PathwayForm option={chosen} form={form} onSent={onSent} />
          </motion.div>
        </Rise>
      ) : (
        <div className="relative z-1 col-start-1 row-start-1 px-[clamp(1.25rem,4.5vw,5rem)] lg:min-h-[calc(100svh-4.5rem)] lg:w-1/2 lg:pr-[clamp(2rem,4vw,4.5rem)]">
          <PathwayChooser options={options} active={shown.position} onActive={setPointed} />
        </div>
      )}
    </section>
  )
}

/** Runs when the visitor moves between the list and a form: up to the top, with the new heading announced. */
function useArrival(key: Pathway | '', arrive: (key: Pathway | '') => void) {
  const how = useNavigationType()
  const last = useRef(key)
  useEffect(() => {
    if (last.current === key) return
    last.current = key
    arrive(key)
    // Going back returns to where the visitor was, which useScroll sees to.
    if (how !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' })
    document.getElementById('join-heading')?.focus({ preventScroll: true })
  })
}

/** What was chosen, on glass over the picture: the pathway itself, then the main answer as soon as there is one. */
function ChosenHead({ option, form }: { option: PathwayOption; form: UseFormReturn<Values> }) {
  const words = useWords()
  const [level, track, interests, request] = form.watch(['level', 'track', 'interests', 'request'])
  const answers = {
    chapter: [SCHOOL_LEVELS[level as keyof typeof SCHOOL_LEVELS]],
    academy: [ACADEMY_TRACKS[track as keyof typeof ACADEMY_TRACKS]],
    fund: interests.map((key) => FUND_INTERESTS[key as keyof typeof FUND_INTERESTS]),
    policy: [POLICY_REQUESTS[request as keyof typeof POLICY_REQUESTS]],
  }[option.key].filter(Boolean)
  return (
    <motion.header variants={FADE} className={`glass ${INSET} pt-3 pb-8`}>
      <div className="@container">
        <Link to="/join" className="group -ml-1 inline-flex min-h-11 items-center gap-2 text-sm font-semibold">
          <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" className="transition-transform duration-300 group-hover:-translate-x-1" />
          <span className="underline decoration-1 underline-offset-4">{words('join.change')}</span>
        </Link>
        <h1 id="join-heading" tabIndex={-1} className="mt-4 outline-none">
          <span className="block font-sans text-sm font-semibold tracking-normal">
            {words('join.chosen')}
          </span>{' '}
          <span className="mt-2 block text-[clamp(2.1rem,5.7cqi,3.3rem)] leading-none wrap-anywhere max-lg:text-balance">{option.label}</span>
        </h1>
        {option.description && <p className="mt-3 text-[clamp(0.875rem,1.66cqi,1rem)]">{option.description}</p>}
        <ul aria-live="polite" className="flex flex-wrap gap-x-6 gap-y-2 font-display text-2xl font-medium not-empty:mt-5">
          {answers.map((answer) => (
            <li key={answer} className="flex items-center gap-2">
              <Check size={22} strokeWidth={2.5} aria-hidden="true" />
              {answer}
            </li>
          ))}
        </ul>
      </div>
    </motion.header>
  )
}

/** The parts of the sheet fade in by themselves: glass inside something half transparent would have nothing to show through. */
const FADE = { away: { opacity: 0 }, here: { opacity: 1 } }
const RISE = { away: { transform: 'translate3d(0, 64px, 0)' }, here: { transform: 'translate3d(0, 0px, 0)' } }

/** The sheet comes up from below as the picture opens out behind it. */
function Rise({ children, className }: { children: ReactNode; className: string }) {
  const still = useStill()
  return (
    <motion.div className={className} variants={RISE} initial={still ? false : 'away'} animate="here" transition={{ duration: 0.9, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  )
}

/** "12 strips", in the words of the CMS. */
function useStrips() {
  const words = useWords()
  return (n: number) => words(n === 1 ? 'join.strips_one' : 'join.strips_many', { count: n.toLocaleString('en-GB') })
}

function Tally({ loaded, total, failed, retry }: { loaded: boolean; total: number; failed: boolean; retry: () => void }) {
  const words = useWords()
  const strips = useStrips()
  if (failed)
    return (
      <p className="text-sm text-muted">
        {words('join.count_failed')}{' '}
        <button onClick={retry} className="min-h-11 text-ink underline decoration-accent underline-offset-4">
          {words('join.count_retry')}
        </button>
      </p>
    )
  if (!loaded) return <p className="text-sm text-muted">{words('join.count_loading')}</p>
  return <p className="text-sm text-muted">{words('join.count', { strips: strips(total) })}</p>
}

function Thanks({ sent, first, onAgain }: { sent: Sent; first: boolean; onAgain: () => void }) {
  const words = useWords()
  const pathway = usePathways().find(({ key }) => key === sent.pathway)
  // The address stands out from the sentence around it.
  const next = words('join.thanks_next').split('{email}')
  const heading = useRef<HTMLHeadingElement>(null)
  const still = useStill()
  useEffect(() => {
    const element = heading.current
    if (!element) return
    element.focus({ preventScroll: true })
    // The form was long and the thanks is short, so the page may have closed up above the reader.
    const { top } = element.getBoundingClientRect()
    if (top < 80 || top > window.innerHeight * 0.6) window.scrollBy({ top: top - 120, behavior: still ? 'auto' : 'smooth' })
    // Only when it first appears.
  }, [])
  return (
    <div>
      {pathway && <p className="text-sm font-semibold text-muted">{pathway.label}</p>}
      <h1 ref={heading} tabIndex={-1} className="mt-3 text-5xl leading-[0.95] wrap-anywhere outline-none md:text-6xl">
        {words(first ? 'join.thanks_first' : 'join.thanks', { name: sent.name })}
      </h1>
      <div className="mt-8 flex max-w-[52ch] flex-col gap-4 text-lg text-muted">
        <p>
          {next.map((part, i) => (
            <Fragment key={i}>
              {i > 0 && <span className="font-semibold wrap-anywhere text-ink">{sent.email}</span>}
              {part}
            </Fragment>
          ))}
        </p>
        {words('join.thanks_private') && <p>{words('join.thanks_private')}</p>}
      </div>
      <Button variant="outline" className="mt-10" onClick={onAgain}>
        {words('join.again')}
      </Button>
    </div>
  )
}
