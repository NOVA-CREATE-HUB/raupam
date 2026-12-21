import type { RequestHandler } from 'express'

/** One line for each request. The query string is left out because it can hold searches and tokens. */
export const logRequests: RequestHandler = (req, res, next) => {
  const started = performance.now()
  const path = req.originalUrl.split('?')[0]
  res.on('finish', () => {
    console.log(`${req.method} ${path} ${res.statusCode} ${Math.round(performance.now() - started)}ms`)
  })
  next()
}
