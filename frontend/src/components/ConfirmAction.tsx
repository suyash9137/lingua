import { useEffect, useState, type ReactNode } from 'react'
import { Button } from './Button'

interface ConfirmActionProps {
  label: string
  confirmLabel: string
  disabled?: boolean
  fullWidth?: boolean
  icon?: ReactNode
  onConfirm: () => void
}

export function ConfirmAction({
  label,
  confirmLabel,
  disabled = false,
  fullWidth = false,
  icon,
  onConfirm,
}: ConfirmActionProps) {
  const [armed, setArmed] = useState(false)

  useEffect(() => {
    if (!armed) return
    const timer = window.setTimeout(() => setArmed(false), 5000)
    return () => window.clearTimeout(timer)
  }, [armed])

  if (armed) {
    return (
      <div className={`flex flex-wrap gap-2 ${fullWidth ? 'w-full' : ''}`}>
        <Button
          variant="danger"
          size="md"
          className="flex-1"
          onClick={() => {
            setArmed(false)
            onConfirm()
          }}
        >
          {confirmLabel}
        </Button>
        <Button variant="secondary" size="md" onClick={() => setArmed(false)}>
          Cancel
        </Button>
      </div>
    )
  }

  return (
    <Button
      variant="secondary"
      size="md"
      fullWidth={fullWidth}
      disabled={disabled}
      onClick={() => setArmed(true)}
    >
      {icon}
      {label}
    </Button>
  )
}
