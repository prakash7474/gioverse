import { CheckCircle2, Circle, RefreshCw, Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Progress } from '@/components/common/Progress'
import { Skeleton } from '@/components/common/Spinner'
import { ErrorState } from '@/components/common/States'
import { useAsync } from '@/hooks/useAsync'
import { acceptDbSuggestion, dismissDbSuggestion, fetchDbOverview, fetchDbSuggestions, runDbSuggestions } from '@/services/api'
import type { DbOverview, DesignSuggestion } from '@/types/dbdesign'
import { formatRelative } from '@/utils/format'

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-md border border-border bg-surface-2/60 px-3 py-2.5">
      <p className="mono-num text-[17px] font-semibold leading-none text-text">{value}</p>
      <p className="mt-1.5 text-[11.5px] text-text-subtle">{label}</p>
      {hint && <p className="mt-0.5 text-[11px] text-text-subtle/80">{hint}</p>}
    </div>
  )
}

const KIND_TONE = {
  entity: 'accent',
  attribute: 'info',
  relationship: 'violet',
  index: 'neutral',
  normalization: 'warning',
  constraint: 'danger',
  question: 'warning',
} as const

function SuggestionsPanel({ projectId }: { projectId: string }) {
  const { data, loading, error, refetch } = useAsync(() => fetchDbSuggestions(projectId), [projectId])
  const [busy, setBusy] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const proposed = (data ?? []).filter((s) => s.status === 'proposed')

  async function act(kind: 'accept' | 'dismiss', suggestion: DesignSuggestion) {
    setBusy(suggestion.id)
    setNote(null)
    try {
      if (kind === 'accept') {
        const result = await acceptDbSuggestion(projectId, suggestion.id)
        setNote(result.appliedDetail)
      } else {
        await dismissDbSuggestion(projectId, suggestion.id)
      }
      refetch()
    } catch {
      setNote('Could not update that suggestion.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-[13.5px] font-semibold text-text">
            <Sparkles size={14} /> AI architect suggestions
          </h2>
          <p className="mt-0.5 max-w-xl text-[11.5px] text-text-secondary">
            Generated from your requirements and current model. Suggestions are proposals — nothing is applied
            or approved automatically.
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          icon={<RefreshCw size={13} />}
          loading={busy === 'run'}
          onClick={async () => {
            setBusy('run')
            try {
              await runDbSuggestions(projectId)
              refetch()
            } finally {
              setBusy(null)
            }
          }}
        >
          Analyse model
        </Button>
      </div>

      {loading && <Skeleton className="mt-3 h-16" />}
      {error && <p className="mt-3 text-[12.5px] text-[var(--danger)]">{error}</p>}
      {note && <p className="mt-3 rounded-md bg-[var(--accent-soft)] px-3 py-2 text-[12px] text-[var(--accent-text)]">{note}</p>}

      {!loading && proposed.length === 0 && (
        <p className="mt-3 rounded-md border border-dashed border-border px-3 py-3 text-[12.5px] text-text-subtle">
          No open suggestions. Run the analysis after changing entities, relationships or tables.
        </p>
      )}

      <div className="mt-3 space-y-2">
        {proposed.slice(0, 8).map((s) => (
          <div key={s.id} className="rounded-md border border-border px-3 py-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={KIND_TONE[s.kind]}>{s.kind}</Badge>
                  <span className="text-[12.5px] font-medium text-text">{s.title}</span>
                </div>
                <p className="mt-1 text-[12px] leading-relaxed text-text-secondary">{s.rationale}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button size="sm" variant="secondary" loading={busy === s.id} onClick={() => void act('accept', s)}>
                  Accept
                </Button>
                <Button size="icon" variant="ghost" aria-label="Dismiss suggestion" onClick={() => void act('dismiss', s)}>
                  <X size={13} />
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export function OverviewSection({ projectId, onChanged }: { projectId: string; onChanged: () => void }) {
  const { data, loading, error, refetch } = useAsync(() => fetchDbOverview(projectId), [projectId])

  if (loading) return <div className="space-y-3"><Skeleton className="h-24" /><Skeleton className="h-48" /></div>
  if (error) return <div className="card"><ErrorState description={error} onRetry={refetch} /></div>
  if (!data) return null
  const overview: DbOverview = data

  return (
    <div className="space-y-4">
      <section className="card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[14px] font-semibold text-text">Database architecture progress</h2>
            <p className="mt-0.5 text-[12.5px] text-text-secondary">
              {overview.project.name} · {overview.stats.entities} entities · {overview.stats.tables} tables ·{' '}
              {overview.stats.relationships} relationships
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={overview.validationStatus === 'ok' ? 'success' : 'danger'}>
              {overview.validationStatus === 'ok' ? 'Validation passing' : `${overview.stats.validationErrors} blocking error(s)`}
            </Badge>
            <span className="mono-num text-[13px] font-semibold text-text">{overview.progress}%</span>
          </div>
        </div>
        <Progress value={overview.progress} className="mt-3" tone={overview.validationStatus === 'ok' ? 'accent' : 'warning'} />

        <div className="mt-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <Stat label="Entities" value={overview.stats.entities} hint={`${overview.stats.approvedEntities} confirmed/approved`} />
          <Stat label="Attributes" value={overview.stats.attributes} />
          <Stat label="Relationships" value={overview.stats.relationships} />
          <Stat label="Tables" value={overview.stats.tables} hint={`${overview.stats.columns} columns`} />
          <Stat label="Versions" value={overview.stats.versions} hint={`${overview.stats.approvedVersions} approved`} />
          <Stat label="Warnings" value={overview.stats.validationWarnings} />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <section className="card p-4">
          <h2 className="text-[13.5px] font-semibold text-text">Workflow checklist</h2>
          <ol className="mt-3 space-y-2">
            {overview.steps.map((step) => (
              <li key={step.key} className="flex items-start gap-2">
                {step.done ? (
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[var(--success)]" />
                ) : (
                  <Circle size={15} className="mt-0.5 shrink-0 text-text-subtle" />
                )}
                <div>
                  <p className={step.done ? 'text-[12.5px] text-text-secondary line-through decoration-border' : 'text-[12.5px] font-medium text-text'}>
                    {step.label}
                  </p>
                  <p className="text-[11px] text-text-subtle">{step.hint}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <div className="space-y-4">
          <SuggestionsPanel projectId={projectId} />

          <section className="card p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[13.5px] font-semibold text-text">Recent versions</h2>
              <Link to={`/projects/${projectId}/database?section=versions`} className="text-[12px] font-medium text-[var(--accent-text)] hover:underline">
                Version history
              </Link>
            </div>
            <div className="mt-3 space-y-2">
              {overview.latestVersions.length === 0 && (
                <p className="text-[12.5px] text-text-subtle">No versions saved yet.</p>
              )}
              {overview.latestVersions.map((v) => (
                <div key={v.id} className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-medium text-text">v{v.version} {v.title && <span className="font-normal text-text-secondary">· {v.title}</span>}</p>
                    <p className="text-[11px] text-text-subtle">{formatRelative(v.createdAt)}</p>
                  </div>
                  <Badge tone={v.status === 'approved' ? 'success' : v.status === 'in_review' ? 'warning' : 'neutral'}>{v.status.replace('_', ' ')}</Badge>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
              {Object.entries(overview.phase1Links).map(([key, href]) => (
                <Link key={key} to={href} className="text-[11.5px] font-medium text-[var(--accent-text)] hover:underline">
                  Phase 1 {key}
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>

      <button className="hidden" onClick={onChanged} aria-hidden tabIndex={-1} />
    </div>
  )
}
