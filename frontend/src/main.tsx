import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App } from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { CapabilitiesProvider } from './state/capabilities'
import { SettingsProvider } from './state/settings'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <SettingsProvider>
        <CapabilitiesProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </CapabilitiesProvider>
      </SettingsProvider>
    </ErrorBoundary>
  </StrictMode>
)
