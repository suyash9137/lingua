import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { OnboardingModal } from './components/OnboardingModal'
import Conversation from './pages/Conversation'
import Home from './pages/Home'
import Language from './pages/Language'
import SettingsPage from './pages/Settings'
import { useCapabilities } from './state/capabilities'
import { useSettings } from './state/settings'

export function App() {
  const { settings, updateSettings } = useSettings()
  const { languages } = useCapabilities()

  return (
    <>
      <AppShell>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/language" element={<Language />} />
          <Route path="/conversation" element={<Conversation />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>

      <OnboardingModal
        open={!settings.onboarding_completed}
        languages={languages}
        initialLang={settings.target_lang}
        onComplete={(lang) => {
          updateSettings({ target_lang: lang, onboarding_completed: true })
        }}
      />
    </>
  )
}
