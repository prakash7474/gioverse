import type { ReactNode } from 'react'

interface PageHeaderProps {
  title: string
  description?: string
  actions?: ReactNode
  breadcrumb?: string
}

export function PageHeader({ title, description, actions, breadcrumb }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-border bg-surface px-5 py-5 sm:flex-row sm:items-start sm:justify-between sm:px-8">
      <div className="min-w-0">
        {breadcrumb && (
          <p className="mb-1 text-[11.5px] font-medium uppercase tracking-wide text-text-subtle">
            {breadcrumb}
          </p>
        )}
        <h1 className="text-lg font-semibold tracking-tight text-text">{title}</h1>
        {description && (
          <p className="mt-1 max-w-3xl text-[13px] leading-relaxed text-text-secondary">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function PageBody({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={`px-5 py-6 sm:px-8 ${className}`}>{children}</div>
}
