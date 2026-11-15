const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000'

export const API_BASE_URL: string =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/+$/, '') ||
  DEFAULT_API_BASE_URL

export function getCurrentUserRole(): string {
  try {
    const raw = localStorage.getItem('globetrottr_user')
    if (!raw) return 'anonymous'
    const parsed = JSON.parse(raw) as { role?: string }
    return parsed?.role || 'anonymous'
  } catch {
    return 'anonymous'
  }
}

export function getCurrentTravellerHeader(): string | null {
  try {
    const raw = localStorage.getItem('globetrottr_user')
    if (!raw) return null
    const parsed = JSON.parse(raw) as { email?: string; role?: string }
    if (parsed?.email && parsed.role !== 'company') {
      return `TRV_${parsed.email.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_')}`
    }
    return null
  } catch {
    return null
  }
}

export class ApiClientError extends Error {
  status: number
  detail: unknown
  isNetworkError: boolean
  isTimeout: boolean

  constructor(
    message: string,
    options: {
      status?: number
      detail?: unknown
      isNetworkError?: boolean
      isTimeout?: boolean
    } = {},
  ) {
    super(message)
    this.name = 'ApiClientError'
    this.status = options.status ?? 0
    this.detail = options.detail
    this.isNetworkError = options.isNetworkError ?? false
    this.isTimeout = options.isTimeout ?? false
  }
}

function extractErrorMessage(payload: unknown, fallbackStatus: number): string {
  if (typeof payload === 'string' && payload.trim()) return payload
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>
    const detail = obj.detail ?? obj.message
    if (typeof detail === 'string' && detail.trim()) return detail
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0] as Record<string, unknown>
      if (typeof first?.msg === 'string') return first.msg
    }
    if (detail && typeof detail === 'object') {
      const nested = detail as Record<string, unknown>
      if (typeof nested.message === 'string') return nested.message
      if (typeof nested.reason === 'string') return nested.reason
    }
  }
  return `Request failed with status ${fallbackStatus}`
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  timeoutMs?: number
  signal?: AbortSignal
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, timeoutMs = 15_000, signal } = options
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`

  const controller = new AbortController()
  let timedOut = false
  const timer = window.setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  const onExternalAbort = () => controller.abort()
  if (signal) {
    if (signal.aborted) controller.abort()
    else signal.addEventListener('abort', onExternalAbort, { once: true })
  }

  try {
    const travellerHeader = getCurrentTravellerHeader()
    const res = await fetch(url, {
      method,
      headers: {
        Accept: 'application/json',
        'X-User-Role': getCurrentUserRole(),
        ...(travellerHeader ? { 'X-Traveller-Id': travellerHeader } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })

    const text = await res.text()
    let parsed: unknown = null
    if (text) {
      try {
        parsed = JSON.parse(text)
      } catch {
        parsed = text
      }
    }

    if (!res.ok) {
      throw new ApiClientError(extractErrorMessage(parsed, res.status), {
        status: res.status,
        detail: parsed,
      })
    }

    return parsed as T
  } catch (err) {
    if (err instanceof ApiClientError) throw err
    if (timedOut) {
      throw new ApiClientError(
        'The backend server took too long to respond. Please try again.',
        { isTimeout: true },
      )
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiClientError('Request was cancelled.')
    }
    throw new ApiClientError(
      'Unable to reach the Globetrottr backend server. Please check that it is running.',
      { isNetworkError: true },
    )
  } finally {
    window.clearTimeout(timer)
    if (signal) signal.removeEventListener('abort', onExternalAbort)
  }
}

export const api = {
  get: <T>(path: string, timeoutMs?: number) =>
    request<T>(path, { method: 'GET', timeoutMs }),
  post: <T>(path: string, body?: unknown, timeoutMs?: number) =>
    request<T>(path, { method: 'POST', body, timeoutMs }),
  put: <T>(path: string, body?: unknown, timeoutMs?: number) =>
    request<T>(path, { method: 'PUT', body, timeoutMs }),
  patch: <T>(path: string, body?: unknown, timeoutMs?: number) =>
    request<T>(path, { method: 'PATCH', body, timeoutMs }),
  delete: <T>(path: string, timeoutMs?: number) =>
    request<T>(path, { method: 'DELETE', timeoutMs }),
}
