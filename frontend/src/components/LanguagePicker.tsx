import { Check, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { LanguageItem } from '../types'

interface LanguagePickerProps {
  languages: LanguageItem[]
  selectedCode: string
  onSelect: (code: string) => void
  showCapabilities?: boolean
  searchPlaceholder?: string
  compact?: boolean
}

function CapabilityTag({ label, active, title }: { label: string; active: boolean; title: string }) {
  return (
    <span
      title={title}
      className={[
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide',
        active
          ? 'bg-ok-soft text-ok'
          : 'bg-surface-subtle text-ink-muted',
      ].join(' ')}
    >
      {label}
    </span>
  )
}

export function LanguagePicker({
  languages,
  selectedCode,
  onSelect,
  showCapabilities = true,
  searchPlaceholder = 'Search by English or native name',
  compact = false,
}: LanguagePickerProps) {
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return languages
    return languages.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.native_name.toLowerCase().includes(q) ||
        l.script.toLowerCase().includes(q) ||
        l.region_hint.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    )
  }, [languages, query])

  const tier1 = filtered.filter((l) => l.tier === 1)
  const tier2 = filtered.filter((l) => l.tier === 2)

  const renderGroup = (heading: string, items: LanguageItem[]) => {
    if (items.length === 0) return null
    return (
      <section className="space-y-2.5">
        <h2 className="px-1 font-display text-sm font-bold uppercase tracking-wider text-ink-muted">
          {heading}
        </h2>
        <ul className={compact ? 'grid grid-cols-1 gap-2 sm:grid-cols-2' : 'grid grid-cols-1 gap-2.5 sm:grid-cols-2'}>
          {items.map((lang) => {
            const selected = lang.code === selectedCode
            return (
              <li key={lang.code}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelect(lang.code)}
                  className={[
                    'pressable flex w-full flex-col gap-2 rounded-2xl border-2 px-4 py-3.5 text-left',
                    selected
                      ? 'border-brand bg-brand-soft text-ink'
                      : 'border-line bg-surface text-ink hover-surface',
                  ].join(' ')}
                >
                  <div className="flex w-full items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span
                        lang={lang.code}
                        dir={lang.direction}
                        className="block text-xl font-bold leading-snug text-ink"
                      >
                        {lang.native_name}
                      </span>
                      <span className="block text-base text-ink-muted">
                        {lang.name}
                        {!compact && ` · ${lang.script}`}
                      </span>
                    </div>
                    <span
                      aria-hidden="true"
                      className={[
                        'grid h-8 w-8 shrink-0 place-items-center rounded-full border-2',
                        selected
                          ? 'border-brand bg-brand text-surface'
                          : 'border-line bg-surface text-transparent',
                      ].join(' ')}
                    >
                      <Check size={18} strokeWidth={3} />
                    </span>
                  </div>

                  {showCapabilities && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      <CapabilityTag
                        label={
                          lang.capabilities.asr_gemini === 'documented'
                            ? 'ASR: Gemini (unverified live)'
                            : 'ASR: Experimental (use text fallback)'
                        }
                        active={lang.capabilities.asr_gemini === 'documented'}
                        title={
                          lang.capabilities.asr_gemini === 'documented'
                            ? 'Listed in Gemini language coverage; requires live verification with API key'
                            : 'Not explicitly verified in official Gemini speech coverage; text input fallback recommended'
                        }
                      />
                      <CapabilityTag
                        label={
                          lang.capabilities.mt_gemini === 'documented'
                            ? 'MT: Gemini (unverified live)'
                            : 'MT: Experimental'
                        }
                        active={lang.capabilities.mt_gemini === 'documented'}
                        title="Gemini multilingual translation status"
                      />
                      <CapabilityTag
                        label="TTS: Browser voice"
                        active={false}
                        title="Read-aloud uses browser SpeechSynthesis voices installed on your device"
                      />
                    </div>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      </section>
    )
  }

  return (
    <div className="space-y-5">
      <div className="relative">
        <Search
          size={22}
          strokeWidth={2.2}
          aria-hidden="true"
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted"
        />
        <input
          type="search"
          className="lingua-field pl-12"
          aria-label="Search languages"
          placeholder={searchPlaceholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="lingua-card text-center text-ink-muted">
          <p className="text-lg font-semibold text-ink">No language found</p>
          <p className="mt-1 text-base">Try another spelling, script name, or region.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {renderGroup('Popular Indian Languages & English', tier1)}
          {renderGroup('More Scheduled Indian Languages', tier2)}
        </div>
      )}
    </div>
  )
}
