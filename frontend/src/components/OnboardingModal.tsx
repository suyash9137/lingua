import { ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Button } from './Button'
import { LanguagePicker } from './LanguagePicker'
import type { LanguageItem } from '../types'

interface OnboardingModalProps {
  open: boolean
  languages: LanguageItem[]
  initialLang: string
  onComplete: (lang: string) => void
}

export function OnboardingModal({ open, languages, initialLang, onComplete }: OnboardingModalProps) {
  const [chosen, setChosen] = useState(initialLang)

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-[2px]"
    >
      <div className="enter-fade-up flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[22px] border-2 border-line bg-paper shadow-sheet">
        <div className="border-b border-line bg-surface px-6 py-5">
          <p className="font-display text-sm font-bold uppercase tracking-wider text-brand">
            Welcome to Lingua
          </p>
          <h2 id="onboarding-title" className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">
            Which language would you like to read and hear?
          </h2>
          <p className="mt-2 text-base text-ink-muted">
            You do not need to pick the other person&apos;s language. Lingua saves yours so you can just tap and speak.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <LanguagePicker
            languages={languages}
            selectedCode={chosen}
            onSelect={setChosen}
            showCapabilities={false}
            compact
          />
        </div>

        <div className="flex flex-col gap-3 border-t border-line bg-surface px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-sm text-ink-muted">
            <ShieldCheck size={20} strokeWidth={2.2} className="shrink-0 text-ok" aria-hidden="true" />
            Raw voice audio is never stored by Lingua.
          </p>
          <Button variant="primary" size="lg" onClick={() => onComplete(chosen)}>
            Start using Lingua
          </Button>
        </div>
      </div>
    </div>
  )
}
