import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/utils/cn'

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('card', className)} {...rest} />
}

interface PanelProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  padded?: boolean
}

export function Panel({
  title,
  description,
  actions,
  padded = true,
  className,
  children,
  ...rest
}: PanelProps) {
  return (
    <section className={cn('card flex flex-col overflow-hidden', className)} {...rest}>
      {(title || actions) && (
        <header className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div className="min-w-0">
            {title && (
              <h3 className="text-[13.5px] font-semibold text-text">{title}</h3>
            )}
            {description && (
              <p className="mt-0.5 text-[12.5px] text-text-secondary">{description}</p>
            )}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn(padded && 'px-5 py-4', 'min-h-0 flex-1')}>{children}</div>
    </section>
  )
}
