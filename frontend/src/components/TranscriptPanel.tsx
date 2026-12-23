import { Check, Copy } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Button } from './Button'
import { AudioControls } from './AudioControls'
import type { PlaybackState } from '../hooks/useAudioPlayback'

interface TranscriptPanelProps {
  title: string
  value: string
  emptyMessage: string
  langCode?: string
  badge?: ReactNode
  note?: ReactNode
  accent?: 'neutral' | 'brand'
  playbackState: PlaybackState
  isPlayingThis: boolean
  onPlay: () => void
  onPause: () => void
  onResume: () => void
  onRepeat: () => void
  onStop: () => void
}

export function TranscriptPanel({
  title,
  value,
  emptyMessage,
  langCode,
  badge,
  note,
  accent = 'neutral',
  playbackState,
  isPlayingThis,
  onPlay,
  onPause,
  onResume,
  onRepeat,
  onStop,
}: TranscriptPanelProps) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')

  useEffect(() => {
    setCopyState('idle')
  }, [value])

  useEffect(() => {
    if (copyState === 'idle') return
    const timer = window.setTimeout(() => setCopyState('idle'), 2400)
    return () => window.clearTimeout(timer)
  }, [copyState])

  async function handleCopy() {
    if (!value) return
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable')
      }
      await navigator.clipboard.writeText(value)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  return (
    <section
      className={[
        'lingua-card flex flex-col gap-4',
        accent === 'brand' ? 'border-brand/40 bg-surface' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-ink-muted">{title}</h2>
        {badge}
      </div>

      <div className="min-h-[4.5rem]">
        {value ? (
          <p
            lang={langCode}
            dir="auto"
            className="break-words text-2xl font-medium leading-snug text-ink sm:text-[1.7rem]"
          >
            {value}
          </p>
        ) : (
          <p className="text-lg leading-relaxed text-ink-muted">{emptyMessage}</p>
        )}
      </div>

      {note}

      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-line/80 pt-3.5">
        <AudioControls
          playbackState={playbackState}
          isActive={isPlayingThis}
          disabled={!value}
          onPlay={onPlay}
          onPause={onPause}
          onResume={onResume}
          onRepeat={onRepeat}
          onStop={onStop}
        />

        <div className="flex items-center gap-2">
          <Button size="md" variant="secondary" disabled={!value} onClick={() => void handleCopy()}>
            {copyState === 'copied' ? (
              <>
                <Check size={20} strokeWidth={2.4} aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy size={20} strokeWidth={2.2} aria-hidden="true" />
                Copy
              </>
            )}
          </Button>
          {copyState === 'failed' && (
            <span role="alert" className="text-sm font-medium text-danger">
              Could not copy automatically
            </span>
          )}
        </div>
      </div>
    </section>
  )
}
