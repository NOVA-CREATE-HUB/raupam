import type { ErrorRequestHandler, RequestHandler } from 'express'
import multer from 'multer'
import { z, ZodError } from 'zod'
import { DuplicateError, InvalidValueError, ReferenceInUseError } from '../store/types.js'

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message)
  }
}

/** Replaces Zod's technical wording wherever a schema does not give its own message. */
z.config({
  customError: (issue) => {
    const most = 'maximum' in issue ? issue.maximum : ''
    const least = 'minimum' in issue ? issue.minimum : ''
    switch (issue.code) {
      case 'invalid_type':
        return issue.input === undefined || issue.input === null ? 'This is required' : 'This has the wrong kind of value'
      case 'too_big':
        if (issue.origin === 'string') return `Use at most ${most} characters`
        return issue.origin === 'array' ? `Add at most ${most}` : `Use ${most} or less`
      case 'too_small':
        if (issue.origin === 'string') return least === 1 ? 'This cannot be blank' : `Use at least ${least} characters`
        return issue.origin === 'array' ? `Add at least ${least}` : `Use ${least} or more`
      case 'invalid_format':
        if (issue.format === 'uuid') return 'This choice is not valid. Pick it again.'
        return issue.format === 'email' ? 'Enter an email address like name@example.com' : 'Check how this is written'
      default:
        return 'Choose one of the options'
    }
  },
})

/** A path id is checked on its own, so its problem has no field name. Ids in a body always have one. */
const isBadPathId = ({ issues }: ZodError) =>
  issues.length === 1 && issues[0]!.path.length === 0 && issues[0]!.code === 'invalid_format' && issues[0]!.format === 'uuid'

export const notFound: RequestHandler = () => {
  throw new HttpError(404, 'That address does not exist.')
}

function describe(error: unknown): HttpError {
  if (error instanceof HttpError) return error
  if (error instanceof ZodError) {
    if (isBadPathId(error)) return new HttpError(404, 'We could not find that.')
    const fields: Record<string, string> = {}
    for (const issue of error.issues) fields[issue.path.join('.') || 'form'] ??= issue.message
    return new HttpError(400, 'Some details need another look.', fields)
  }
  if (error instanceof DuplicateError) return new HttpError(409, 'That name, address or email is already in use.')
  if (error instanceof ReferenceInUseError) return new HttpError(409, 'Something else on the site still uses this.')
  if (error instanceof InvalidValueError) return new HttpError(400, 'One of those values cannot be saved. Check them and try again.')
  if (error instanceof multer.MulterError) {
    return new HttpError(400, error.code === 'LIMIT_FILE_SIZE' ? 'That file is over the 25 MB limit.' : error.message)
  }
  const status = (error as { status?: number }).status
  if (status === 404) return new HttpError(404, 'That address does not exist.')
  if (status === 413) return new HttpError(413, 'That is too much to save at once. Shorten the text and try again.')
  if (status && status >= 400 && status < 500) return new HttpError(status, 'The request could not be read.')
  console.error(error)
  return new HttpError(500, 'Something went wrong on our side. Please try again.')
}

export const handleErrors: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error)
  const { status, message, fields } = describe(error)
  res.status(status).json({ error: message, fields })
}
