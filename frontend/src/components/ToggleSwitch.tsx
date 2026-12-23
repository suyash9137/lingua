interface ToggleSwitchProps {
  id: string
  label: string
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
}

export function ToggleSwitch({ id, label, description, checked, onChange }: ToggleSwitchProps) {
  return (
    <label
      htmlFor={id}
      className="flex min-h-14 cursor-pointer items-center justify-between gap-4 py-1"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold text-ink">{label}</span>
        {description && <span className="block text-base text-ink-muted">{description}</span>}
      </span>
      <span className="relative inline-flex shrink-0 items-center">
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          className={[
            'pressable block h-9 w-16 rounded-full border-2',
            checked ? 'border-brand bg-brand' : 'border-ink/40 bg-surface-subtle',
            'peer-focus-visible:outline peer-focus-visible:outline-4 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-sun',
          ].join(' ')}
        />
        <span
          aria-hidden="true"
          className={[
            'pointer-events-none absolute left-1 h-7 w-7 rounded-full bg-surface border border-ink/15 transition-transform duration-150',
            checked ? 'translate-x-7' : 'translate-x-0',
          ].join(' ')}
        />
      </span>
    </label>
  )
}
