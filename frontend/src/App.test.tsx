import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { FALLBACK_LANGUAGES } from './languages'
import { CapabilitiesProvider } from './state/capabilities'
import { SettingsProvider } from './state/settings'

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const DEFAULT_PREFS = {
  target_lang: 'hi',
  secondary_lang: 'en',
  text_size: 100,
  high_contrast: false,
  speech_speed: 0.9,
  save_history: true,
  onboarding_completed: true,
}

const DEFAULT_CAPS = {
  stt: {
    configured: false,
    provider: null,
    model: null,
    auto_detect: false,
    documented_language_count: 14,
    max_audio_bytes: 10485760,
    max_audio_duration_seconds: 60,
    browser_fallback_available: true,
    note: 'Set GEMINI_API_KEY in backend/.env',
  },
  language_detection: {
    configured: true,
    provider: 'script_heuristic',
    auto_detect: true,
    note: 'Heuristic detection',
  },
  translation: {
    configured: false,
    provider: null,
    models: [],
    documented_language_count: 14,
    note: 'Set GEMINI_API_KEY in backend/.env',
  },
  tts: {
    configured: true,
    mode: 'browser',
    provider: 'browser_speech_synthesis',
    model: null,
    browser_fallback_available: true,
    note: 'Browser SpeechSynthesis',
  },
  audio_storage: 'none',
  auth_enabled: false,
}

function setupMockFetch(overrides?: {
  prefs?: typeof DEFAULT_PREFS
  historyItems?: unknown[]
}) {
  let prefs = { ...(overrides?.prefs ?? DEFAULT_PREFS) }
  const historyItems: Array<Record<string, unknown>> = [...(overrides?.historyItems ?? [])] as Array<
    Record<string, unknown>
  >
  const conversations: Array<Record<string, unknown>> = []

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const method = (init?.method ?? 'GET').toUpperCase()

    if (url.endsWith('/api/capabilities')) return jsonResponse(DEFAULT_CAPS)
    if (url.endsWith('/api/languages')) return jsonResponse({ languages: FALLBACK_LANGUAGES })
    if (url.endsWith('/api/preferences') && method === 'GET') return jsonResponse(prefs)
    if (url.endsWith('/api/preferences') && method === 'PUT') {
      prefs = { ...prefs, ...JSON.parse(String(init?.body ?? '{}')) }
      return jsonResponse(prefs)
    }
    if (url.endsWith('/api/translate') && method === 'POST') {
      return jsonResponse(
        {
          error: {
            code: 'translation_not_configured',
            message: 'Gemini translation is not configured on this server.',
            request_id: 'req_test',
          },
        },
        501
      )
    }
    if (url.endsWith('/api/detect-language') && method === 'POST') {
      return jsonResponse({
        detected_lang: 'en',
        script: 'Latin',
        confidence: 0.72,
        ambiguous: true,
        candidates: ['en'],
        method: 'script_heuristic',
        note: 'Latin script detected.',
      })
    }
    if (url.includes('/api/history') && method === 'GET') {
      return jsonResponse({ items: historyItems, total: historyItems.length })
    }
    if (url.endsWith('/api/history') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}'))
      const created = { id: historyItems.length + 1, ...body, created_at: new Date().toISOString() }
      historyItems.unshift(created)
      return jsonResponse(created, 201)
    }
    if (url.includes('/api/history/') && method === 'DELETE') {
      const id = Number(url.split('/').pop())
      const idx = historyItems.findIndex((i) => i.id === id)
      if (idx >= 0) historyItems.splice(idx, 1)
      return new Response(null, { status: 204 })
    }
    if (url.endsWith('/api/conversations') && method === 'GET') {
      return jsonResponse({ items: conversations })
    }
    if (url.endsWith('/api/conversations') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}'))
      const created = {
        id: 1,
        title: 'Hindi & English',
        speaker_a_lang: body.speaker_a_lang,
        speaker_b_lang: body.speaker_b_lang,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        turn_count: 0,
        turns: [],
      }
      conversations.unshift(created)
      return jsonResponse(created, 201)
    }
    if (url.match(/\/api\/conversations\/\d+\/turns$/) && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}'))
      return jsonResponse({ id: 101, conversation_id: 1, ...body, created_at: new Date().toISOString() }, 201)
    }
    return jsonResponse({ error: { code: 'not_found', message: 'Not found', request_id: 'x' } }, 404)
  })

  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function renderApp(initialRoute = '/') {
  return render(
    <SettingsProvider>
      <CapabilitiesProvider>
        <MemoryRouter initialEntries={[initialRoute]}>
          <App />
        </MemoryRouter>
      </CapabilitiesProvider>
    </SettingsProvider>
  )
}

describe('Lingua app', () => {
  beforeEach(() => {
    delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition
    delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
  })

  it('shows onboarding for first-time users and persists selection', async () => {
    setupMockFetch({ prefs: { ...DEFAULT_PREFS, onboarding_completed: false } })
    const user = userEvent.setup()
    renderApp('/')

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Tamil/i }))
    await user.click(screen.getByRole('button', { name: /Start using Lingua/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    expect(screen.getByText(/Tamil \(தமிழ்\)/)).toBeInTheDocument()
  })

  it('handles text input, honest Gemini-not-configured notice, and clipboard copy', async () => {
    setupMockFetch()
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })

    renderApp('/')

    const input = await screen.findByLabelText(/Type your message to translate/i)
    await user.type(input, 'Good morning doctor')
    await user.click(screen.getByRole('button', { name: /Translate/i }))

    expect(await screen.findByText('Good morning doctor')).toBeInTheDocument()
    expect(await screen.findByText(/Gemini translation is not configured on this server/i)).toBeInTheDocument()

    const copyBtn = screen.getAllByRole('button', { name: /^Copy$/i })[0]
    await user.click(copyBtn)
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('Good morning doctor'))
    expect(await screen.findByRole('button', { name: /Copied/i })).toBeInTheDocument()
  })

  it('shows actionable error when browser speech recognition is blocked', async () => {
    setupMockFetch()

    class MockDeniedRecognition {
      lang = ''
      interimResults = false
      maxAlternatives = 1
      onresult = null
      onerror: ((e: { error: string }) => void) | null = null
      onend: (() => void) | null = null
      start() {
        this.onerror?.({ error: 'not-allowed' })
      }
      stop() {}
      abort() {}
    }

    Object.defineProperty(window, 'SpeechRecognition', {
      value: MockDeniedRecognition,
      configurable: true,
    })

    const user = userEvent.setup()
    renderApp('/')

    await user.click(await screen.findByRole('button', { name: /Start speaking/i }))
    expect(await screen.findByText(/Microphone is blocked/i)).toBeInTheDocument()
  })

  it('filters languages and honestly flags experimental Gemini languages', async () => {
    setupMockFetch()
    const user = userEvent.setup()
    renderApp('/language')

    const search = await screen.findByLabelText(/Search languages/i)
    await user.type(search, 'Bodo')

    expect(screen.getByText(/Bodo · Devanagari/i)).toBeInTheDocument()
    expect(screen.getByText(/ASR: Experimental/i)).toBeInTheDocument()
    expect(screen.getByText(/TTS: Browser voice/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Bodo/i }))
    expect(await screen.findByText(/Saved Bodo/i)).toBeInTheDocument()
  })

  it('toggles accessibility settings and deletes history entries', async () => {
    setupMockFetch({
      historyItems: [
        {
          id: 7,
          source_text: 'Please bring water',
          translated_text: 'कृपया पानी लाइए',
          source_lang: 'en',
          detected_lang: 'en',
          detection_confidence: 0.9,
          target_lang: 'hi',
          translation_status: 'translated',
          input_mode: 'text',
          provider: 'gemini',
          created_at: new Date().toISOString(),
        },
      ],
    })

    const user = userEvent.setup()
    renderApp('/settings')

    expect(await screen.findByText('Please bring water')).toBeInTheDocument()
    await user.click(screen.getByRole('switch', { name: /High contrast/i }))
    expect(document.documentElement.classList.contains('hc')).toBe(true)

    await user.click(screen.getByRole('button', { name: /Increase text size/i }))
    expect(document.documentElement.style.fontSize).toBe('110%')

    await user.click(screen.getByRole('button', { name: /Delete history item 7/i }))
    await waitFor(() => expect(screen.queryByText('Please bring water')).not.toBeInTheDocument())
  })

  it('records a conversation turn, speaks via browser TTS, and swaps speaker languages', async () => {
    setupMockFetch()
    const user = userEvent.setup()
    renderApp('/conversation')

    const inputA = await screen.findByLabelText(/Type message for You/i)
    await user.type(inputA, 'Namaste')
    await user.click(screen.getAllByRole('button', { name: /^Send$/i })[0])

    expect(await screen.findByText('Namaste')).toBeInTheDocument()
    expect(await screen.findByText(/1 turn saved locally/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Read aloud/i }))
    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: /Swap speaker languages/i }))
    expect(await screen.findByLabelText(/You read in/i)).toHaveValue('en')
  })

  it('retries transient GET errors and recovers without looping', async () => {
    let capCalls = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.endsWith('/api/capabilities')) {
          capCalls += 1
          if (capCalls === 1) return jsonResponse({ error: { code: 'http_503', message: 'Waking up' } }, 503)
          return jsonResponse(DEFAULT_CAPS)
        }
        if (url.endsWith('/api/languages')) return jsonResponse({ languages: FALLBACK_LANGUAGES })
        if (url.endsWith('/api/preferences')) return jsonResponse(DEFAULT_PREFS)
        return jsonResponse({}, 404)
      })
    )

    renderApp('/')
    expect(await screen.findByRole('button', { name: /Start speaking/i })).toBeInTheDocument()
    await waitFor(() => expect(capCalls).toBe(2))
    expect(screen.queryByText(/temporarily unavailable/i)).not.toBeInTheDocument()
  })
})
