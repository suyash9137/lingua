import { CheckCircle2 } from 'lucide-react'
import { useState } from 'react'
import { LanguagePicker } from '../components/LanguagePicker'
import { NoticeBanner } from '../components/NoticeBanner'
import { findLanguage } from '../languages'
import { useCapabilities } from '../state/capabilities'
import { useSettings } from '../state/settings'

export default function Language() {
  const { settings, updateSettings } = useSettings()
  const { languages } = useCapabilities()
  const [savedCode, setSavedCode] = useState<string | null>(null)

  const handleSelect = (code: string) => {
    updateSettings({ target_lang: code })
    setSavedCode(code)
  }

  const savedLang = findLanguage(languages, savedCode ?? settings.target_lang)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink sm:text-4xl">
          Your language
        </h1>
        <p className="mt-1 text-lg text-ink-muted">
          Choose the language you want to read and listen to. You never need to guess the other person&apos;s language.
        </p>
      </div>

      {savedCode && savedLang && (
        <NoticeBanner tone="success">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <CheckCircle2 size={18} aria-hidden="true" />
            Saved {savedLang.name} ({savedLang.native_name}) as your reading language.
          </span>
        </NoticeBanner>
      )}

      <div className="lingua-card space-y-2 text-base text-ink-muted">
        <p className="font-semibold text-ink">How language capabilities work</p>
        <p>
          Speech recognition (<strong className="text-ink">ASR</strong>) and translation (<strong className="text-ink">MT</strong>) use <strong className="text-ink">Google Gemini</strong> when configured on the backend.
          Fourteen languages are listed in Gemini&apos;s documented coverage (pending live verification with your API key), while 9 lower-resource languages are marked <strong className="text-ink">Experimental</strong> — use text input if speech recognition struggles. Read-aloud uses your browser&apos;s built-in voices.
        </p>
      </div>

      <LanguagePicker
        languages={languages}
        selectedCode={settings.target_lang}
        onSelect={handleSelect}
        showCapabilities
      />
    </div>
  )
}
