import { Check, RefreshCw, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Skeleton } from '@/components/common/Spinner'
import { EmptyState, ErrorState } from '@/components/common/States'
import { useAsync } from '@/hooks/useAsync'
import { fetchDbAnalysis, reviewNormalization } from '@/services/api'
import type { NormalizationFinding } from '@/types/dbdesign'
import { FindingBadge, PageNote, Toolbar } from './shared'

const LEVEL_TONE = { '1NF': 'accent', '2NF': 'accent', '3NF': 'accent', BCNF: 'info', 'over-normalization': 'warning', denormalization: 'warning' } as const

interface Decision { accepted: boolean }

export function NormalizationSection({ projectId }: { projectId: string }) {
  const { data, loading, error, refetch } = useAsync(() => fetchDbAnalysis(projectId), [projectId])
  const [decisions, setDecisions] = useState<Record<string, Decision>>({})
  const [busy, setBusy] = useState<string | null>(null)

  const grouped = useMemo(() => {
    const map = new Map<string, NormalizationFinding[]>()
    for (const finding of data?.normalization ?? []) {
      const list = map.get(finding.table) ?? []
      list.push(finding)
      map.set(finding.table, list)
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [data])

  async function decide(finding: NormalizationFinding, accepted: boolean) {
    const key = `${finding.table}:${finding.level}`
    setBusy(key)
    try {
      await reviewNormalization(projectId, finding.table, finding.level, accepted)
      setDecisions((prev) => ({ ...prev, [key]: { accepted } }))
    } finally {
      setBusy(null)
    }
  }

  if (loading) return <Skeleton className="h-64" />
  if (error) return <div className="card"><ErrorState description={error} onRetry={refetch} /></div>

  const violations = (data?.normalization ?? []).filter((f) => f.status === 'violation').length
  const reviews = (data?.normalization ?? []).filter((f) => f.status === 'review').length

  return (
    <div className="space-y-4">
      <Toolbar>
        <PageNote>
          Normalization is advisory analysis only — ReqForge never rewrites your model. Review each finding, then
          accept or reject the recommendation; the decision is recorded against the design version.
        </PageNote>
        <div className="flex items-center gap-2">
          <Badge tone={violations > 0 ? 'danger' : 'success'}>{violations} violation(s)</Badge>
          <Badge tone={reviews > 0 ? 'warning' : 'neutral'}>{reviews} for review</Badge>
          <Button size="sm" variant="ghost" icon={<RefreshCw size={12} />} onClick={refetch}>Re-analyse</Button>
        </div>
      </Toolbar>

      {grouped.length === 0 ? (
        <div className="card"><EmptyState title="No tables to analyse" description="Generate physical tables first; normalization analysis runs per table." /></div>
      ) : (
        <div className="space-y-3">
          {grouped.map(([table, findings]) => {
            const pks = findings.filter((f) => f.status !== 'pass')
            return (
              <article key={table} className="card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-mono text-[13px] font-semibold text-text">{table}</h3>
                  <div className="flex flex-wrap gap-1">
                    {findings.map((f) => (
                      <Badge key={f.level} tone={f.status === 'violation' ? 'danger' : f.status === 'review' ? 'warning' : 'success'}>
                        {f.level}
                      </Badge>
                    ))}
                  </div>
                </div>

                {pks.length === 0 ? (
                  <p className="mt-2 text-[12px] text-[var(--success)]">Passes all analysed normal forms (1NF, 2NF, 3NF, BCNF).</p>
                ) : (
                  <div className="mt-2.5 space-y-2">
                    {pks.map((finding) => {
                      const key = `${finding.table}:${finding.level}`
                      const persisted = (finding as NormalizationFinding & { accepted?: boolean }).accepted
                      const decision = decisions[key] ?? (typeof persisted === 'boolean' ? { accepted: persisted } : undefined)
                      return (
                        <div key={finding.level} className="rounded-md border border-border px-3 py-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone={LEVEL_TONE[finding.level]}>{finding.level}</Badge>
                            <FindingBadge finding={finding} />
                            <span className="text-[12px] font-medium text-text">{finding.explanation}</span>
                          </div>
                          {finding.issue && <p className="mt-1.5 text-[12px] text-text-secondary"><span className="font-medium text-text">Issue:</span> {finding.issue}</p>}
                          {finding.suggestion && <p className="mt-1 text-[12px] text-text-secondary"><span className="font-medium text-text">Suggested correction:</span> {finding.suggestion}</p>}
                          {finding.impact && <p className="mt-1 text-[11.5px] text-text-subtle"><span className="font-medium">Impact:</span> {finding.impact}</p>}
                          <div className="mt-2 flex items-center gap-2">
                            {decision ? (
                              <Badge tone={decision.accepted ? 'success' : 'neutral'}>
                                {decision.accepted ? 'Recommendation accepted — apply it in the designers' : 'Recommendation rejected'}
                              </Badge>
                            ) : (
                              <>
                                <Button size="sm" variant="secondary" icon={<Check size={12} />} loading={busy === key} onClick={() => void decide(finding, true)}>Accept</Button>
                                <Button size="sm" variant="ghost" icon={<X size={12} />} loading={busy === key} onClick={() => void decide(finding, false)}>Reject</Button>
                                <span className="text-[11px] text-text-subtle">The model is never changed automatically.</span>
                              </>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
