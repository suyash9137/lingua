import { Loader2, Mic, Square } from 'lucide-react'

interface MicButtonProps {
  listening: boolean
  processing: boolean
  compact?: boolean
  disabled?: boolean
  statusText: string
  subText?: string
  onToggle: () => void
}

export function MicButton({
  listening,
  processing,
  compact = false,
  disabled = false,
  statusText,
  subText,
  onToggle,
}: MicButtonProps) {
  const sizeClass = compact ? 'h-28 w-28' : 'h-40 w-40 sm:h-44 sm:w-44'
  const iconSize = compact ? 42 : 64
  const label = listening
    ? 'Stop listening'
    : processing
      ? 'Processing speech'
      : 'Start speaking'

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative flex items-center justify-center">
        {listening && (
          <span
            aria-hidden="true"
            className={`mic-ring-anim pointer-events-none absolute rounded-full border-4 border-sun ${sizeClass}`}
          />
        )}
        <button
          type="button"
          onClick={onToggle}
          disabled={disabled || processing}
          aria-label={label}
          aria-pressed={listening}
          className={[
            'pressable relative z-10 grid place-items-center rounded-full border-4 border-surface bg-sun text-ink shadow-orb disabled:cursor-not-allowed disabled:opacity-55',
            listening ? 'ring-8 ring-sun/45' : 'ring-8 ring-sun/25',
            sizeClass,
          ].join(' ')}
        >
          {processing ? (
            <Loader2 size={iconSize} strokeWidth={2.25} className="animate-spin" aria-hidden="true" />
          ) : listening ? (
            <Square size={compact ? 34 : 46} fill="currentColor" strokeWidth={2} aria-hidden="true" />
          ) : (
            <Mic size={iconSize} strokeWidth={2.2} aria-hidden="true" />
          )}
        </button>
      </div>
      <div className="text-center">
        <p role="status" aria-live="polite" className="font-display text-2xl font-bold text-ink">
          {statusText}
        </p>
        {subText && <p className="mt-1 text-base text-ink-muted">{subText}</p>}
      </div>
    </div>
  )
}
