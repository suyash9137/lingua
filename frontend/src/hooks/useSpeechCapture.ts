import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../api/client'
import type { InputMode } from '../types'

const DEFAULT_MAX_DURATION_SECONDS = 60

export interface CaptureResult {
  text: string
  detectedLang: string | null
  detectionConfidence: number | null
  inputMode: InputMode
}

interface SpeechCaptureOptions {
  serverSttEnabled: boolean
  maxDurationSeconds?: number
  onResult: (result: CaptureResult) => void
}

type BrowserSpeechRecognition = {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

function getSpeechRecognitionCtor(): (new () => BrowserSpeechRecognition) | undefined {
  const win = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition
  }
  return win.SpeechRecognition ?? win.webkitSpeechRecognition
}

export function useSpeechCapture({
  serverSttEnabled,
  maxDurationSeconds = DEFAULT_MAX_DURATION_SECONDS,
  onResult,
}: SpeechCaptureOptions) {
  const [listening, setListening] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const [error, setError] = useState('')
  const [modeNote, setModeNote] = useState('')

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const abortCtrlRef = useRef<AbortController | null>(null)
  const durationTimerRef = useRef<number | null>(null)
  const startedAtRef = useRef<number>(0)
  const cancelledRef = useRef(false)
  const submittingRef = useRef(false)

  const clearTimer = () => {
    if (durationTimerRef.current !== null) {
      window.clearTimeout(durationTimerRef.current)
      durationTimerRef.current = null
    }
  }

  const cleanupStream = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }

  const abort = useCallback(() => {
    cancelledRef.current = true
    clearTimer()
    recognitionRef.current?.abort()
    recognitionRef.current = null
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop()
    }
    recorderRef.current = null
    chunksRef.current = []
    cleanupStream()
    abortCtrlRef.current?.abort()
    abortCtrlRef.current = null
    submittingRef.current = false
    setListening(false)
    setTranscribing(false)
  }, [])

  useEffect(() => abort, [abort])

  const startServerCapture = useCallback(async () => {
    if (submittingRef.current) return
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('This browser cannot record audio. Please type your words below.')
      return
    }
    cancelledRef.current = false
    setModeNote('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')
            ? 'audio/ogg;codecs=opus'
            : ''
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
      chunksRef.current = []
      startedAtRef.current = Date.now()

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }

      recorder.onstop = async () => {
        clearTimer()
        cleanupStream()
        setListening(false)
        if (cancelledRef.current || submittingRef.current) return

        const durationSeconds = Math.max(0.1, (Date.now() - startedAtRef.current) / 1000)
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        chunksRef.current = []
        if (blob.size === 0) {
          setError('No audio was captured. Tap the microphone and try again.')
          return
        }

        // Guard against duplicate uploads of the same recording.
        submittingRef.current = true
        const ctrl = new AbortController()
        abortCtrlRef.current = ctrl
        setTranscribing(true)
        try {
          const ext = blob.type.includes('ogg') ? 'ogg' : 'webm'
          const res = await api.transcribe(blob, `speech.${ext}`, 'auto', ctrl.signal, durationSeconds)
          if (res.unclear || !res.transcript.trim()) {
            setError(res.note || 'Could not hear clearly. Please speak again a little closer to the microphone.')
            return
          }
          if (res.note) setModeNote(res.note)
          onResult({
            text: res.transcript.trim(),
            detectedLang: res.detected_lang,
            detectionConfidence: res.detection_confidence,
            inputMode: 'voice',
          })
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') return
          setError((err as Error).message || 'Could not understand the recording. Please try again.')
        } finally {
          submittingRef.current = false
          setTranscribing(false)
          abortCtrlRef.current = null
        }
      }

      recorderRef.current = recorder
      recorder.start()
      setListening(true)
      // Enforce explicit max recording duration; never record continuously in background.
      durationTimerRef.current = window.setTimeout(() => {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          setModeNote(`Stopped automatically at ${maxDurationSeconds} seconds. Sending your speech…`)
          recorderRef.current.stop()
        }
      }, maxDurationSeconds * 1000)
    } catch (err) {
      cleanupStream()
      clearTimer()
      const name = (err as { name?: string })?.name
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError('Microphone permission is blocked. Allow microphone access in your browser settings, then tap again.')
      } else if (name === 'NotFoundError') {
        setError('No microphone was found on this device. You can type your words below.')
      } else {
        setError('Could not start the microphone. Please try again or type below.')
      }
    }
  }, [maxDurationSeconds, onResult])

  const startBrowserCapture = useCallback(() => {
    const Recognition = getSpeechRecognitionCtor()
    if (!Recognition) {
      setError('This browser cannot listen to voice. Type your words below, or open Lingua in Chrome or Edge.')
      return
    }
    cancelledRef.current = false
    recognitionRef.current?.abort()
    const rec = new Recognition()
    // Browser SpeechRecognition requires a single locale; it cannot auto-detect languages.
    rec.lang = navigator.language || 'en-IN'
    rec.interimResults = false
    rec.maxAlternatives = 1
    setModeNote(`Using browser voice fallback (${rec.lang}). Add GEMINI_API_KEY on the server for automatic language detection.`)

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim()
      if (transcript) {
        onResult({
          text: transcript,
          detectedLang: null,
          detectionConfidence: null,
          inputMode: 'voice',
        })
      }
    }
    rec.onerror = (event) => {
      if (event.error === 'aborted') return
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError('Microphone is blocked. Allow microphone access in your browser settings, then tap again.')
      } else if (event.error === 'no-speech') {
        setError('No speech heard. Tap the microphone and speak clearly.')
      } else if (event.error === 'audio-capture') {
        setError('No microphone was found on this device. You can type your words below.')
      } else {
        setError('Listening failed. Check your connection and try again, or type below.')
      }
    }
    rec.onend = () => setListening(false)
    recognitionRef.current = rec
    try {
      rec.start()
      setListening(true)
    } catch {
      setError('Could not start the microphone. Please try again.')
    }
  }, [onResult])

  const start = useCallback(() => {
    setError('')
    if (serverSttEnabled) {
      void startServerCapture()
    } else {
      startBrowserCapture()
    }
  }, [serverSttEnabled, startServerCapture, startBrowserCapture])

  const stop = useCallback(() => {
    clearTimer()
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop()
    }
    recognitionRef.current?.stop()
  }, [])

  return {
    listening,
    transcribing,
    error,
    modeNote,
    clearError: () => setError(''),
    start,
    stop,
    abort,
    browserSupported: Boolean(getSpeechRecognitionCtor()),
  }
}
