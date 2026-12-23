import { useCallback, useEffect, useRef, useState } from 'react'
import { findLanguage } from '../languages'
import type { LanguageItem } from '../types'

export type PlaybackState = 'idle' | 'loading' | 'playing' | 'paused'

interface AudioPlaybackOptions {
  speed: number
  languages: LanguageItem[]
}

function selectBestVoice(
  voices: SpeechSynthesisVoice[],
  targetBcp47: string,
  langCode: string
): SpeechSynthesisVoice | undefined {
  const exact = targetBcp47.toLowerCase()
  const prefix = langCode.toLowerCase()
  return (
    voices.find((v) => v.lang.toLowerCase() === exact) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(`${prefix}-`)) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix))
  )
}

/** Browser SpeechSynthesis primary playback hook (no paid server TTS provider). */
export function useAudioPlayback({ speed, languages }: AudioPlaybackOptions) {
  const [state, setState] = useState<PlaybackState>('idle')
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  const stop = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    if (mountedRef.current) {
      setState('idle')
      setActiveKey(null)
    }
  }, [])

  const play = useCallback(
    (key: string, text: string, lang?: string) => {
      const cleaned = text.trim()
      if (!cleaned) return
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setNotice('Read-aloud is not supported in this browser.')
        setState('idle')
        setActiveKey(null)
        return
      }

      const synth = window.speechSynthesis
      synth.cancel()
      const utterance = new SpeechSynthesisUtterance(cleaned)
      utterance.rate = speed

      if (lang) {
        const langSpec = findLanguage(languages, lang)
        const targetBcp47 = langSpec?.bcp47 ?? (lang === 'en' ? 'en-IN' : lang)
        utterance.lang = targetBcp47
        const voices = synth.getVoices?.() ?? []
        if (voices.length > 0) {
          const matching = selectBestVoice(voices, targetBcp47, lang)
          if (matching) {
            utterance.voice = matching
            setNotice('')
          } else {
            const label = langSpec?.name ?? lang
            setNotice(
              `Your browser does not list a ${label} voice. Spoken output may use a fallback voice or stay silent.`
            )
          }
        } else {
          setNotice('')
        }
      } else {
        setNotice('')
      }

      utterance.onstart = () => {
        if (!mountedRef.current) return
        setState('playing')
        setActiveKey(key)
      }
      utterance.onend = () => {
        if (!mountedRef.current) return
        setState('idle')
        setActiveKey(null)
      }
      utterance.onerror = () => {
        if (!mountedRef.current) return
        setState('idle')
        setActiveKey(null)
      }

      setState('playing')
      setActiveKey(key)
      synth.speak(utterance)
    },
    [languages, speed]
  )

  const pause = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause()
      setState('paused')
    }
  }, [])

  const resume = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume()
      setState('playing')
    }
  }, [])

  const repeat = useCallback(
    (key: string, text: string, lang?: string) => {
      play(key, text, lang)
    },
    [play]
  )

  return {
    state,
    activeKey,
    notice,
    play,
    pause,
    resume,
    repeat,
    stop,
    clearNotice: () => setNotice(''),
  }
}
