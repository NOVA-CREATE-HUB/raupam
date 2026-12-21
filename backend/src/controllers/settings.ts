import type { RequestHandler } from 'express'
import { z } from 'zod'
import type { Context } from '../context.js'
import { HttpError } from '../middleware/error.js'
import { recordActivity } from '../services/activity.js'
import { isSettingKey, readAdminSettings, readSettings, settingSchemas, writeSetting } from '../services/settings.js'

export function settingsController({ store }: Context) {
  const read: RequestHandler = async (_req, res) => {
    res.json(await readSettings(store))
  }

  const readAll: RequestHandler = async (_req, res) => {
    res.json(await readAdminSettings(store))
  }

  /** Body: { key: 'hero', value: { … } }. The value replaces the whole section. */
  const write: RequestHandler = async (req, res) => {
    const { key, value } = z.object({ key: z.string(), value: z.unknown() }).parse(req.body)
    if (!isSettingKey(key)) throw new HttpError(400, 'Unknown settings section.')
    const saved = await writeSetting(store, key, settingSchemas[key].parse(value), req.staff!)
    await recordActivity(store, req.staff!, { action: 'updated', entity_type: 'settings', entity_id: saved.id, summary: `Site settings: ${key}` })
    res.json(await readAdminSettings(store))
  }

  return { read, readAll, write }
}
