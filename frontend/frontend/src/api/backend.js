/**
 * FunGearBD backend client.
 * Set VITE_API_BASE_URL (e.g. http://localhost:5000/api) to sync the storefront with the
 * shared backend used by the admin dashboard. When it is not set the storefront keeps
 * working fully offline on localStorage, exactly as before.
 */
const BASE_URL = String(import.meta.env?.VITE_API_BASE_URL || '').replace(/\/+$/, '')
export const BACKEND_STORE_CACHE_KEY = 'fg_backend_store_cache'

export const isBackendEnabled = () => Boolean(BASE_URL)

export class BackendError extends Error {
  constructor(message, { status = 0, errorKey } = {}) {
    super(message)
    this.status = status
    this.errorKey = errorKey
  }
}

export const backendRequest = async (path, { method = 'GET', body, timeoutMs = 10000 } = {}) => {
  if (!BASE_URL) throw new BackendError('Backend is not configured')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
    const data = await res.json().catch(() => null)
    if (!res.ok) {
      throw new BackendError(data?.error || `Request failed (${res.status})`, { status: res.status, errorKey: data?.errorKey })
    }
    return data
  } catch (err) {
    if (err instanceof BackendError) throw err
    throw new BackendError(err?.name === 'AbortError' ? 'Server took too long to respond' : 'Unable to reach the server')
  } finally {
    clearTimeout(timer)
  }
}

export const getCachedStoreSnapshot = () => {
  if (!BASE_URL) return null
  try {
    const raw = localStorage.getItem(BACKEND_STORE_CACHE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export const fetchStoreSnapshot = async () => {
  const snapshot = await backendRequest('/store')
  try {
    localStorage.setItem(BACKEND_STORE_CACHE_KEY, JSON.stringify(snapshot))
  } catch {
    // ignore storage quota errors
  }
  return snapshot
}
