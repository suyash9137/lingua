import { useCallback, useRef, useState } from 'react'
import { api, ApiError } from '../api/client'
import { useSettings } from '../state/settings'
import type { DetectLanguageResult, InputMode, TranslationStatus } from '../types'

export interface TranslationOutcome {
  sourceText: string
  translatedText: string | null
  detectedLang: string | null
  detectionConfidence: number | null
  status: TranslationStatus
  provider: string | null
  errorMessage: string | null
}

export function useTranslation(targetLang: string, options?: { autoSaveHistory?: boolean }) {
  const { settings } = useSettings()
  const autoSaveHistory = options?.autoSaveHistory ?? true

  const [source, setSource] = useState('')
  const [result, setResult] = useState('')
  const [detectedLang, setDetectedLang] = useState<string | null>(null)
  const [detectionNote, setDetectionNote] = useState('')
  const [detectionAmbiguous, setDetectionAmbiguous] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [isUnconfigured, setIsUnconfigured] = useState(false)
  const [providerLabel, setProviderLabel] = useState('')
  const [translationNote, setTranslationNote] = useState('')

  const latestRef = useRef(0)
  const abortRef = useRef<AbortController | null>(null)
  const inFlightRef = useRef(false)

  const submit = useCallback(
    async (
      rawText: string,
      meta?: { inputMode?: InputMode; detectedLang?: string | null; detectionConfidence?: number | null }
    ): Promise<TranslationOutcome | null> => {
      const text = rawText.trim()
      if (!text || inFlightRef.current) return null

      inFlightRef.current = true
      abortRef.current?.abort()
      const ctrl = new AbortController()
      abortRef.current = ctrl
      const requestId = ++latestRef.current

      const inputMode = meta?.inputMode ?? 'text'
      setSource(text)
      setResult('')
      setError('')
      setIsUnconfigured(false)
      setDetectionNote('')
      setDetectionAmbiguous(false)
      setProviderLabel('')
      setTranslationNote('')
      setDetectedLang(meta?.detectedLang ?? null)
      setBusy(true)

      let finalDetected = meta?.detectedLang ?? null
      let finalConfidence = meta?.detectionConfidence ?? null
      let translatedText: string | null = null
      let status: TranslationStatus = 'untranslated'
      let provider: string | null = null
      let errorMessage: string | null = null
      let notes = ''

      try {
        const res = await api.translate(
          {
            text,
            target_lang: targetLang,
            source_lang: finalDetected ?? 'auto',
            style: 'conversational',
          },
          ctrl.signal
        )
        translatedText = res.translated_text
        finalDetected = res.detected_lang ?? res.source_lang ?? finalDetected
        finalConfidence = res.detection_confidence ?? finalConfidence
        provider = `${res.provider} (${res.model})`
        notes = res.notes ?? ''
        status = 'translated'
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          inFlightRef.current = false
          return null
        }
        if (err instanceof ApiError && err.status === 501) {
          status = 'untranslated'
          if (requestId === latestRef.current) setIsUnconfigured(true)
        } else {
          status = 'failed'
        }
        errorMessage = (err as Error).message || 'Could not translate right now.'

        // Honest local script-based detection fallback when server translation is unconfigured.
        if (!finalDetected) {
          try {
            const det: DetectLanguageResult = await api.detectLanguage(text, ctrl.signal)
            finalDetected = det.detected_lang
            finalConfidence = det.confidence
            if (requestId === latestRef.current) {
              setDetectionNote(det.note)
              setDetectionAmbiguous(det.ambiguous)
            }
          } catch {
            /* ignore secondary fallback error */
          }
        }
      }

      if (autoSaveHistory && settings.save_history) {
        await api
          .addHistory({
            source_text: text,
            translated_text: translatedText,
            source_lang: finalDetected,
            detected_lang: finalDetected,
            detection_confidence: finalConfidence,
            target_lang: targetLang,
            translation_status: status,
            input_mode: inputMode,
            provider,
          })
          .catch(() => {})
      }

      inFlightRef.current = false
      if (requestId === latestRef.current) {
        setDetectedLang(finalDetected)
        setResult(translatedText ?? '')
        setError(errorMessage ?? '')
        setProviderLabel(provider ?? '')
        setTranslationNote(notes)
        setBusy(false)
        abortRef.current = null
      }

      return {
        sourceText: text,
        translatedText,
        detectedLang: finalDetected,
        detectionConfidence: finalConfidence,
        status,
        provider,
        errorMessage,
      }
    },
    [autoSaveHistory, settings.save_history, targetLang]
  )

  const clear = useCallback(() => {
    abortRef.current?.abort()
    inFlightRef.current = false
    latestRef.current += 1
    setSource('')
    setResult('')
    setDetectedLang(null)
    setDetectionNote('')
    setDetectionAmbiguous(false)
    setError('')
    setIsUnconfigured(false)
    setProviderLabel('')
    setTranslationNote('')
    setBusy(false)
  }, [])

  return {
    source,
    result,
    detectedLang,
    detectionNote,
    detectionAmbiguous,
    busy,
    error,
    isUnconfigured,
    providerLabel,
    translationNote,
    submit,
    clear,
  }
}
