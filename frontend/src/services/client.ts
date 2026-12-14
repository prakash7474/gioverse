/**
 * HTTP client for the Requirement Engineering Platform API.
 *
 * All requests are relative to `/api` by default (proxied to the Express
 * server in development). The JWT is stored in localStorage and attached as a
 * bearer token; it is never written into the bundle or exposed elsewhere.
 */

const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api'

const TOKEN_KEY = 'reqforge.token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  status: number
  code: string
  details?: unknown

  constructor(message: string, status: number, code = 'error', details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

interface ErrorEnvelope {
  error?: { message?: string; code?: string; details?: unknown }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = tokenStore.get()
  const headers: Record<string, string> = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((options.headers as Record<string, string>) ?? {}),
  }

  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, { ...options, headers })
  } catch {
    throw new ApiError('Cannot reach the API server. Is it running?', 0, 'network_error')
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`
    let code = 'error'
    let details: unknown
    try {
      const body = (await response.json()) as ErrorEnvelope
      message = body.error?.message ?? message
      code = body.error?.code ?? code
      details = body.error?.details
    } catch {
      /* non-JSON error body */
    }
    if (response.status === 401 && token) {
      tokenStore.clear()
    }
    throw new ApiError(message, response.status, code, details)
  }

  if (response.status === 204) return undefined as T
  const body = (await response.json()) as { data: T }
  return body.data
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'PATCH',
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
}

/** Downloads a file endpoint as a blob and triggers a browser save. */
export async function downloadFile(
  path: string,
  filename: string,
  contentType = 'application/octet-stream',
): Promise<void> {
  const token = tokenStore.get()
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!response.ok) {
    throw new ApiError('Export failed', response.status)
  }
  const blob = new Blob([await response.blob()], { type: contentType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
