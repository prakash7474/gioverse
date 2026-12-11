import { cn } from '@/utils/cn'

interface ProgressProps {
  value: number
  className?: string
  tone?: 'accent' | 'success' | 'danger' | 'warning'
  indeterminate?: boolean
}

const tones = {
  accent: 'bg-[var(--accent)]',
  success: 'bg-[var(--success)]',
  danger: 'bg-[var(--danger)]',
  warning: 'bg-[var(--warning)]',
}

export function Progress({
  value,
  className,
  tone = 'accent',
  indeterminate = false,
}: ProgressProps) {
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div
      role="progressbar"
      aria-valuenow={indeterminate ? undefined : Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-surface-3', className)}
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-500 ease-out',
          tones[tone],
          indeterminate && 'w-1/3 animate-pulse',
        )}
        style={indeterminate ? undefined : { width: `${clamped}%` }}
      />
    </div>
  )
}
