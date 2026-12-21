import type { ErrorRequestHandler, RequestHandler } from 'express'
import multer from 'multer'
import { ZodError } from 'zod'
import { DuplicateError } from '../store/types.js'

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message)
  }
}

export const notFound: RequestHandler = () => {
  throw new HttpError(404, 'That address does not exist.')
}

function describe(error: unknown): HttpError {
  if (error instanceof HttpError) return error
  if (error instanceof ZodError) {
    const fields: Record<string, string> = {}
    for (const issue of error.issues) fields[issue.path.join('.') || 'form'] ??= issue.message
    return new HttpError(400, 'Some details need another look.', fields)
  }
  if (error instanceof DuplicateError) return new HttpError(409, 'That name, address or email is already in use.')
  if (error instanceof multer.MulterError) {
    return new HttpError(400, error.code === 'LIMIT_FILE_SIZE' ? 'That file is over the 25 MB limit.' : error.message)
  }
  const status = (error as { status?: number }).status
  if (status && status >= 400 && status < 500) return new HttpError(status, 'The request could not be read.')
  console.error(error)
  return new HttpError(500, 'Something went wrong on our side. Please try again.')
}

export const handleErrors: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error)
  const { status, message, fields } = describe(error)
  res.status(status).json({ error: message, fields })
}
