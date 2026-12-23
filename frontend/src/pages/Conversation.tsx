import { ArrowLeftRight, MessageSquarePlus, Send, Square, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError } from '../api/client'
import { AudioControls } from '../components/AudioControls'
import { Button } from '../components/Button'
import { ConfirmAction } from '../components/ConfirmAction'
import { MicButton } from '../components/MicButton'
import { NoticeBanner } from '../components/NoticeBanner'
import { useAudioPlayback } from '../hooks/useAudioPlayback'
import { useSpeechCapture, type CaptureResult } from '../hooks/useSpeechCapture'
import { languageLabel } from '../languages'
import { useCapabilities } from '../state/capabilities'
import { useSettings } from '../state/settings'
import type { ConversationDetail, ConversationSummary, InputMode, SpeakerRole, TranslationStatus } from '../types'

interface SpeakerZoneProps {
  role: SpeakerRole
  title: string
  subtitle: string
  accent: 'brand' | 'sun'
  listening: boolean
  processing: boolean
  activeRole: SpeakerRole
  onStartSpeak: () => void
  onStopSpeak: () => void
  onSubmitText: (text: string) => void
  textValue: string
  onTextChange: (value: string) => void
}

function SpeakerZone({
  role,
  title,
  subtitle,
  accent,
  listening,
  processing,
  activeRole,
  onStartSpeak,
  onStopSpeak,
  onSubmitText,
  textValue,
  onTextChange,
}: SpeakerZoneProps) {
  const isThisListening = listening && activeRole === role
  const isThisProcessing = processing && activeRole === role
  const borderClass = accent === 'brand' ? 'border-t-[6px] border-t-brand' : 'border-t-[6px] border-t-sun'

  return (
    <section className={`lingua-card flex flex-col items-center gap-4 ${borderClass}`}>
      <div className="w-full text-center">
        <h2 className="font-display text-2xl font-bold text-ink">{title}</h2>
        <p className="mt-0.5 text-base text-ink-muted">{subtitle}</p>
      </div>

      <MicButton
        compact
        listening={isThisListening}
        processing={isThisProcessing}
        disabled={listening && activeRole !== role}
        statusText={
          isThisListening
            ? 'Listening…'
            : isThisProcessing
              ? 'Processing…'
              : 'Tap to speak'
        }
        onToggle={isThisListening ? onStopSpeak : onStartSpeak}
      />

      <form
        className="flex w-full flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault()
          const cleaned = textValue.trim()
          if (cleaned && !processing) onSubmitText(cleaned)
        }}
      >
        <input
          type="text"
          className="lingua-field flex-1"
          aria-label={`Type message for ${title}`}
          placeholder="Or type here…"
          maxLength={5000}
          value={textValue}
          onChange={(e) => onTextChange(e.target.value)}
        />
        <Button type="submit" size="md" variant={accent === 'brand' ? 'primary' : 'sun'} disabled={!textValue.trim() || processing}>
          <Send size={18} strokeWidth={2.2} aria-hidden="true" />
          Send
        </Button>
      </form>
    </section>
  )
}

export default function Conversation() {
  const { settings, updateSettings } = useSettings()
  const { languages, capabilities } = useCapabilities()

  const speakerALang = settings.target_lang
  const speakerBLang = settings.secondary_lang === speakerALang
    ? (speakerALang === 'en' ? 'hi' : 'en')
    : settings.secondary_lang

  const [summaries, setSummaries] = useState<ConversationSummary[]>([])
  const [activeConversation, setActiveConversation] = useState<ConversationDetail | null>(null)
  const [activeSpeaker, setActiveSpeaker] = useState<SpeakerRole>('a')
  const [textA, setTextA] = useState('')
  const [textB, setTextB] = useState('')
  const [busy, setBusy] = useState(false)
  const [statusError, setStatusError] = useState('')
  const [infoNote, setInfoNote] = useState('')
  const inFlightRef = useRef(false)
  const activeSpeakerRef = useRef<SpeakerRole>('a')
  const translateAbortRef = useRef<AbortController | null>(null)

  const serverSttEnabled = Boolean(capabilities?.stt.configured)

  const playback = useAudioPlayback({
    speed: settings.speech_speed,
    languages,
  })

  const refreshConversations = useCallback(async (selectId?: number) => {
    try {
      const { items } = await api.listConversations()
      setSummaries(items)
      const targetId = selectId ?? items[0]?.id
      if (targetId) {
        const detail = await api.getConversation(targetId)
        setActiveConversation(detail)
      } else {
        setActiveConversation(null)
      }
      setStatusError('')
    } catch (err) {
      setStatusError((err as Error).message)
    }
  }, [])

  useEffect(() => {
    void refreshConversations()
  }, [refreshConversations])

  const ensureConversation = useCallback(async (): Promise<ConversationDetail> => {
    if (activeConversation) return activeConversation
    const created = await api.createConversation({
      speaker_a_lang: speakerALang,
      speaker_b_lang: speakerBLang,
    })
    setActiveConversation(created)
    setSummaries((prev) => [
      {
        id: created.id,
        title: created.title,
        speaker_a_lang: created.speaker_a_lang,
        speaker_b_lang: created.speaker_b_lang,
        created_at: created.created_at,
        updated_at: created.updated_at,
        turn_count: 0,
        last_message: null,
      },
      ...prev,
    ])
    return created
  }, [activeConversation, speakerALang, speakerBLang])

  const submitTurn = useCallback(
    async (
      speaker: SpeakerRole,
      rawText: string,
      meta?: { inputMode?: InputMode; detectedLang?: string | null; detectionConfidence?: number | null }
    ) => {
      const text = rawText.trim()
      if (!text || inFlightRef.current) return
      inFlightRef.current = true
      setBusy(true)
      setActiveSpeaker(speaker)
      activeSpeakerRef.current = speaker
      setStatusError('')
      setInfoNote('')

      translateAbortRef.current?.abort()
      const ctrl = new AbortController()
      translateAbortRef.current = ctrl

      const targetLang = speaker === 'a' ? speakerBLang : speakerALang
      let detectedLang = meta?.detectedLang ?? null
      let detectionConfidence = meta?.detectionConfidence ?? null
      let translatedText: string | null = null
      let translationStatus: TranslationStatus = 'untranslated'
      let provider: string | null = null

      try {
        const res = await api.translate(
          {
            text,
            target_lang: targetLang,
            source_lang: detectedLang ?? 'auto',
            style: 'conversational',
          },
          ctrl.signal
        )
        translatedText = res.translated_text
        detectedLang = res.detected_lang ?? res.source_lang ?? detectedLang
        detectionConfidence = res.detection_confidence ?? detectionConfidence
        provider = `${res.provider} (${res.model})`
        if (res.notes) setInfoNote(res.notes)
        translationStatus = 'translated'
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          inFlightRef.current = false
          translateAbortRef.current = null
          setBusy(false)
          return
        }
        if (err instanceof ApiError && err.status === 501) {
          translationStatus = 'untranslated'
          setInfoNote('Turn saved without translation. Set GEMINI_API_KEY in backend/.env for live bidirectional translation.')
        } else {
          translationStatus = 'failed'
          setStatusError((err as Error).message)
        }
        if (!detectedLang) {
          try {
            const det = await api.detectLanguage(text, ctrl.signal)
            detectedLang = det.detected_lang
            detectionConfidence = det.confidence
          } catch {
            /* ignore fallback error */
          }
        }
      }

      try {
        const conv = await ensureConversation()
        const savedTurn = await api.addConversationTurn(conv.id, {
          speaker,
          source_text: text,
          translated_text: translatedText,
          source_lang: detectedLang,
          detected_lang: detectedLang,
          detection_confidence: detectionConfidence,
          target_lang: targetLang,
          translation_status: translationStatus,
          input_mode: meta?.inputMode ?? 'text',
          provider,
        })
        setActiveConversation((prev) =>
          prev && prev.id === conv.id
            ? { ...prev, turns: [...prev.turns, savedTurn], turn_count: prev.turns.length + 1 }
            : prev
        )
        if (speaker === 'a') setTextA('')
        else setTextB('')
      } catch (err) {
        setStatusError((err as Error).message)
      } finally {
        inFlightRef.current = false
        translateAbortRef.current = null
        setBusy(false)
      }
    },
    [ensureConversation, speakerALang, speakerBLang]
  )

  const handleVoiceResult = useCallback(
    (capture: CaptureResult) => {
      void submitTurn(activeSpeakerRef.current, capture.text, {
        inputMode: capture.inputMode,
        detectedLang: capture.detectedLang,
        detectionConfidence: capture.detectionConfidence,
      })
    },
    [submitTurn]
  )

  const mic = useSpeechCapture({
    serverSttEnabled,
    maxDurationSeconds: capabilities?.stt.max_audio_duration_seconds ?? 60,
    onResult: handleVoiceResult,
  })

  const startSpeakerMic = (role: SpeakerRole) => {
    playback.stop()
    activeSpeakerRef.current = role
    setActiveSpeaker(role)
    mic.start()
  }

  const stopAll = () => {
    mic.abort()
    playback.stop()
    translateAbortRef.current?.abort()
  }

  const handleCreateNew = async () => {
    try {
      const created = await api.createConversation({
        speaker_a_lang: speakerALang,
        speaker_b_lang: speakerBLang,
      })
      setActiveConversation(created)
      await refreshConversations(created.id)
      setInfoNote('Started a new conversation.')
    } catch (err) {
      setStatusError((err as Error).message)
    }
  }

  const handleDeleteActive = async () => {
    if (!activeConversation) return
    try {
      await api.deleteConversation(activeConversation.id)
      setActiveConversation(null)
      await refreshConversations()
    } catch (err) {
      setStatusError((err as Error).message)
    }
  }

  const handleSwapLanguages = () => {
    updateSettings({ target_lang: speakerBLang, secondary_lang: speakerALang })
  }

  const aName = languageLabel(languages, speakerALang)
  const bName = languageLabel(languages, speakerBLang)
  const sameLanguage = speakerALang === speakerBLang

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-ink sm:text-4xl">
            Two-person conversation
          </h1>
          <p className="mt-1 text-lg text-ink-muted">
            Each speaker taps their own button. Automatic language detection identifies who is speaking.
          </p>
        </div>
        <Button variant="secondary" size="md" onClick={() => void handleCreateNew()}>
          <MessageSquarePlus size={20} strokeWidth={2.2} aria-hidden="true" />
          New chat
        </Button>
      </div>

      {/* Language Pair Controls */}
      <section className="lingua-card flex flex-col gap-4 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="speaker-a-lang" className="mb-1.5 block text-base font-semibold text-ink">
            You read in
          </label>
          <select
            id="speaker-a-lang"
            className="lingua-field"
            value={speakerALang}
            onChange={(e) => updateSettings({ target_lang: e.target.value })}
          >
            {languages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name} ({l.native_name})
              </option>
            ))}
          </select>
        </div>

        <Button
          variant="secondary"
          size="md"
          onClick={handleSwapLanguages}
          aria-label="Swap speaker languages"
          className="sm:mb-0.5"
        >
          <ArrowLeftRight size={20} strokeWidth={2.2} aria-hidden="true" />
          Swap
        </Button>

        <div className="flex-1">
          <label htmlFor="speaker-b-lang" className="mb-1.5 block text-base font-semibold text-ink">
            Other person reads in
          </label>
          <select
            id="speaker-b-lang"
            className="lingua-field"
            value={speakerBLang}
            onChange={(e) => updateSettings({ secondary_lang: e.target.value })}
          >
            {languages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name} ({l.native_name})
              </option>
            ))}
          </select>
        </div>
      </section>

      {sameLanguage && (
        <NoticeBanner tone="warning">
          Both speakers are currently set to {aName}. Choose a different language for the other person or tap Swap.
        </NoticeBanner>
      )}
      {mic.error && <NoticeBanner tone="error">{mic.error}</NoticeBanner>}
      {statusError && <NoticeBanner tone="error">{statusError}</NoticeBanner>}
      {infoNote && <NoticeBanner tone="warning">{infoNote}</NoticeBanner>}
      {playback.notice && <NoticeBanner tone="warning">{playback.notice}</NoticeBanner>}

      {/* Distinct Two-Person Speaker Sections */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <SpeakerZone
          role="a"
          title="You"
          subtitle={`Translates to ${bName}`}
          accent="brand"
          listening={mic.listening}
          processing={busy || mic.transcribing}
          activeRole={activeSpeaker}
          onStartSpeak={() => startSpeakerMic('a')}
          onStopSpeak={mic.stop}
          onSubmitText={(t) => void submitTurn('a', t, { inputMode: 'text' })}
          textValue={textA}
          onTextChange={setTextA}
        />

        <SpeakerZone
          role="b"
          title="Other person"
          subtitle={`Translates to ${aName}`}
          accent="sun"
          listening={mic.listening}
          processing={busy || mic.transcribing}
          activeRole={activeSpeaker}
          onStartSpeak={() => startSpeakerMic('b')}
          onStopSpeak={mic.stop}
          onSubmitText={(t) => void submitTurn('b', t, { inputMode: 'text' })}
          textValue={textB}
          onTextChange={setTextB}
        />
      </div>

      {(mic.listening || mic.transcribing || playback.state !== 'idle' || busy) && (
        <Button variant="danger" fullWidth onClick={stopAll}>
          <Square size={20} fill="currentColor" aria-hidden="true" />
          Stop listening, translating, or reading
        </Button>
      )}

      {/* Shared Conversation History */}
      <section className="lingua-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-ink">Conversation history</h2>
            <p className="text-base text-ink-muted">
              {activeConversation
                ? `${activeConversation.turns.length} turn${activeConversation.turns.length === 1 ? '' : 's'} saved locally`
                : 'Send or speak a message above to start recording turns.'}
            </p>
          </div>
          {activeConversation && (
            <ConfirmAction
              label="Delete conversation"
              confirmLabel="Confirm delete"
              icon={<Trash2 size={18} strokeWidth={2.2} aria-hidden="true" />}
              onConfirm={() => void handleDeleteActive()}
            />
          )}
        </div>

        {summaries.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {summaries.slice(0, 6).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void refreshConversations(item.id)}
                className={[
                  'pressable min-h-11 rounded-full border px-3.5 text-sm font-semibold',
                  activeConversation?.id === item.id
                    ? 'border-brand bg-brand text-surface'
                    : 'border-line bg-paper text-ink hover-surface',
                ].join(' ')}
              >
                {item.title} ({item.turn_count})
              </button>
            ))}
          </div>
        )}

        {!activeConversation || activeConversation.turns.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-paper px-5 py-8 text-center text-ink-muted">
            <p className="text-lg font-medium text-ink">No turns yet</p>
            <p className="mt-1 text-base">
              Turns from both speakers will appear here in order, ready to read aloud.
            </p>
          </div>
        ) : (
          <ol className="space-y-3">
            {activeConversation.turns.map((turn) => {
              const isA = turn.speaker === 'a'
              const turnKey = `turn-${turn.id}`
              const spokenText = turn.translated_text || turn.source_text
              const spokenLang = turn.translated_text ? turn.target_lang : turn.detected_lang ?? undefined
              return (
                <li
                  key={turn.id}
                  className={[
                    'rounded-2xl border-l-4 border border-line bg-paper p-4 space-y-2',
                    isA ? 'border-l-brand' : 'border-l-sun',
                  ].join(' ')}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-muted">
                    <span className="font-bold text-ink">
                      {isA ? 'You' : 'Other person'}
                      {turn.detected_lang && ` · ${languageLabel(languages, turn.detected_lang)}`}
                    </span>
                    <span className="tabular-nums">
                      {new Date(turn.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <p dir="auto" className="text-lg text-ink">
                    {turn.source_text}
                  </p>

                  {turn.translated_text ? (
                    <p
                      dir="auto"
                      lang={turn.target_lang}
                      className="rounded-xl bg-surface px-3.5 py-2.5 text-xl font-semibold text-brand"
                    >
                      {turn.translated_text}
                    </p>
                  ) : (
                    <p className="text-sm font-medium text-warn">
                      {turn.translation_status === 'failed'
                        ? `Translation failed (target: ${languageLabel(languages, turn.target_lang)})`
                        : `Waiting for AI configuration (target: ${languageLabel(languages, turn.target_lang)})`}
                    </p>
                  )}

                  <AudioControls
                    playbackState={playback.state}
                    isActive={playback.activeKey === turnKey}
                    onPlay={() => playback.play(turnKey, spokenText, spokenLang)}
                    onPause={playback.pause}
                    onResume={playback.resume}
                    onRepeat={() => playback.repeat(turnKey, spokenText, spokenLang)}
                    onStop={playback.stop}
                  />
                </li>
              )
            })}
          </ol>
        )}
      </section>
    </div>
  )
}
