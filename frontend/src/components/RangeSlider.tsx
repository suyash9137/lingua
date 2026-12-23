import { Minus, Plus } from 'lucide-react'

interface RangeSliderProps {
  id: string
  label: string
  value: number
  min: number
  max: number
  step: number
  displayValue: string
  minLabel?: string
  maxLabel?: string
  onChange: (value: number) => void
}

export function RangeSlider({
  id,
  label,
  value,
  min,
  max,
  step,
  displayValue,
  minLabel,
  maxLabel,
  onChange,
}: RangeSliderProps) {
  const clamp = (next: number) => {
    const rounded = Math.round(next * 100) / 100
    return Math.min(max, Math.max(min, rounded))
  }

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-lg font-semibold text-ink">
          {label}
        </label>
        <span className="tabular-nums rounded-full bg-brand-soft px-3 py-0.5 text-base font-bold text-brand">
          {displayValue}
        </span>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => onChange(clamp(value - step))}
          disabled={value <= min}
          aria-label={`Decrease ${label.toLowerCase()}`}
          className="pressable hover-surface grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 border-line bg-surface text-ink disabled:opacity-40"
        >
          <Minus size={20} strokeWidth={2.4} aria-hidden="true" />
        </button>

        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(clamp(Number(e.target.value)))}
          className="h-11 min-w-0 flex-1 cursor-pointer accent-[rgb(var(--brand))]"
        />

        <button
          type="button"
          onClick={() => onChange(clamp(value + step))}
          disabled={value >= max}
          aria-label={`Increase ${label.toLowerCase()}`}
          className="pressable hover-surface grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 border-line bg-surface text-ink disabled:opacity-40"
        >
          <Plus size={20} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>

      {(minLabel || maxLabel) && (
        <div className="flex justify-between px-1 text-sm text-ink-muted">
          <span>{minLabel}</span>
          <span>{maxLabel}</span>
        </div>
      )}
    </div>
  )
}
