import { endSession, getToken, renewToken } from './session'

const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

/** `fields` maps a form field to its problem, using dots for nested ones ("leadership.0.name"). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message)
  }
}

async function send(path: string, init: RequestInit, token: string | null): Promise<Response> {
  const headers = new Headers(init.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (typeof init.body === 'string') headers.set('Content-Type', 'application/json')
  try {
    return await fetch(BASE + path, { ...init, headers })
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error
    throw new ApiError(0, 'We could not reach the server. Check your connection and try again.')
  }
}

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await getToken()
  let response = await send(path, init, token)
  if (response.status === 401 && token) {
    // Refused before anything was done, so sending it once more is safe.
    const renewed = await renewToken(token)
    if (renewed) response = await send(path, init, renewed)
    if (response.status === 401) await endSession(renewed ?? token)
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new ApiError(response.status, body.error ?? 'Something went wrong. Please try again.', body.fields)
  }
  return response
}

async function sendJson<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await request(path, { method, body: body === undefined ? undefined : JSON.stringify(body) })
  return response.status === 204 ? (undefined as T) : response.json()
}

export const api = {
  get: async <T>(path: string, signal?: AbortSignal): Promise<T> => (await request(path, { signal })).json(),
  post: <T>(path: string, body: unknown) => sendJson<T>('POST', path, body),
  put: <T>(path: string, body: unknown) => sendJson<T>('PUT', path, body),
  patch: <T>(path: string, body: unknown) => sendJson<T>('PATCH', path, body),
  delete: (path: string) => sendJson<void>('DELETE', path),
  upload: async <T>(path: string, form: FormData): Promise<T> => (await request(path, { method: 'POST', body: form })).json(),
  blob: async (path: string): Promise<Blob> => (await request(path)).blob(),
}
