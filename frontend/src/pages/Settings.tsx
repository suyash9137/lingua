import { RefreshCw, Search, ShieldCheck, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import { Button } from '../components/Button'
import { ConfirmAction } from '../components/ConfirmAction'
import { NoticeBanner } from '../components/NoticeBanner'
import { RangeSlider } from '../components/RangeSlider'
import { ToggleSwitch } from '../components/ToggleSwitch'
import { languageLabel } from '../languages'
import { useCapabilities } from '../state/capabilities'
import { useSettings } from '../state/settings'
import type { HistoryEntry } from '../types'

function StatusPill({ label, active }: { label: string; active: boolean }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-sm font-semibold ${
        active ? 'bg-ok-soft text-ok' : 'bg-warn-soft text-warn'
      }`}
    >
      {label}
    </span>
  )
}

export default function SettingsPage() {
  const { settings, updateSettings, syncError } = useSettings()
  const { languages, capabilities, serverOnline, refresh } = useCapabilities()

  const [items, setItems] = useState<HistoryEntry[]>([])
  const [total, setTotal] = useState(0)
  const [query, setQuery] = useState('')
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [historyMessage, setHistoryMessage] = useState('')
  const [historyError, setHistoryError] = useState('')

  const loadHistory = useCallback(async (searchText = '') => {
    setLoadingHistory(true)
    setHistoryError('')
    try {
      const res = await api.listHistory({ q: searchText, limit: 100 })
      setItems(res.items)
      setTotal(res.total)
      setHistoryMessage(res.items.length === 0 ? 'No history entries match.' : '')
    } catch (err) {
      setHistoryError((err as Error).message)
    } finally {
      setLoadingHistory(false)
    }
  }, [])

  useEffect(() => {
    void loadHistory('')
  }, [loadHistory])

  const handleDeleteOne = async (id: number) => {
    try {
      await api.deleteHistoryEntry(id)
      setItems((prev) => prev.filter((item) => item.id !== id))
      setTotal((prev) => Math.max(0, prev - 1))
    } catch (err) {
      setHistoryError((err as Error).message)
    }
  }

  const handleClearAll = async () => {
    try {
      await api.clearHistory()
      setItems([])
      setTotal(0)
      setHistoryMessage('All translation history deleted.')
    } catch (err) {
      setHistoryError((err as Error).message)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink sm:text-4xl">
          Settings
        </h1>
        <p className="mt-1 text-lg text-ink-muted">
          Adjust reading comfort, speaking speed, saved history, and privacy.
        </p>
      </div>

      {syncError && <NoticeBanner tone="warning">{syncError}</NoticeBanner>}

      {/* Accessibility Settings */}
      <section className="lingua-card space-y-6">
        <h2 className="font-display text-2xl font-bold text-ink">Accessibility</h2>

        <RangeSlider
          id="text-size-slider"
          label="Text size"
          value={settings.text_size}
          min={100}
          max={150}
          step={10}
          displayValue={`${settings.text_size}%`}
          minLabel="Standard"
          maxLabel="Extra large"
          onChange={(value) => updateSettings({ text_size: value })}
        />

        <RangeSlider
          id="speech-speed-slider"
          label="Speech speed"
          value={settings.speech_speed}
          min={0.5}
          max={1.5}
          step={0.1}
          displayValue={`${settings.speech_speed.toFixed(1)}×`}
          minLabel="Slower"
          maxLabel="Faster"
          onChange={(value) => updateSettings({ speech_speed: value })}
        />

        <div className="border-t border-line pt-3">
          <ToggleSwitch
            id="high-contrast-toggle"
            label="High contrast"
            description="Stronger black-and-white contrast and thicker borders."
            checked={settings.high_contrast}
            onChange={(checked) => updateSettings({ high_contrast: checked })}
          />
        </div>
      </section>

      {/* AI Provider Status */}
      <section className="lingua-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-bold text-ink">AI service status</h2>
          <Button variant="secondary" size="md" onClick={refresh}>
            <RefreshCw size={18} strokeWidth={2.2} aria-hidden="true" />
            Check again
          </Button>
        </div>

        {!serverOnline ? (
          <NoticeBanner tone="error">
            The Lingua backend server is not reachable right now.
          </NoticeBanner>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex flex-col justify-between gap-2 rounded-xl border border-line bg-paper p-3.5">
              <p className="font-semibold text-ink">Speech recognition</p>
              <StatusPill
                label={capabilities?.stt.configured ? `Gemini (${capabilities.stt.model ?? 'ready'})` : 'Browser fallback'}
                active={Boolean(capabilities?.stt.configured)}
              />
            </div>
            <div className="flex flex-col justify-between gap-2 rounded-xl border border-line bg-paper p-3.5">
              <p className="font-semibold text-ink">Translation</p>
              <StatusPill
                label={
                  capabilities?.translation.configured
                    ? `Gemini (${capabilities.translation.models[0] ?? 'ready'})`
                    : 'Key not set'
                }
                active={Boolean(capabilities?.translation.configured)}
              />
            </div>
            <div className="flex flex-col justify-between gap-2 rounded-xl border border-line bg-paper p-3.5">
              <p className="font-semibold text-ink">Read-aloud voice</p>
              <StatusPill label="Browser SpeechSynthesis" active />
            </div>
          </div>
        )}
      </section>

      {/* Translation History */}
      <section className="lingua-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-ink">Translation history</h2>
            <p className="text-base text-ink-muted tabular-nums">
              {total} saved {total === 1 ? 'entry' : 'entries'}
            </p>
          </div>
          <ConfirmAction
            label="Delete all history"
            confirmLabel="Tap again to delete all"
            disabled={items.length === 0 && total === 0}
            icon={<Trash2 size={18} strokeWidth={2.2} aria-hidden="true" />}
            onConfirm={() => void handleClearAll()}
          />
        </div>

        <ToggleSwitch
          id="save-history-toggle"
          label="Save new history"
          description="Keep spoken and typed text on this local server so you can review it later."
          checked={settings.save_history}
          onChange={(checked) => updateSettings({ save_history: checked })}
        />

        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault()
            void loadHistory(query)
          }}
        >
          <div className="relative flex-1">
            <Search
              size={20}
              strokeWidth={2.2}
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="search"
              className="lingua-field pl-11"
              aria-label="Search history"
              placeholder="Search saved translations…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <Button type="submit" variant="secondary" size="md">
            Search
          </Button>
        </form>

        {historyError && <NoticeBanner tone="error">{historyError}</NoticeBanner>}
        {loadingHistory && <p className="text-base text-ink-muted">Loading history…</p>}
        {!loadingHistory && !historyError && items.length === 0 && (
          <p className="rounded-xl border border-dashed border-line bg-paper px-4 py-6 text-center text-ink-muted">
            {historyMessage || 'No history yet.'}
          </p>
        )}

        {items.length > 0 && (
          <ul className="divide-y divide-line">
            {items.map((entry) => (
              <li key={entry.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-sm text-ink-muted">
                    {entry.detected_lang ? `${languageLabel(languages, entry.detected_lang)} → ` : ''}
                    {languageLabel(languages, entry.target_lang)} · {entry.input_mode}
                    {' · '}
                    <span className="tabular-nums">
                      {new Date(entry.created_at).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </p>
                  <p dir="auto" className="text-lg text-ink">
                    {entry.source_text}
                  </p>
                  <p dir="auto" className={`text-lg font-medium ${entry.translated_text ? 'text-brand' : 'text-ink-muted'}`}>
                    {entry.translated_text ?? (entry.translation_status === 'failed' ? 'Translation failed' : 'Not translated yet')}
                  </p>
                </div>

                <Button
                  variant="ghost"
                  size="md"
                  aria-label={`Delete history item ${entry.id}`}
                  onClick={() => void handleDeleteOne(entry.id)}
                  className="shrink-0 text-danger"
                >
                  <Trash2 size={18} strokeWidth={2.2} aria-hidden="true" />
                  Delete
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Privacy & Deployment Notice */}
      <section className="lingua-card space-y-3">
        <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-ink">
          <ShieldCheck size={26} strokeWidth={2.2} className="text-ok" aria-hidden="true" />
          Privacy &amp; data safety
        </h2>
        <ul className="space-y-2 text-base leading-relaxed text-ink-muted">
          <li>
            <strong className="text-ink">Raw audio is not stored.</strong> Voice clips sent for server transcription are processed transiently and discarded immediately.
          </li>
          <li>
            <strong className="text-ink">Google Gemini processing:</strong> When <code className="rounded bg-surface px-1 text-sm">GEMINI_API_KEY</code> is configured on the backend, recordings and text submitted by your action are sent securely to Google&apos;s Gemini API for transcription and translation. API keys never leave the backend. Google&apos;s free tier may use submitted data to improve its products.
          </li>
          <li>
            <strong className="text-ink">Browser speech fallback:</strong> When Gemini STT is unconfigured, your browser&apos;s built-in speech service may process audio under your browser provider&apos;s privacy policy.
          </li>
          <li>
            <strong className="text-ink">Local single-user storage:</strong> This version has no sign-in or user accounts. Everyone connected to the same server shares one preference profile and history. Authentication and user isolation are mandatory before public multi-user deployment.
          </li>
        </ul>
      </section>
    </div>
  )
}
