import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { SupabaseClient } from '@supabase/supabase-js'

export interface FileStorage {
  save(path: string, data: Buffer, mime: string): Promise<string>
  remove(path: string): Promise<void>
}

export function createSupabaseFiles(client: SupabaseClient): FileStorage {
  const bucket = client.storage.from('media')
  return {
    async save(path, data, contentType) {
      const { error } = await bucket.upload(path, data, { contentType, cacheControl: '31536000' })
      if (error) throw new Error(`Storage error: ${error.message}`)
      return bucket.getPublicUrl(path).data.publicUrl
    },
    async remove(path) {
      const { error } = await bucket.remove([path])
      if (error) throw new Error(`Storage error: ${error.message}`)
    },
  }
}

export function createLocalFiles(dir: string): FileStorage {
  return {
    async save(path, data) {
      await mkdir(resolve(dir), { recursive: true })
      await writeFile(join(dir, path), data)
      return `/uploads/${path}`
    },
    async remove(path) {
      await rm(join(dir, path), { force: true })
    },
  }
}
