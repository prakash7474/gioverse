import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

export type BadgeTone =
  | 'neutral'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'violet'
  | 'info'

const tones: Record<BadgeTone, string> = {
  neutral: 'bg-surface-3 text-text-secondary border-border',
  accent: 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent-border)]',
  success: 'bg-[var(--success-soft)] text-[var(--success)] border-transparent',
  warning: 'bg-[var(--warning-soft)] text-[var(--warning)] border-transparent',
  danger: 'bg-[var(--danger-soft)] text-[var(--danger)] border-transparent',
  violet: 'bg-[color-mix(in_srgb,var(--violet)_14%,transparent)] text-[var(--violet)] border-transparent',
  info: 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-transparent',
}

interface BadgeProps {
  tone?: BadgeTone
  icon?: ReactNode
  className?: string
  children: ReactNode
}

export function Badge({ tone = 'neutral', icon, className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-5',
        tones[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  )
}
