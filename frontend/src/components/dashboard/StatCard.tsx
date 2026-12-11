import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

interface StatCardProps {
  label: string
  value: string
  icon: LucideIcon
  hint?: ReactNode
  trend?: 'up' | 'down' | 'neutral'
  className?: string
}

export function StatCard({ label, value, icon: Icon, hint, className }: StatCardProps) {
  return (
    <div className={cn('card flex items-start gap-3.5 p-4', className)}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border bg-surface-2 text-[var(--accent)]">
        <Icon size={16} strokeWidth={1.9} />
      </span>
      <div className="min-w-0">
        <p className="text-[12px] font-medium text-text-secondary">{label}</p>
        <p className="mt-0.5 text-[21px] font-semibold tracking-tight text-text">
          {value}
        </p>
        {hint && <p className="mt-0.5 text-[11.5px] text-text-subtle">{hint}</p>}
      </div>
    </div>
  )
}
