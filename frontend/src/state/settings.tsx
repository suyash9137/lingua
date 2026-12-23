import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { api } from '../api/client'
import type { Preferences } from '../types'

const STORAGE_KEY = 'lingua.preferences.v2'

export const DEFAULT_PREFERENCES: Preferences = {
  target_lang: 'hi',
  secondary_lang: 'en',
  text_size: 100,
  high_contrast: false,
  speech_speed: 0.9,
  save_history: true,
  onboarding_completed: false,
}

interface SettingsContextValue {
  settings: Preferences
  updateSettings: (patch: Partial<Omit<Preferences, 'updated_at'>>) => void
  synced: boolean
  syncError: string
}

const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_PREFERENCES,
  updateSettings: () => {},
  synced: false,
  syncError: '',
})

export const useSettings = () => useContext(SettingsContext)

function loadLocal(): Preferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      // Support migrating legacy localStorage key cleanly.
      const legacy = localStorage.getItem('lingua')
      if (legacy) {
        const parsed = JSON.parse(legacy)
        return {
          ...DEFAULT_PREFERENCES,
          target_lang: typeof parsed.lang === 'string' ? parsed.lang : DEFAULT_PREFERENCES.target_lang,
          text_size: typeof parsed.textSize === 'number' ? parsed.textSize : DEFAULT_PREFERENCES.text_size,
          speech_speed: typeof parsed.speed === 'number' ? parsed.speed : DEFAULT_PREFERENCES.speech_speed,
          high_contrast: typeof parsed.contrast === 'boolean' ? parsed.contrast : DEFAULT_PREFERENCES.high_contrast,
          save_history: typeof parsed.saveHistory === 'boolean' ? parsed.saveHistory : DEFAULT_PREFERENCES.save_history,
        }
      }
      return DEFAULT_PREFERENCES
    }
    return { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) }
  } catch {
    return DEFAULT_PREFERENCES
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Preferences>(loadLocal)
  const [synced, setSynced] = useState(false)
  const [syncError, setSyncError] = useState('')
  const didHydrateFromServer = useRef(false)
  const didUserMutate = useRef(false)

  useEffect(() => {
    document.documentElement.style.fontSize = `${settings.text_size}%`
    document.documentElement.classList.toggle('hc', settings.high_contrast)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    } catch {
      /* storage unavailable */
    }
  }, [settings])

  useEffect(() => {
    if (didHydrateFromServer.current) return
    didHydrateFromServer.current = true
    api
      .getPreferences()
      .then((remote) => {
        if (!didUserMutate.current) {
          setSettings(remote)
        }
        setSynced(true)
        setSyncError('')
      })
      .catch(() => {
        setSynced(false)
        setSyncError('Using saved device preferences until the server connects.')
      })
  }, [])

  const updateSettings = useCallback((patch: Partial<Omit<Preferences, 'updated_at'>>) => {
    didUserMutate.current = true
    setSettings((prev) => ({ ...prev, ...patch }))
    api
      .updatePreferences(patch)
      .then((remote) => {
        setSettings(remote)
        setSynced(true)
        setSyncError('')
      })
      .catch(() => {
        setSynced(false)
        setSyncError('Saved on this device; could not sync with the server yet.')
      })
  }, [])

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, synced, syncError }}>
      {children}
    </SettingsContext.Provider>
  )
}
