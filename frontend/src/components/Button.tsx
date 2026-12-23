import type { ButtonHTMLAttributes, ReactNode } from 'react'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'sun'
export type ButtonSize = 'md' | 'lg'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  fullWidth?: boolean
  children: ReactNode
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-surface border-brand hover-brand',
  secondary: 'bg-surface text-brand border-brand hover-brand-soft',
  ghost: 'bg-transparent text-ink border-transparent hover-surface',
  danger: 'bg-danger-soft text-danger border-danger/50 hover-surface',
  sun: 'bg-sun text-ink border-sun hover-brand',
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  md: 'min-h-12 px-4 py-2.5 text-base gap-2',
  lg: 'min-h-14 px-5 py-3 text-lg gap-2.5',
}

export function Button({
  variant = 'secondary',
  size = 'lg',
  fullWidth = false,
  type = 'button',
  className = '',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={[
        'pressable inline-flex items-center justify-center rounded-xl border-2 font-semibold leading-none disabled:cursor-not-allowed disabled:opacity-45',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </button>
  )
}
