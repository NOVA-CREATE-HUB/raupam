import type { RequestHandler } from 'express'
import { z } from 'zod'
import type { Context } from '../context.js'
import { HttpError } from '../middleware/error.js'
import { prepareFile } from '../services/media.js'

const text = (max: number) => z.string().trim().max(max)
const details = z.object({ title: text(160), alt: text(300), credit: text(160), folder: text(60).min(1, 'Name the folder') })

export function mediaController({ store, files }: Context) {
  const list: RequestHandler = async (_req, res) => {
    const { rows, count } = await store.list('media', { order: [{ column: 'created_at', ascending: false }], limit: 500 })
    res.json({ items: rows, count })
  }

  const upload: RequestHandler = async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Choose a file to upload.')
    const input = details.partial().parse(req.body)
    const file = await prepareFile(req.file.buffer)
    if (!file) throw new HttpError(400, 'Upload a JPG, PNG, WebP, GIF or AVIF image, an MP4 or WebM video, or a PDF.')
    const { data, ...row } = file
    const url = await files.save(row.path, data, row.mime)
    try {
      const title = input.title || req.file.originalname.replace(/\.[^.]+$/, '').slice(0, 160)
      res.status(201).json(await store.insert('media', { ...input, ...row, title, url }))
    } catch (error) {
      await files.remove(row.path)
      throw error
    }
  }

  const update: RequestHandler = async (req, res) => {
    const updated = await store.update('media', { id: z.uuid().parse(req.params.id) }, details.parse(req.body))
    if (!updated) throw new HttpError(404, 'That file no longer exists.')
    res.json(updated)
  }

  const remove: RequestHandler = async (req, res) => {
    const id = z.uuid().parse(req.params.id)
    const { rows } = await store.list('media', { where: { id }, limit: 1 })
    if (!rows[0]) throw new HttpError(404, 'That file no longer exists.')
    const inUse =
      (await store.count('content_items', { where: { image_url: rows[0].url } })) +
      (await store.count('content_items', { where: { media_url: rows[0].url } }))
    if (inUse > 0) throw new HttpError(409, 'This file is used by published or draft content. Replace it there first.')
    await files.remove(rows[0].path)
    await store.remove('media', { id })
    res.status(204).end()
  }

  return { list, upload, update, remove }
}
