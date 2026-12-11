/**
 * HTTP client for the FastAPI backend.
 *
 * When `VITE_API_BASE_URL` is not configured, services fall back to the
 * mock implementation in `services/mock` so the UI can be developed and
 * demoed without a running backend. Set `VITE_API_BASE_URL=/api` (dev
 * proxy) or a full URL to talk to the real API.
 */

const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''

export const USE_MOCK = BASE_URL === ''

export class ApiError extends Error {
  status: number
  details?: unknown

  constructor(message: string, status: number, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

function authHeaders(): Record<string, string> {
  const token = localStorage.getItem('gioverse.token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
      ...options.headers,
    },
  })

  if (!res.ok) {
    let message = `Request failed (${res.status})`
    let details: unknown
    try {
      const body = await res.json()
      message = body?.detail ?? body?.message ?? message
      details = body
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(message, res.status, details)
  }

  if (res.status === 204) return undefined as T
  return (await res.json()) as T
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

  /** Upload with progress reporting via XHR. */
  upload<T>(
    path: string,
    file: File,
    fields: Record<string, string> = {},
    onProgress?: (percent: number) => void,
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const form = new FormData()
      form.append('file', file)
      for (const [key, value] of Object.entries(fields)) {
        form.append(key, value)
      }

      const xhr = new XMLHttpRequest()
      xhr.open('POST', `${BASE_URL}${path}`)
      for (const [key, value] of Object.entries(authHeaders())) {
        xhr.setRequestHeader(key, value)
      }

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100))
        }
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText) as T)
          } catch {
            reject(new ApiError('Invalid JSON response', xhr.status))
          }
        } else {
          let message = `Upload failed (${xhr.status})`
          try {
            const body = JSON.parse(xhr.responseText)
            message = body?.detail ?? message
          } catch {
            /* ignore */
          }
          reject(new ApiError(message, xhr.status))
        }
      }

      xhr.onerror = () => reject(new ApiError('Network error', 0))
      xhr.send(form)
    })
  },
}
