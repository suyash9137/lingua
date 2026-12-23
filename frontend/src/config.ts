/** Centralized backend URL and retry settings for the Lingua frontend. */
const envUrl = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/$/, '')

export const BACKEND_CONFIG_MISSING = import.meta.env.PROD && !envUrl

export const BACKEND_BASE_URL = envUrl || (import.meta.env.DEV ? 'http://localhost:8000' : '')

export const API_RETRY_CONFIG = {
  /** Bounded retries for idempotent GET requests only (never loops indefinitely). */
  maxGetRetries: 2,
  baseDelayMs: 600,
  requestTimeoutMs: 20000,
  retryableStatuses: new Set([502, 503, 504]),
}
