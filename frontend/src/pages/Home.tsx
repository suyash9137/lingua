import { ArrowRight, Languages, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { Button } from '../components/Button'
import { NoticeBanner } from '../components/NoticeBanner'
import { SpeakerPanel } from '../components/SpeakerPanel'
import { findLanguage } from '../languages'
import { useCapabilities } from '../state/capabilities'
import { useSettings } from '../state/settings'

export default function Home() {
  const { settings } = useSettings()
  const { languages, capabilities, serverOnline, loading, refresh } = useCapabilities()
  const target = findLanguage(languages, settings.target_lang)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-ink sm:text-4xl">
            Speak naturally
          </h1>
          <p className="mt-1 text-lg text-ink-muted">
            Lingua translates into{' '}
            <strong className="font-semibold text-ink">
              {target ? `${target.name} (${target.native_name})` : settings.target_lang}
            </strong>
            .
          </p>
        </div>

        <Link
          to="/language"
          className="pressable hover-brand-soft inline-flex min-h-12 items-center gap-2 rounded-xl border-2 border-brand bg-surface px-4 text-base font-semibold text-brand"
        >
          <Languages size={20} strokeWidth={2.2} aria-hidden="true" />
          Change language
        </Link>
      </div>

      {loading && (
        <NoticeBanner tone="info" title="Connecting to Lingua server…">
          Checking service availability. Free hosting can take a few seconds to wake up.
        </NoticeBanner>
      )}

      {!loading && !serverOnline && (
        <NoticeBanner
          tone="error"
          title="Lingua server is temporarily unavailable"
          action={
            <Button size="md" variant="secondary" onClick={refresh}>
              <RefreshCw size={18} strokeWidth={2.2} aria-hidden="true" />
              Try again
            </Button>
          }
        >
          The backend may be starting up or temporarily unreachable. You can wait a moment and tap Try again.
        </NoticeBanner>
      )}

      {!loading && serverOnline && capabilities && !capabilities.translation.configured && (
        <NoticeBanner tone="info" title="Gemini API key not configured yet">
          You can use browser voice fallback, text input, language selection, accessibility settings, and history right now. Set{' '}
          <code className="rounded bg-surface px-1.5 py-0.5 text-sm font-semibold">GEMINI_API_KEY</code>{' '}
          in <code className="rounded bg-surface px-1.5 py-0.5 text-sm font-semibold">backend/.env</code>{' '}
          to enable Gemini speech recognition and multilingual translation. Read-aloud uses your browser&apos;s built-in voice.
        </NoticeBanner>
      )}

      <SpeakerPanel key={settings.target_lang} targetLang={settings.target_lang} />

      <Link
        to="/conversation"
        className="pressable hover-brand flex min-h-16 w-full items-center justify-between gap-3 rounded-2xl bg-brand px-6 py-4 text-surface"
      >
        <span className="flex items-center gap-3">
          <Users size={26} strokeWidth={2.2} aria-hidden="true" />
          <span>
            <span className="block font-display text-xl font-bold">Start a two-person conversation</span>
            <span className="block text-sm text-surface/85">Take turns speaking with a doctor, neighbour, or family member</span>
          </span>
        </span>
        <ArrowRight size={24} strokeWidth={2.2} className="shrink-0" aria-hidden="true" />
      </Link>
    </div>
  )
}
