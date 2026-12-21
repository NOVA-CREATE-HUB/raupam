import type { RequestHandler } from 'express'
import { z } from 'zod'
import type { Context } from '../context.js'
import { HttpError } from '../middleware/error.js'
import { recordActivity } from '../services/activity.js'
import { hideDeadLinks } from '../services/links.js'
import { isSettingKey, readAdminSettings, readSettings, SETTING_TITLES, settingSchemas, writeSetting } from '../services/settings.js'

export function settingsController({ store }: Context) {
  const read: RequestHandler = async (_req, res) => {
    res.json(await hideDeadLinks(store, await readSettings(store)))
  }

  const readAll: RequestHandler = async (_req, res) => {
    res.json(await readAdminSettings(store))
  }

  /**
   * Body: { key: 'hero', value: { … }, previous?: { … } }. The value replaces the whole section.
   * `previous` is the section as the form loaded it, so that two people cannot overwrite each other.
   */
  const write: RequestHandler = async (req, res) => {
    const { key, value, previous } = z.object({ key: z.string(), value: z.unknown(), previous: z.unknown().optional() }).parse(req.body)
    if (!isSettingKey(key)) throw new HttpError(400, 'Unknown settings section.')
    const saved = await writeSetting(store, key, settingSchemas[key].parse(value), req.staff!, previous)
    await recordActivity(store, req.staff!, { action: 'updated', entity_type: 'settings', entity_id: saved.id, summary: `Site settings: ${SETTING_TITLES[key]}` })
    res.json(await readAdminSettings(store))
  }

  return { read, readAll, write }
}
