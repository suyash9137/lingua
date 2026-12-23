import { Send, Square } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAudioPlayback } from '../hooks/useAudioPlayback'
import { useSpeechCapture, type CaptureResult } from '../hooks/useSpeechCapture'
import { useTranslation } from '../hooks/useTranslation'
import { findLanguage, languageLabel } from '../languages'
import { useCapabilities } from '../state/capabilities'
import { useSettings } from '../state/settings'
import { Button } from './Button'
import { MicButton } from './MicButton'
import { NoticeBanner } from './NoticeBanner'
import { TranscriptPanel } from './TranscriptPanel'

interface SpeakerPanelProps {
  targetLang: string
  compact?: boolean
  hidden?: boolean
}

export function SpeakerPanel({ targetLang, compact = false, hidden = false }: SpeakerPanelProps) {
  const { settings } = useSettings()
  const { languages, capabilities } = useCapabilities()
  const [typedText, setTypedText] = useState('')

  const serverSttEnabled = Boolean(capabilities?.stt.configured)

  const translation = useTranslation(targetLang)
  const playback = useAudioPlayback({
    speed: settings.speech_speed,
    languages,
  })

  const handleCapture = (capture: CaptureResult) => {
    void translation.submit(capture.text, {
      inputMode: capture.inputMode,
      detectedLang: capture.detectedLang,
      detectionConfidence: capture.detectionConfidence,
    })
  }

  const mic = useSpeechCapture({
    serverSttEnabled,
    maxDurationSeconds: capabilities?.stt.max_audio_duration_seconds ?? 60,
    onResult: handleCapture,
  })

  useEffect(() => {
    if (hidden) {
      mic.abort()
      playback.stop()
    }
  }, [hidden, mic.abort, playback.stop])

  const statusText = mic.listening
    ? 'Listening… tap to finish'
    : mic.transcribing
      ? 'Understanding your speech…'
      : translation.busy
        ? 'Translating…'
        : 'Tap to speak'

  const statusSub = mic.listening
    ? 'Speak naturally at your own pace.'
    : serverSttEnabled
      ? 'Language will be detected automatically.'
      : 'Browser voice fallback active — or type below.'

  const detectedName = translation.detectedLang
    ? languageLabel(languages, translation.detectedLang)
    : null
  const targetSpec = findLanguage(languages, targetLang)
  const targetName = targetSpec?.name ?? targetLang

  const onSubmitTyped = (e: React.FormEvent) => {
    e.preventDefault()
    const cleaned = typedText.trim()
    if (!cleaned || translation.busy) return
    setTypedText('')
    void translation.submit(cleaned, { inputMode: 'text' })
  }

  const stopAll = () => {
    mic.abort()
    playback.stop()
  }

  return (
    <div className="space-y-6" hidden={hidden}>
      {/* Central Voice Stage */}
      <section className="lingua-card flex flex-col items-center gap-5 py-8 sm:py-10">
        <MicButton
          listening={mic.listening}
          processing={mic.transcribing || translation.busy}
          compact={compact}
          statusText={statusText}
          subText={statusSub}
          onToggle={mic.listening ? mic.stop : mic.start}
        />

        {mic.error && (
          <NoticeBanner tone="error" className="w-full max-w-xl">
            {mic.error}
          </NoticeBanner>
        )}

        {mic.modeNote && !mic.error && (
          <NoticeBanner tone="info" className="w-full max-w-xl">
            {mic.modeNote}
          </NoticeBanner>
        )}

        {/* Text Input Alternative */}
        <form
          onSubmit={onSubmitTyped}
          className="flex w-full max-w-2xl flex-col gap-2.5 pt-2 sm:flex-row"
        >
          <input
            type="text"
            className="lingua-field flex-1"
            aria-label="Type your message to translate"
            placeholder="Or type words here…"
            maxLength={5000}
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
          />
          <Button
            type="submit"
            variant="primary"
            disabled={!typedText.trim() || translation.busy}
          >
            <Send size={20} strokeWidth={2.2} aria-hidden="true" />
            Translate
          </Button>
        </form>
      </section>

      {playback.notice && (
        <NoticeBanner tone="warning">{playback.notice}</NoticeBanner>
      )}

      {/* Original & Translated Panels */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <TranscriptPanel
          title="What you said"
          value={translation.source}
          emptyMessage="Your spoken or typed words will appear here."
          langCode={translation.detectedLang ?? undefined}
          badge={
            detectedName ? (
              <span className="rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-brand">
                {translation.detectionAmbiguous ? `Likely ${detectedName}` : `Detected: ${detectedName}`}
              </span>
            ) : null
          }
          note={
            translation.detectionNote ? (
              <p className="text-sm text-ink-muted">{translation.detectionNote}</p>
            ) : null
          }
          playbackState={playback.state}
          isPlayingThis={playback.activeKey === 'source'}
          onPlay={() => playback.play('source', translation.source, translation.detectedLang ?? undefined)}
          onPause={playback.pause}
          onResume={playback.resume}
          onRepeat={() => playback.repeat('source', translation.source, translation.detectedLang ?? undefined)}
          onStop={playback.stop}
        />

        <TranscriptPanel
          title={`In ${targetName}`}
          value={translation.result}
          emptyMessage={
            translation.error
              ? 'No translation was produced.'
              : `Your translation in ${targetName} will appear here.`
          }
          langCode={targetLang}
          accent="brand"
          badge={
            translation.providerLabel ? (
              <span className="rounded-full bg-ok-soft px-3 py-1 text-sm font-semibold text-ok">
                {translation.providerLabel}
              </span>
            ) : targetSpec?.capabilities.mt_gemini === 'experimental' ? (
              <span className="rounded-full bg-warn-soft px-3 py-1 text-sm font-semibold text-warn">
                Experimental support
              </span>
            ) : null
          }
          note={
            translation.error ? (
              <NoticeBanner
                tone={translation.isUnconfigured ? 'warning' : 'error'}
                title={translation.isUnconfigured ? 'Gemini API key not configured yet' : 'Translation failed'}
              >
                {translation.error}
              </NoticeBanner>
            ) : translation.translationNote ? (
              <p className="text-sm text-warn">{translation.translationNote}</p>
            ) : null
          }
          playbackState={playback.state}
          isPlayingThis={playback.activeKey === 'result'}
          onPlay={() => playback.play('result', translation.result, targetLang)}
          onPause={playback.pause}
          onResume={playback.resume}
          onRepeat={() => playback.repeat('result', translation.result, targetLang)}
          onStop={playback.stop}
        />
      </div>

      {/* Emergency Stop All Control */}
      {(mic.listening || mic.transcribing || playback.state !== 'idle') && (
        <Button variant="danger" fullWidth onClick={stopAll}>
          <Square size={20} fill="currentColor" aria-hidden="true" />
          Stop listening and reading
        </Button>
      )}
    </div>
  )
}
