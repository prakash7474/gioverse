import { AlertTriangle, CheckCircle2, Plus, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Skeleton } from '@/components/common/Spinner'
import { ErrorState } from '@/components/common/States'
import { useAsync } from '@/hooks/useAsync'
import { fetchDbAnalysis, listDbTables, updateDbTable } from '@/services/api'
import type { DbIndexDef, DbTable } from '@/types/dbdesign'
import { IssueBadge, PageNote, Toolbar } from './shared'

const CONSTRAINT_CODES = ['missing_primary_key', 'missing_constraints', 'invalid_fk_reference', 'incompatible_fk_type', 'invalid_nullability', 'invalid_enum', 'duplicate_attribute', 'missing_junction_table', 'circular_dependency', 'naming_inconsistency']

export function IndexesSection({ projectId, onChanged }: { projectId: string; onChanged: () => void }) {
  const analysis = useAsync(() => fetchDbAnalysis(projectId), [projectId])
  const tables = useAsync(() => listDbTables(projectId), [projectId])
  const [busy, setBusy] = useState<string | null>(null)
  const [applied, setApplied] = useState<Record<string, boolean>>({})

  async function applyIndex(table: DbTable, index: DbIndexDef) {
    const key = `${table.name}:${index.name}`
    setBusy(key)
    try {
      const merged = [...table.indexes.filter((i) => i.name !== index.name), index]
      await updateDbTable(projectId, table.id, { indexes: merged })
      setApplied((prev) => ({ ...prev, [key]: true }))
      tables.refetch()
      analysis.refetch()
      onChanged()
    } finally {
      setBusy(null)
    }
  }

  if (analysis.loading || tables.loading) return <Skeleton className="h-64" />
  if (analysis.error) return <div className="card"><ErrorState description={analysis.error} onRetry={analysis.refetch} /></div>

  const suggestions = analysis.data?.indexSuggestions ?? []
  const issues = (analysis.data?.validation.issues ?? []).filter((i) => CONSTRAINT_CODES.includes(i.code))
  const tableList = tables.data ?? []

  return (
    <div className="space-y-4">
      <Toolbar>
        <PageNote>
          Index suggestions come from foreign keys, lookup/filter columns and ordering fields. Each index lists the
          reason it is recommended — apply only the ones your query patterns actually need.
        </PageNote>
        <Button size="sm" variant="ghost" icon={<RefreshCw size={12} />} onClick={() => { analysis.refetch(); tables.refetch() }}>Re-analyse</Button>
      </Toolbar>

      <section className="card p-4">
        <h2 className="text-[13.5px] font-semibold text-text">Recommended indexes</h2>
        {suggestions.length === 0 ? (
          <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-[var(--success)]">
            <CheckCircle2 size={14} /> Every foreign key and lookup column already has an index.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {suggestions.map((entry) => {
              const table = tableList.find((t) => t.name === entry.table)
              return entry.indexes.map((index) => {
                const key = `${entry.table}:${index.name}`
                return (
                  <div key={key} className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-border px-3 py-2.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11.5px] text-text">{index.name}</span>
                        <Badge tone={index.unique ? 'info' : 'neutral'}>{index.unique ? 'UNIQUE' : 'INDEX'}</Badge>
                        {index.partial && <Badge tone="violet">partial</Badge>}
                        <span className="text-[11.5px] text-text-subtle">on {entry.table} ({index.columns.join(', ')})</span>
                      </div>
                      {index.reason && <p className="mt-1 text-[12px] leading-relaxed text-text-secondary">{index.reason}</p>}
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<Plus size={12} />}
                      disabled={!table || applied[key]}
                      loading={busy === key}
                      onClick={() => table && void applyIndex(table, index)}
                    >
                      {applied[key] ? 'Applied' : 'Apply index'}
                    </Button>
                  </div>
                )
              })
            })}
          </div>
        )}
      </section>

      <section className="card p-4">
        <h2 className="text-[13.5px] font-semibold text-text">Constraint checks</h2>
        {issues.length === 0 ? (
          <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-[var(--success)]">
            <CheckCircle2 size={14} /> No key, nullability or constraint problems detected.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {issues.map((issue, index) => (
              <div key={`${issue.code}-${index}`} className="rounded-md border border-border px-3 py-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <IssueBadge severity={issue.severity} />
                  <span className="font-mono text-[10.5px] text-text-subtle">{issue.code}</span>
                  {issue.table && <Badge tone="neutral">{issue.table}</Badge>}
                </div>
                <p className="mt-1 text-[12px] text-text">{issue.message}</p>
                {issue.suggestion && <p className="mt-0.5 text-[11.5px] text-text-secondary">→ {issue.suggestion}</p>}
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 flex items-center gap-1.5 border-t border-border pt-3 text-[11.5px] text-text-subtle">
          <AlertTriangle size={12} /> Constraints mirror Phase 1 business rules where they can be enforced in the database; application-only rules stay documented.
        </p>
      </section>
    </div>
  )
}
