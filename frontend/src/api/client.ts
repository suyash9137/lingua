import { API_RETRY_CONFIG, BACKEND_BASE_URL, BACKEND_CONFIG_MISSING } from '../config'
import type {
  ConversationDetail,
  ConversationSummary,
  ConversationTurn,
  DetectLanguageResult,
  HistoryEntry,
  InputMode,
  LanguageItem,
  Preferences,
  ServerCapabilities,
  SpeakerRole,
  SynthesizeResult,
  TranscribeResult,
  TranslateResult,
  TranslationStatus,
} from '../types'

export class ApiError extends Error {
  readonly code: string
  readonly status: number
  readonly requestId?: string

  constructor(message: string, code: string, status: number, requestId?: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.requestId = requestId
  }
}

const UNAVAILABLE_MESSAGE =
  'Lingua server is temporarily unavailable or waking up. Please wait a moment and try again.'

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), timeoutMs)
  const externalSignal = init.signal

  const onExternalAbort = () => controller.abort(externalSignal?.reason)
  if (externalSignal) {
    if (externalSignal.aborted) {
      window.clearTimeout(timer)
      throw externalSignal.reason ?? new DOMException('Aborted', 'AbortError')
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true })
  }

  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } finally {
    window.clearTimeout(timer)
    externalSignal?.removeEventListener('abort', onExternalAbort)
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (BACKEND_CONFIG_MISSING) {
    throw new ApiError(
      'Backend URL is not configured for this deployment. Set VITE_API_URL and rebuild.',
      'backend_url_missing',
      0
    )
  }
  const method = (init?.method ?? 'GET').toUpperCase()
  const isIdempotentGet = method === 'GET' || method === 'HEAD'
  const maxAttempts = isIdempotentGet ? API_RETRY_CONFIG.maxGetRetries + 1 : 1
  const isFormData = init?.body instanceof FormData
  const headers: HeadersInit = isFormData
    ? { ...(init?.headers ?? {}) }
    : { 'Content-Type': 'application/json', ...(init?.headers ?? {}) }

  const url = path === '/root-health' ? `${BACKEND_BASE_URL}/health` : `${BACKEND_BASE_URL}/api${path}`
  let response: Response | null = null

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      response = await fetchWithTimeout(url, { ...init, headers }, API_RETRY_CONFIG.requestTimeoutMs)
    } catch (err) {
      // Respect explicit caller abort immediately without retrying
      if (init?.signal?.aborted) {
        throw err
      }
      if (attempt < maxAttempts) {
        await sleep(API_RETRY_CONFIG.baseDelayMs * 2 ** (attempt - 1))
        continue
      }
      throw new ApiError(UNAVAILABLE_MESSAGE, 'network_error', 0)
    }

    if (
      !response.ok &&
      isIdempotentGet &&
      API_RETRY_CONFIG.retryableStatuses.has(response.status) &&
      attempt < maxAttempts
    ) {
      await sleep(API_RETRY_CONFIG.baseDelayMs * 2 ** (attempt - 1))
      continue
    }
    break
  }

  if (!response) {
    throw new ApiError(UNAVAILABLE_MESSAGE, 'network_error', 0)
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const errObj = body?.error
    const fallbackMessage = API_RETRY_CONFIG.retryableStatuses.has(response.status)
      ? UNAVAILABLE_MESSAGE
      : 'Something went wrong. Please try again.'
    const message =
      (typeof errObj?.message === 'string' && errObj.message) ||
      (typeof body?.detail === 'string' && body.detail) ||
      fallbackMessage
    const code = (typeof errObj?.code === 'string' && errObj.code) || `http_${response.status}`
    const reqId = typeof errObj?.request_id === 'string' ? errObj.request_id : undefined
    throw new ApiError(message, code, response.status, reqId)
  }

  if (response.status === 204) {
    return undefined as T
  }
  return response.json() as Promise<T>
}

const jsonBody = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
})

export const api = {
  rootHealth: () => request<{ status: string }>('/root-health'),
  health: () => request<{ status: string; database: string; version: string; timestamp: string }>('/health'),
  capabilities: () => request<ServerCapabilities>('/capabilities'),
  languages: () => request<{ languages: LanguageItem[] }>('/languages'),

  getPreferences: () => request<Preferences>('/preferences'),
  updatePreferences: (patch: Partial<Omit<Preferences, 'updated_at'>>) =>
    request<Preferences>('/preferences', jsonBody('PUT', patch)),

  detectLanguage: (text: string, signal?: AbortSignal) =>
    request<DetectLanguageResult>('/detect-language', { ...jsonBody('POST', { text }), signal }),

  transcribe: (
    audioBlob: Blob,
    filename = 'speech.webm',
    languageCode = 'auto',
    signal?: AbortSignal,
    durationSeconds?: number
  ) => {
    const form = new FormData()
    form.append('file', audioBlob, filename)
    form.append('language_code', languageCode)
    form.append('mode', 'transcribe')
    if (typeof durationSeconds === 'number' && Number.isFinite(durationSeconds)) {
      form.append('duration_seconds', durationSeconds.toFixed(2))
    }
    return request<TranscribeResult>('/speech/transcribe', { method: 'POST', body: form, signal })
  },

  translate: (
    payload: {
      text: string
      target_lang: string
      source_lang?: string
      style?: 'conversational' | 'formal'
    },
    signal?: AbortSignal
  ) => request<TranslateResult>('/translate', { ...jsonBody('POST', payload), signal }),

  synthesize: (
    payload: { text: string; lang: string; speed?: number; speaker?: string },
    signal?: AbortSignal
  ) => request<SynthesizeResult>('/speech/synthesize', { ...jsonBody('POST', payload), signal }),

  listHistory: (params?: { q?: string; target_lang?: string; limit?: number }) => {
    const search = new URLSearchParams()
    if (params?.q?.trim()) search.set('q', params.q.trim())
    if (params?.target_lang) search.set('target_lang', params.target_lang)
    if (params?.limit) search.set('limit', String(params.limit))
    const suffix = search.toString() ? `?${search.toString()}` : ''
    return request<{ items: HistoryEntry[]; total: number }>(`/history${suffix}`)
  },
  addHistory: (entry: {
    source_text: string
    translated_text: string | null
    source_lang?: string | null
    detected_lang?: string | null
    detection_confidence?: number | null
    target_lang: string
    translation_status: TranslationStatus
    input_mode: InputMode
    provider?: string | null
  }) => request<HistoryEntry>('/history', jsonBody('POST', entry)),
  deleteHistoryEntry: (id: number) => request<void>(`/history/${id}`, { method: 'DELETE' }),
  clearHistory: () => request<void>('/history', { method: 'DELETE' }),

  listConversations: () => request<{ items: ConversationSummary[] }>('/conversations'),
  createConversation: (payload: { title?: string; speaker_a_lang: string; speaker_b_lang: string }) =>
    request<ConversationDetail>('/conversations', jsonBody('POST', payload)),
  getConversation: (id: number) => request<ConversationDetail>(`/conversations/${id}`),
  updateConversation: (
    id: number,
    patch: { title?: string; speaker_a_lang?: string; speaker_b_lang?: string }
  ) => request<ConversationDetail>(`/conversations/${id}`, jsonBody('PATCH', patch)),
  deleteConversation: (id: number) => request<void>(`/conversations/${id}`, { method: 'DELETE' }),
  clearConversations: () => request<void>('/conversations', { method: 'DELETE' }),
  addConversationTurn: (
    conversationId: number,
    turn: {
      speaker: SpeakerRole
      source_text: string
      translated_text: string | null
      source_lang?: string | null
      detected_lang?: string | null
      detection_confidence?: number | null
      target_lang: string
      translation_status: TranslationStatus
      input_mode: InputMode
      provider?: string | null
    }
  ) => request<ConversationTurn>(`/conversations/${conversationId}/turns`, jsonBody('POST', turn)),
}
