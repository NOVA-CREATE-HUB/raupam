import { zodResolver } from '@hookform/resolvers/zod'
import { TriangleAlert } from 'lucide-react'
import { useEffect, useId } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { Strip, type Thread } from '../components/Cloth'
import { Button } from '../components/ui/Button'
import { Input, Textarea } from '../components/ui/Field'
import { api, ApiError } from '../lib/api'
import { useToast } from '../lib/toast'

/** Same rule as the server: a Ghanaian number typed locally, or any number with its country code. */
function isPhone(value: string) {
  const digits = value.replace(/[\s().-]/g, '').replace(/^00/, '+')
  if (/^0\d{9}$/.test(digits)) return digits[1] !== '0'
  if (/^\+?233/.test(digits)) return /^\+?233[1-9]\d{8}$/.test(digits)
  return /^\+[1-9]\d{7,14}$/.test(digits)
}

const schema = z.object({
  category: z.string().min(1, 'Choose what this is about'),
  full_name: z.string().trim().min(2, 'Tell us your name').max(120, 'Use 120 characters or fewer'),
  email: z.string().trim().min(1, 'Enter your email address, so that we can reply').pipe(z.email('Enter an email address like name@example.com')),
  phone: z
    .string()
    .trim()
    .refine((value) => !value || isPhone(value), 'Enter a number like +233 24 123 4567 or 024 123 4567'),
  sms_consent: z.boolean(),
  message: z.string().trim().min(5, 'Write a short message').max(4000, 'Use 4,000 characters or fewer'),
  website: z.string(),
})

type Values = z.infer<typeof schema>
/** In the order they appear, so that focus goes to the first problem. */
const FIELDS = ['category', 'full_name', 'email', 'phone', 'sms_consent', 'message'] as const

export interface Sent {
  thread: Thread | null
  name: string
  email: string
}

interface JoinFormProps {
  categories: string[]
  onCategory: (position: number) => void
  onSent: (sent: Sent) => void
  /** Start in the first field, when the form comes back after a message. */
  focusFirst: boolean
}

export function JoinForm({ categories, onCategory, onSent, focusFirst }: JoinFormProps) {
  const toast = useToast()
  const legend = useId()
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { category: '', full_name: '', email: '', phone: '', sms_consent: false, message: '', website: '' },
  })

  const category = watch('category')
  const position = categories.indexOf(category)
  const hasPhone = watch('phone').trim() !== ''

  useEffect(() => onCategory(position), [position, onCategory])
  useEffect(() => {
    if (!hasPhone) setValue('sms_consent', false)
  }, [hasPhone, setValue])

  useEffect(() => {
    if (focusFirst) setFocus('category')
  }, [focusFirst, setFocus])

  const submit = handleSubmit(async (values) => {
    try {
      const { thread } = await api.post<{ thread: Thread | null }>('/submissions', values)
      onSent({ thread, name: values.full_name.split(/\s+/)[0]!, email: values.email })
      toast('Your message is in, and your strip is on the loom.')
    } catch (error) {
      const { message, fields } = error instanceof ApiError ? error : new ApiError(0, 'Something went wrong. Please try again.')
      const known = FIELDS.filter((name) => fields[name])
      for (const name of known) setError(name, { type: 'server', message: fields[name] })
      if (known[0]) setFocus(known[0])
      setError('root', { message })
    }
  })

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-7">
      <fieldset aria-describedby={errors.category ? `${legend}-error` : undefined}>
        <legend className="text-sm font-semibold">What is this about?</legend>
        <div className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2">
          {categories.map((name, i) => (
            <label key={name} className="group flex min-h-18 cursor-pointer items-center gap-4 py-1.5 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
              <input type="radio" value={name} aria-invalid={Boolean(errors.category)} className="sr-only" {...register('category')} />
              <span className="block h-15 w-7 shrink-0 overflow-hidden transition-[width] duration-500 group-has-checked:w-14">
                <Strip seed={i + 1} category={i} width="100%" height="100%" />
              </span>
              <span className="underline decoration-transparent decoration-1 underline-offset-8 transition-colors duration-300 group-hover:decoration-line group-has-checked:font-semibold group-has-checked:decoration-accent">{name}</span>
            </label>
          ))}
        </div>
        {errors.category ? (
          <p id={`${legend}-error`} className="mt-2 flex gap-2 text-sm font-medium">
            <TriangleAlert size={16} strokeWidth={2} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
            {errors.category.message}
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted">Your choice decides the colours of your strip.</p>
        )}
      </fieldset>

      <div className="grid gap-7 sm:grid-cols-2">
        <Input label="Full name" autoComplete="name" error={errors.full_name?.message} {...register('full_name')} />
        <Input label="Email" type="email" inputMode="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
      </div>

      <div className="flex flex-col gap-3">
        <Input
          label="Phone (optional)"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="024 123 4567"
          hint="Only used to confirm by SMS that your message arrived. Leave it empty if you would rather not."
          error={errors.phone?.message}
          {...register('phone')}
        />
        {hasPhone && (
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" className="size-5 shrink-0 accent-button" {...register('sms_consent')} />
            Yes, confirm to this number by SMS
          </label>
        )}
      </div>

      <Textarea label="Your message" rows={6} error={errors.message?.message} {...register('message')} />

      {/* Hidden from people. Bots fill it in. */}
      <div aria-hidden="true" className="absolute left-[-9999px]">
        <label>
          Website
          <input type="text" tabIndex={-1} autoComplete="off" {...register('website')} />
        </label>
      </div>

      <div className="flex flex-col items-start gap-5">
        {errors.root && (
          <p role="alert" className="flex gap-2 text-sm font-medium">
            <TriangleAlert size={16} strokeWidth={2} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
            {errors.root.message} What you typed is still here.
          </p>
        )}
        <Button type="submit" busy={isSubmitting} className="min-h-13 px-9 text-base max-sm:w-full">
          {isSubmitting ? 'Adding your thread' : 'Add your thread'}
        </Button>
        <p className="text-sm text-muted">
          We store what you send so that somebody can reply, and only administrators can read it.{' '}
          <Link to="/about-this-site" className="text-ink underline decoration-accent underline-offset-4">
            How your details are used
          </Link>
        </p>
      </div>
    </form>
  )
}
