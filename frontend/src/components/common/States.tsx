import type { LucideIcon } from 'lucide-react'
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from './Button'

interface StateProps {
  icon?: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  compact?: boolean
}

function BaseState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  compact,
}: StateProps) {
  return (
    <div
      className={
        compact
          ? 'flex flex-col items-center justify-center gap-2 px-4 py-8 text-center'
          : 'flex min-h-[320px] flex-col items-center justify-center gap-3 px-6 py-14 text-center'
      }
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface-2 text-text-subtle">
        <Icon size={19} strokeWidth={1.7} />
      </span>
      <div className="max-w-md space-y-1">
        <h3 className="text-sm font-semibold text-text">{title}</h3>
        {description && (
          <p className="text-[13px] leading-relaxed text-text-secondary">{description}</p>
        )}
      </div>
      {action}
    </div>
  )
}

export function EmptyState(props: StateProps) {
  return <BaseState {...props} />
}

export function ErrorState({
  title = 'Something went wrong',
  description,
  onRetry,
  compact,
}: {
  title?: string
  description?: string
  onRetry?: () => void
  compact?: boolean
}) {
  return (
    <BaseState
      icon={AlertTriangle}
      title={title}
      description={description}
      compact={compact}
      action={
        onRetry ? (
          <Button variant="secondary" size="sm" icon={<RefreshCw size={13} />} onClick={onRetry}>
            Try again
          </Button>
        ) : undefined
      }
    />
  )
}
