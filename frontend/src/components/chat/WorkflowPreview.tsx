import { AlertTriangle, Check, ClipboardList, Play, Wrench } from 'lucide-react'
import type { Workflow } from '@/types'
import { formatDuration } from '@/utils/format'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { cn } from '@/utils/cn'

interface WorkflowPreviewProps {
  workflow: Workflow
  onExecute?: (workflow: Workflow) => void
  executing?: boolean
  compact?: boolean
}

const stepIcon: Record<string, typeof Check> = {
  pending: ClipboardList,
  running: Wrench,
  done: Check,
  failed: AlertTriangle,
  skipped: ClipboardList,
}

const stepTone: Record<string, string> = {
  pending: 'text-text-subtle border-border bg-surface-2',
  running: 'text-[var(--accent-text)] border-[var(--accent-border)] bg-[var(--accent-soft)]',
  done: 'text-[var(--success)] border-transparent bg-[var(--success-soft)]',
  failed: 'text-[var(--danger)] border-transparent bg-[var(--danger-soft)]',
  skipped: 'text-text-subtle border-border bg-surface-3',
}

export function WorkflowPreview({
  workflow,
  onExecute,
  executing = false,
  compact = false,
}: WorkflowPreviewProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border bg-surface-2 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="grid h-6 w-6 place-items-center rounded-md bg-[var(--accent-soft)] text-[var(--accent-text)]">
              <Wrench size={12} />
            </span>
            <h4 className="text-[13px] font-semibold text-text">{workflow.title}</h4>
          </div>
          <p className="mt-1 text-[12px] leading-relaxed text-text-secondary">
            {workflow.summary}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge tone="neutral">{workflow.steps.length} steps</Badge>
          <Badge tone="neutral">~{formatDuration(workflow.estimatedSeconds)}</Badge>
        </div>
      </div>

      <div className="grid gap-4 px-4 py-3.5 sm:grid-cols-[1fr_auto]">
        <div className="min-w-0">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-text-subtle">
            Proposed workflow
          </p>
          <ol className="space-y-0">
            {workflow.steps.map((step, index) => {
              const Icon = stepIcon[step.status] ?? ClipboardList
              const last = index === workflow.steps.length - 1
              return (
                <li key={step.id} className="relative flex gap-3">
                  {!last && (
                    <span
                      className={cn(
                        'absolute left-[11px] top-6 h-[calc(100%-8px)] w-px',
                        step.status === 'done' ? 'bg-[var(--success)]' : 'bg-border',
                      )}
                      aria-hidden
                    />
                  )}
                  <span
                    className={cn(
                      'relative z-10 grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full border',
                      stepTone[step.status],
                    )}
                  >
                    <Icon size={11} strokeWidth={2.4} />
                  </span>
                  <div className="min-w-0 pb-3">
                    <p className="text-[12.5px] font-medium leading-snug text-text">
                      {index + 1}. {step.title}
                    </p>
                    <p className="mt-0.5 text-[11.5px] leading-snug text-text-subtle">
                      {step.detail}
                    </p>
                  </div>
                </li>
              )
            })}
          </ol>
        </div>

        {!compact && (
          <div className="space-y-3 border-border sm:border-l sm:pl-4">
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-text-subtle">
                Datasets
              </p>
              {workflow.requiredDatasets.length > 0 ? (
                <ul className="space-y-1.5">
                  {workflow.requiredDatasets.map((name) => (
                    <li
                      key={name}
                      className="flex items-center gap-1.5 text-[12px] text-text-secondary"
                    >
                      <Check size={11} className="shrink-0 text-[var(--success)]" />
                      <span className="truncate">{name}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[12px] text-text-subtle">Select inputs to continue</p>
              )}
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-text-subtle">
                Operation
              </p>
              <Badge tone="accent">{workflow.intent}</Badge>
            </div>

            {workflow.warnings.length > 0 && (
              <ul className="space-y-1.5 rounded-lg border border-[color-mix(in_srgb,var(--warning)_35%,transparent)] bg-[var(--warning-soft)] p-2.5">
                {workflow.warnings.map((warning) => (
                  <li
                    key={warning}
                    className="flex gap-1.5 text-[11.5px] leading-snug text-[var(--warning)]"
                  >
                    <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                    {warning}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {onExecute && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-2 px-4 py-3">
          <p className="max-w-md text-[11.5px] leading-snug text-text-subtle">
            Nothing runs until you execute. The workflow is sent to the backend
            analysis service and tracked as a job.
          </p>
          <Button
            variant="primary"
            size="sm"
            icon={<Play size={13} />}
            loading={executing}
            onClick={() => onExecute(workflow)}
          >
            Execute workflow
          </Button>
        </div>
      )}
    </div>
  )
}
