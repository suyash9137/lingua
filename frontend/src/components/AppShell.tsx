import { Languages, Mic, Settings, Users } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { useEffect, type ReactNode } from 'react'
import { useCapabilities } from '../state/capabilities'
import { useSettings } from '../state/settings'
import { languageLabel } from '../languages'

const NAV_ITEMS = [
  { to: '/', label: 'Speak', Icon: Mic },
  { to: '/conversation', label: 'Talk', Icon: Users },
  { to: '/language', label: 'Language', Icon: Languages },
  { to: '/settings', label: 'Settings', Icon: Settings },
] as const

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const { settings } = useSettings()
  const { languages, capabilities, serverOnline } = useCapabilities()

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    window.scrollTo({ top: 0 })
  }, [pathname])

  const aiReady = Boolean(capabilities?.translation.configured)
  const targetName = languageLabel(languages, settings.target_lang)

  return (
    <div className="min-h-screen bg-paper text-ink lg:flex">
      {/* Desktop Left Navigation Rail */}
      <aside
        aria-label="Primary navigation"
        className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-line lg:bg-surface lg:px-4 lg:py-6 lg:sticky lg:top-0 lg:h-screen"
      >
        <div className="px-3 pb-6">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="grid h-10 w-10 place-items-center rounded-xl bg-brand font-display text-xl font-bold text-surface"
            >
              L
            </span>
            <span className="font-display text-2xl font-bold tracking-tight text-brand">
              Lingua
            </span>
          </div>
          <p className="mt-2 text-sm text-ink-muted">
            Voice-first translation
          </p>
        </div>

        <nav className="flex flex-1 flex-col gap-1.5">
          {NAV_ITEMS.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                [
                  'pressable flex min-h-14 items-center gap-3.5 rounded-xl px-4 text-lg font-semibold',
                  isActive
                    ? 'bg-brand text-surface'
                    : 'text-ink hover-surface',
                ].join(' ')
              }
            >
              <Icon size={24} strokeWidth={2.2} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="mt-6 space-y-2 rounded-2xl border border-line bg-paper p-3.5 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-ink-muted">Reading in</span>
            <span className="font-semibold text-ink">{targetName}</span>
          </div>
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 rounded-full ${
                !serverOnline ? 'bg-danger' : aiReady ? 'bg-ok' : 'bg-warn'
              }`}
            />
            <span className="font-medium text-ink">
              {!serverOnline
                ? 'Server offline'
                : aiReady
                  ? 'Gemini connected'
                  : 'Browser fallback mode'}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Header (Mobile + subtle status on Desktop) */}
        <header className="sticky top-0 z-20 border-b border-line bg-surface/95 px-4 py-3.5 backdrop-blur-sm sm:px-6 lg:px-10">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 lg:hidden">
              <span
                aria-hidden="true"
                className="grid h-9 w-9 place-items-center rounded-lg bg-brand font-display text-lg font-bold text-surface"
              >
                L
              </span>
              <span className="font-display text-2xl font-bold text-brand">Lingua</span>
            </div>

            <div className="hidden items-center gap-2 text-base text-ink-muted lg:flex">
              <span>Speak naturally — Lingua identifies the language automatically.</span>
            </div>

            <NavLink
              to="/language"
              className="pressable hover-brand-soft inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-paper px-3.5 text-sm font-semibold text-ink sm:text-base"
            >
              <Languages size={18} strokeWidth={2.2} className="text-brand" aria-hidden="true" />
              <span>{targetName}</span>
            </NavLink>
          </div>
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:px-10 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation */}
      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-sm lg:hidden"
      >
        <div className="mx-auto grid max-w-xl grid-cols-4">
          {NAV_ITEMS.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                [
                  'pressable flex min-h-16 flex-col items-center justify-center gap-1 py-2 text-sm font-semibold',
                  isActive
                    ? 'bg-brand text-surface'
                    : 'text-ink hover-surface',
                ].join(' ')
              }
            >
              <Icon size={24} strokeWidth={2.2} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
