import { Router } from 'express'
import multer from 'multer'
import type { Context } from '../context.js'
import {
  commsController,
  sessionController,
  settingsController,
  statsController,
  teamController,
} from '../controllers/admin.js'
import { contentController } from '../controllers/content.js'
import { mediaController } from '../controllers/media.js'
import { submissionsController } from '../controllers/submissions.js'
import { createAuthMiddleware } from '../middleware/auth.js'
import { notFound } from '../middleware/error.js'
import { createLimits } from '../middleware/rateLimit.js'

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024, files: 1 } })

export function createRouter(context: Context): Router {
  const router = Router()
  const guard = createAuthMiddleware(context.store, context.auth)
  const limits = createLimits()

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', uptime: Math.round(process.uptime()) })
  })
  router.use(limits.api)

  const session = sessionController(context)
  router.post('/auth/login', limits.login, session.signIn)
  router.get('/auth/me', guard.staff, session.me)

  const settings = settingsController(context)
  router.get('/site-settings', settings.read)
  router.put('/site-settings', guard.admin, settings.write)

  const content = contentController(context)
  router.get('/content', guard.optional, content.list)
  router.get('/content/by-id/:id', guard.staff, content.byId)
  router.get('/content/:slug', guard.optional, content.bySlug)
  router.post('/content', guard.staff, content.create)
  router.put('/content/:id', guard.staff, content.update)
  router.delete('/content/:id', guard.staff, content.remove)

  const submissions = submissionsController(context)
  router.get('/cloth', submissions.cloth)
  router.post('/submissions', limits.form, submissions.create)
  router.post('/newsletter', limits.form, submissions.subscribe)
  router.get('/submissions', guard.admin, submissions.list)
  router.get('/submissions/export.csv', guard.admin, submissions.exportCsv)
  router.patch('/submissions/:id', guard.admin, submissions.update)
  router.delete('/submissions/:id', guard.admin, submissions.remove)

  const comms = commsController(context)
  router.post('/comms/send-email', guard.admin, comms.sendEmail)
  router.post('/comms/send-sms', guard.admin, comms.sendSms)
  router.get('/comms/logs', guard.admin, comms.logs)

  const media = mediaController(context)
  router.get('/media', guard.staff, media.list)
  router.post('/media', guard.staff, upload.single('file'), media.upload)
  router.put('/media/:id', guard.staff, media.update)
  router.delete('/media/:id', guard.staff, media.remove)

  const team = teamController(context)
  router.get('/team', guard.admin, team.list)
  router.post('/team', guard.admin, team.create)
  router.patch('/team/:id', guard.admin, team.update)
  router.delete('/team/:id', guard.admin, team.remove)

  router.get('/stats', guard.staff, statsController(context).read)

  router.use(notFound)
  return router
}
