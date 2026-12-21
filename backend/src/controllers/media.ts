import type { RequestHandler } from 'express'
import { z } from 'zod'
import type { Context } from '../context.js'
import { HttpError } from '../middleware/error.js'
import { recordActivity } from '../services/activity.js'
import { findUses, prepareFile } from '../services/media.js'
import type { Media } from '../store/types.js'

const text = (max: number) => z.string().trim().max(max)
const details = z.object({ title: text(160), alt: text(300), credit: text(160), folder: text(60).min(1, 'Name the folder') })
/** Upload forms send blank fields as empty strings. */
const uploadDetails = z.object({ title: text(160), alt: text(300), credit: text(160), folder: text(60) }).partial()

const view = ({ created_by, updated_by, ...file }: Media) => file
const gone = () => new HttpError(404, 'That file no longer exists.')

export function mediaController({ store, files }: Context) {
  const list: RequestHandler = async (_req, res) => {
    const { rows, count } = await store.list('media', {
      order: [{ column: 'created_at', ascending: false }, { column: 'id', ascending: true }],
      limit: 1000,
    })
    res.json({ items: rows.map(view), count })
  }

  const upload: RequestHandler = async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Choose a file to upload.')
    const { folder, ...input } = uploadDetails.parse(req.body ?? {})
    const file = await prepareFile(req.file.buffer)
    if (!file) throw new HttpError(400, 'Upload a JPG, PNG, WebP, GIF or AVIF image, an MP4 or WebM video, or a PDF.')
    const { data, ...row } = file
    // Browsers send the name as UTF-8, which multer reads as Latin-1.
    const name = Buffer.from(req.file.originalname, 'latin1').toString('utf8')
    const title = input.title || name.replace(/\.[^.]+$/, '').slice(0, 160)
    const by = req.staff!.user_id
    const url = await files.save(row.path, data, row.mime)
    try {
      const saved = await store.insert('media', { ...input, ...row, ...(folder && { folder }), title, url, created_by: by, updated_by: by })
      await recordActivity(store, req.staff!, { action: 'uploaded', entity_type: 'media', entity_id: saved.id, summary: title })
      res.status(201).json(view(saved))
    } catch (error) {
      await files.remove(row.path)
      throw error
    }
  }

  const update: RequestHandler = async (req, res) => {
    const id = z.uuid().parse(req.params.id)
    const updated = await store.update('media', { id }, { ...details.parse(req.body), updated_by: req.staff!.user_id })
    if (!updated) throw gone()
    await recordActivity(store, req.staff!, { action: 'updated', entity_type: 'media', entity_id: id, summary: updated.title })
    res.json(view(updated))
  }

  const remove: RequestHandler = async (req, res) => {
    const id = z.uuid().parse(req.params.id)
    const file = (await store.list('media', { where: { id }, limit: 1 })).rows[0]
    if (!file) throw gone()
    const uses = await findUses(store, file)
    if (uses.length) {
      const more = uses.length > 3 ? ` and ${uses.length - 3} more` : ''
      throw new HttpError(409, `This file is used in ${uses.slice(0, 3).join(', ')}${more}. Replace it there first.`)
    }
    if (!(await store.remove('media', { id }))) throw gone()
    // The library entry is gone either way. A leftover file is harmless, a broken entry is not.
    await files.remove(file.path).catch((error: unknown) => console.error('Could not delete the stored file:', error))
    await recordActivity(store, req.staff!, { action: 'deleted', entity_type: 'media', entity_id: id, summary: file.title })
    res.status(204).end()
  }

  return { list, upload, update, remove }
}
