import { Loader2, Pause, Play, RotateCcw, Square, Volume2 } from 'lucide-react'
import { Button } from './Button'
import type { PlaybackState } from '../hooks/useAudioPlayback'

interface AudioControlsProps {
  playbackState: PlaybackState
  isActive: boolean
  disabled?: boolean
  onPlay: () => void
  onPause: () => void
  onResume: () => void
  onRepeat: () => void
  onStop: () => void
}

export function AudioControls({
  playbackState,
  isActive,
  disabled = false,
  onPlay,
  onPause,
  onResume,
  onRepeat,
  onStop,
}: AudioControlsProps) {
  const isPlaying = isActive && playbackState === 'playing'
  const isPaused = isActive && playbackState === 'paused'
  const isLoading = isActive && playbackState === 'loading'

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {isPlaying ? (
        <Button size="md" variant="primary" onClick={onPause} disabled={disabled}>
          <Pause size={20} strokeWidth={2.2} aria-hidden="true" />
          Pause
        </Button>
      ) : isPaused ? (
        <Button size="md" variant="primary" onClick={onResume} disabled={disabled}>
          <Play size={20} strokeWidth={2.2} aria-hidden="true" />
          Resume
        </Button>
      ) : (
        <Button size="md" variant="secondary" onClick={onPlay} disabled={disabled || isLoading}>
          {isLoading ? (
            <Loader2 size={20} className="animate-spin" aria-hidden="true" />
          ) : (
            <Volume2 size={20} strokeWidth={2.2} aria-hidden="true" />
          )}
          {isLoading ? 'Loading voice' : 'Read aloud'}
        </Button>
      )}

      <Button size="md" variant="secondary" onClick={onRepeat} disabled={disabled || isLoading}>
        <RotateCcw size={20} strokeWidth={2.2} aria-hidden="true" />
        Repeat
      </Button>

      {(isPlaying || isPaused || isLoading) && (
        <Button size="md" variant="danger" onClick={onStop}>
          <Square size={18} fill="currentColor" aria-hidden="true" />
          Stop
        </Button>
      )}
    </div>
  )
}
