import compression from 'compression'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { clientOrigins, env } from './config/env.js'
import type { Context } from './context.js'
import { handleErrors, notFound } from './middleware/error.js'
import { logRequests } from './middleware/log.js'
import { createRouter } from './routes/index.js'
import { createSite } from './site.js'

export function createApp(context: Context) {
  const app = express()
  app.set('trust proxy', env.TRUST_PROXY)
  if (env.NODE_ENV !== 'test') app.use(logRequests)
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      contentSecurityPolicy: {
        directives: {
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          mediaSrc: ["'self'", 'blob:', 'https:'],
          // Vite inlines very small font files as data: addresses.
          fontSrc: ["'self'", 'data:'],
          styleSrc: ["'self'", "'unsafe-inline'"],
          connectSrc: ["'self'", ...(env.SUPABASE_URL ? [env.SUPABASE_URL] : [])],
          // 'self' is for the live preview in the CMS editor.
          frameSrc: ["'self'", 'https://www.youtube-nocookie.com', 'https://player.vimeo.com'],
          upgradeInsecureRequests: null,
        },
      },
    }),
  )
  app.use(compression())
  app.use('/api', cors({ origin: clientOrigins }), express.json({ limit: '200kb' }), createRouter(context))
  if (context.uploadsDir) {
    app.use('/uploads', express.static(context.uploadsDir, { maxAge: '1y', immutable: true, fallthrough: false }))
  }
  app.use(createSite(context.store))
  app.use(notFound)
  app.use(handleErrors)
  return app
}
