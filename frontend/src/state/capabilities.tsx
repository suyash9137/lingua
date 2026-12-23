import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from '../api/client'
import { FALLBACK_LANGUAGES } from '../languages'
import type { LanguageItem, ServerCapabilities } from '../types'

interface CapabilitiesContextValue {
  languages: LanguageItem[]
  capabilities: ServerCapabilities | null
  serverOnline: boolean
  loading: boolean
  refresh: () => void
}

const CapabilitiesContext = createContext<CapabilitiesContextValue>({
  languages: FALLBACK_LANGUAGES,
  capabilities: null,
  serverOnline: false,
  loading: true,
  refresh: () => {},
})

export const useCapabilities = () => useContext(CapabilitiesContext)

export function CapabilitiesProvider({ children }: { children: ReactNode }) {
  const [languages, setLanguages] = useState<LanguageItem[]>(FALLBACK_LANGUAGES)
  const [capabilities, setCapabilities] = useState<ServerCapabilities | null>(null)
  const [serverOnline, setServerOnline] = useState(false)
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    setLoading(true)
    Promise.all([api.capabilities(), api.languages()])
      .then(([caps, langRes]) => {
        setCapabilities(caps)
        if (langRes.languages.length > 0) setLanguages(langRes.languages)
        setServerOnline(true)
      })
      .catch(() => {
        setServerOnline(false)
        setCapabilities(null)
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return (
    <CapabilitiesContext.Provider value={{ languages, capabilities, serverOnline, loading, refresh: load }}>
      {children}
    </CapabilitiesContext.Provider>
  )
}
