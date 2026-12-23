import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import type { ReactNode } from 'react'

export type NoticeTone = 'info' | 'warning' | 'error' | 'success'

interface NoticeBannerProps {
  tone?: NoticeTone
  title?: string
  children: ReactNode
  action?: ReactNode
  className?: string
}

const TONE_MAP: Record<NoticeTone, { box: string; Icon: typeof Info }> = {
  info: { box: 'bg-brand-soft border-brand/25 text-ink', Icon: Info },
  warning: { box: 'bg-warn-soft border-warn/30 text-ink', Icon: AlertTriangle },
  error: { box: 'bg-danger-soft border-danger/35 text-danger', Icon: AlertCircle },
  success: { box: 'bg-ok-soft border-ok/30 text-ok', Icon: CheckCircle2 },
}

export function NoticeBanner({ tone = 'info', title, children, action, className = '' }: NoticeBannerProps) {
  const { box, Icon } = TONE_MAP[tone]
  const role = tone === 'error' ? 'alert' : 'status'

  return (
    <div
      role={role}
      className={`enter-fade-up flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-base leading-snug ${box} ${className}`}
    >
      <Icon className="mt-0.5 shrink-0" size={22} strokeWidth={2.2} aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
        {action && <div className="pt-1.5">{action}</div>}
      </div>
    </div>
  )
}
