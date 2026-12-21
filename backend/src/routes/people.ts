import { Router } from 'express'
import type { Context } from '../context.js'
import { commsController } from '../controllers/comms.js'
import { sessionController } from '../controllers/session.js'
import { settingsController } from '../controllers/settings.js'
import { statsController } from '../controllers/stats.js'
import { submissionsController } from '../controllers/submissions.js'
import { subscribersController } from '../controllers/subscribers.js'
import { teamController } from '../controllers/team.js'
import type { AuthMiddleware } from '../middleware/auth.js'
import type { createLimits } from '../middleware/rateLimit.js'

/** Sign-in, messages, subscribers, sending, settings, team and dashboard figures. */
export function createPeopleRoutes(context: Context, guard: AuthMiddleware, limits: ReturnType<typeof createLimits>): Router {
  const router = Router()

  const session = sessionController(context)
  router.post('/auth/login', limits.login, session.signIn)
  router.post('/auth/forgot', limits.login, session.forgot)
  router.post('/auth/reset', limits.login, session.reset)
  router.get('/auth/me', guard.staff, session.me)
  router.patch('/auth/me', guard.staff, session.updateMe)

  const settings = settingsController(context)
  router.get('/site-settings', settings.read)
  router.put('/site-settings', guard.superAdmin, settings.write)
  router.get('/admin/settings', guard.superAdmin, settings.readAll)

  const submissions = submissionsController(context)
  router.get('/cloth', submissions.cloth)
  router.post('/submissions', limits.form, submissions.create)
  router.get('/submissions', guard.admin, submissions.list)
  router.get('/submissions/export.csv', guard.admin, submissions.exportCsv)
  router.patch('/submissions/:id', guard.admin, submissions.update)
  router.delete('/submissions/:id', guard.admin, submissions.remove)

  const subscribers = subscribersController(context)
  router.post('/newsletter', limits.form, subscribers.subscribe)
  router.post('/newsletter/unsubscribe', subscribers.unsubscribe)
  router.get('/subscribers', guard.admin, subscribers.list)
  router.get('/subscribers/export.csv', guard.admin, subscribers.exportCsv)
  router.patch('/subscribers/:id', guard.admin, subscribers.update)
  router.delete('/subscribers/:id', guard.admin, subscribers.remove)

  const comms = commsController(context)
  router.post('/comms/send-email', guard.admin, comms.sendEmail)
  router.post('/comms/send-sms', guard.admin, comms.sendSms)
  router.get('/comms/logs', guard.admin, comms.logs)

  const team = teamController(context)
  router.get('/team', guard.admin, team.list)
  router.post('/team', guard.superAdmin, team.create)
  router.patch('/team/:id', guard.superAdmin, team.update)
  router.delete('/team/:id', guard.superAdmin, team.remove)

  const stats = statsController(context)
  router.get('/stats', guard.staff, stats.read)
  router.get('/activity', guard.staff, stats.activity)

  return router
}
