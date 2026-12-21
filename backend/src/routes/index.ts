import { Router } from 'express'
import multer from 'multer'
import type { Context } from '../context.js'
import { contentController } from '../controllers/content.js'
import { mediaController } from '../controllers/media.js'
import { taxonomyController } from '../controllers/taxonomy.js'
import { createAuthMiddleware } from '../middleware/auth.js'
import { notFound } from '../middleware/error.js'
import { createLimits } from '../middleware/rateLimit.js'
import { createPeopleRoutes } from './people.js'

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024, files: 1 } })

export function createRouter(context: Context): Router {
  const router = Router()
  const guard = createAuthMiddleware(context.store, context.auth)
  const limits = createLimits()

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', uptime: Math.round(process.uptime()) })
  })
  router.use(limits.api)
  router.use(createPeopleRoutes(context, guard, limits))

  const content = contentController(context)
  router.get('/content', content.list)
  router.get('/content/:slug', guard.optional, content.bySlug)
  router.post('/content', guard.staff, content.create)
  router.put('/content/:id', guard.staff, content.update)
  router.delete('/content/:id', guard.admin, content.remove)
  router.get('/admin/content', guard.staff, content.adminList)
  router.post('/admin/content/bulk', guard.admin, content.bulk)
  router.get('/admin/content/:id', guard.staff, content.byId)

  for (const table of ['categories', 'tags'] as const) {
    const terms = taxonomyController(context, table)
    router.get(`/${table}`, guard.optional, terms.list)
    router.post(`/${table}`, guard.admin, terms.create)
    router.put(`/${table}/:id`, guard.admin, terms.update)
    router.delete(`/${table}/:id`, guard.admin, terms.remove)
  }

  const media = mediaController(context)
  router.get('/media', guard.staff, media.list)
  router.post('/media', guard.staff, upload.single('file'), media.upload)
  router.put('/media/:id', guard.admin, media.update)
  router.delete('/media/:id', guard.admin, media.remove)

  router.use(notFound)
  return router
}
