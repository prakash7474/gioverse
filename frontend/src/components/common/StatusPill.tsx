import { cn } from '@/utils/cn'

type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger'

const dotTones: Record<Tone, string> = {
  neutral: 'bg-text-subtle',
  accent: 'bg-[var(--accent)]',
  success: 'bg-[var(--success)]',
  warning: 'bg-[var(--warning)]',
  danger: 'bg-[var(--danger)]',
}

const pulseTones: Record<string, string> = {
  running: 'bg-[var(--accent)] animate-pulse',
}

export function StatusDot({
  tone = 'neutral',
  pulse,
  className,
}: {
  tone?: Tone
  pulse?: boolean
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-block h-1.5 w-1.5 shrink-0 rounded-full',
        pulse ? (pulseTones[tone] ?? dotTones[tone]) : dotTones[tone],
        className,
      )}
    />
  )
}

export function StatusPill({
  status,
  className,
}: {
  status:
    | 'queued'
    | 'running'
    | 'completed'
    | 'failed'
    | 'ready'
    | 'generating'
    | 'processing'
    | 'uploading'
    | 'active'
    | 'archived'
  className?: string
}) {
  const map: Record<string, { label: string; tone: Tone; pulse?: boolean }> = {
    queued: { label: 'Queued', tone: 'neutral' },
    running: { label: 'Running', tone: 'accent', pulse: true },
    completed: { label: 'Completed', tone: 'success' },
    ready: { label: 'Ready', tone: 'success' },
    generating: { label: 'Generating', tone: 'accent', pulse: true },
    failed: { label: 'Failed', tone: 'danger' },
    processing: { label: 'Processing', tone: 'accent', pulse: true },
    uploading: { label: 'Uploading', tone: 'accent', pulse: true },
    active: { label: 'Active', tone: 'success' },
    archived: { label: 'Archived', tone: 'neutral' },
  }
  const config = map[status] ?? { label: status, tone: 'neutral' as Tone }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-text-secondary',
        className,
      )}
    >
      <StatusDot tone={config.tone} pulse={config.pulse} />
      {config.label}
    </span>
  )
}
