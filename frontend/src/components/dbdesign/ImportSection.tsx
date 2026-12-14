import { AlertTriangle, ArrowUpRight, Download, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Skeleton } from '@/components/common/Spinner'
import { ErrorState } from '@/components/common/States'
import { useAsync } from '@/hooks/useAsync'
import { fetchRequirementImport, runRequirementImport } from '@/services/api'
import { ApiError } from '@/services/client'
import type { DbImportPayload } from '@/types/dbdesign'
import { PageNote, Toolbar } from './shared'

function GateStat({ label, value, tone }: { label: string; value: string | number; tone?: 'success' | 'warning' | 'danger' }) {
  return (
    <div className="rounded-md border border-border bg-surface-2/60 px-3 py-2">
      <p className="mono-num text-[15px] font-semibold text-text">{value}</p>
      <p className="text-[11px] text-text-subtle">{label}</p>
      {tone && <div className="mt-1"><Badge tone={tone}>{tone === 'success' ? 'ready' : 'needs attention'}</Badge></div>}
    </div>
  )
}

export function ImportSection({ projectId, onChanged }: { projectId: string; onChanged: () => void }) {
  const { data, loading, error, refetch } = useAsync(() => fetchRequirementImport(projectId), [projectId])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  if (loading) return <div className="space-y-3"><Skeleton className="h-28" /><Skeleton className="h-56" /></div>
  if (error) return <div className="card"><ErrorState description={error} onRetry={refetch} /></div>
  if (!data) return null
  const payload: DbImportPayload = data

  async function doImport() {
    setBusy(true)
    setMessage(null)
    setFailure(null)
    try {
      const result = await runRequirementImport(projectId)
      const created = result.importedCandidateEntities ?? []
      setMessage(
        created.length > 0
          ? `Imported. ${created.length} candidate entit${created.length === 1 ? 'y' : 'ies'} added as proposed: ${created.join(', ')}.`
          : 'Imported. All Phase 1 entities were already present — nothing was duplicated or discarded.',
      )
      refetch()
      onChanged()
    } catch (e) {
      setFailure(e instanceof ApiError ? e.message : 'Import failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <section className="card p-4">
        <Toolbar>
          <div>
            <h2 className="text-[14px] font-semibold text-text">Import approved Phase 1 requirements</h2>
            <PageNote>
              Phase 2 builds on the approved requirement inventory. Import copies nothing destructively: it reads
              requirements, rules, roles and the domain inventory, and only adds missing candidate entities as
              proposals.
            </PageNote>
          </div>
          <Button variant="primary" icon={<Download size={14} />} loading={busy} onClick={() => void doImport()}>
            Import into Phase 2
          </Button>
        </Toolbar>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge tone={payload.ready ? 'success' : 'danger'}>
            {payload.ready ? 'Phase 1 deliverables reviewed' : 'Phase 1 deliverables not ready'}
          </Badge>
          <Button size="sm" variant="ghost" icon={<RefreshCw size={12} />} onClick={refetch}>Refresh</Button>
        </div>

        {message && <p className="mt-3 rounded-md bg-[var(--success-soft)] px-3 py-2 text-[12.5px] text-[var(--success)]">{message}</p>}
        {failure && <p className="mt-3 rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{failure}</p>}

        <div className="mt-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <GateStat label="Confirmed/approved FRs" value={payload.gate.approvedFunctionalRequirements} tone={payload.gate.approvedFunctionalRequirements > 0 ? 'success' : 'danger'} />
          <GateStat label="Total FRs" value={payload.gate.totalFunctionalRequirements} />
          <GateStat label="Confirmed NFRs" value={payload.gate.approvedNonFunctionalRequirements} />
          <GateStat label="Approved SRS" value={payload.gate.approvedSrsVersion ? `v${payload.gate.approvedSrsVersion}` : '—'} tone={payload.gate.approvedSrsVersion ? 'success' : 'warning'} />
          <GateStat label="Confirmed rules" value={payload.gate.confirmedBusinessRules} />
          <GateStat label="Open questions" value={payload.gate.openDiscoveryQuestions} tone={payload.gate.openDiscoveryQuestions > 0 ? 'warning' : 'success'} />
        </div>
      </section>

      {payload.missingInformation.length > 0 && (
        <section className="card border-[var(--warning)]/40 p-4">
          <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-text">
            <AlertTriangle size={14} className="text-[var(--warning)]" /> Missing information to resolve in Phase 1
          </h3>
          <ul className="mt-2 space-y-1.5">
            {payload.missingInformation.map((item, i) => (
              <li key={i} className="text-[12.5px] leading-relaxed text-text-secondary">• {item}</li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-3 border-t border-border pt-3">
            {Object.entries(payload.phase1Links).map(([key, href]) => (
              <Link key={key} to={href} className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--accent-text)] hover:underline">
                Return to Phase 1 {key} <ArrowUpRight size={11} />
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-4">
          <h3 className="text-[13.5px] font-semibold text-text">Functional requirements ({payload.functionalRequirements.length})</h3>
          <div className="mt-2 max-h-72 overflow-y-auto">
            <table className="w-full text-[12px]">
              <thead className="sticky top-0 bg-surface text-text-subtle">
                <tr><th className="pb-1 text-left font-medium">ID</th><th className="pb-1 text-left font-medium">Requirement</th><th className="pb-1 text-left font-medium">Status</th></tr>
              </thead>
              <tbody>
                {payload.functionalRequirements.map((fr) => (
                  <tr key={fr.id} className="border-t border-border/60 align-top">
                    <td className="py-1.5 pr-2 font-mono text-[11px] text-text-subtle">{fr.code}</td>
                    <td className="py-1.5 pr-2 text-text">{fr.title}</td>
                    <td className="py-1.5"><Badge tone={['confirmed', 'approved'].includes(fr.status) ? 'success' : 'neutral'}>{fr.status}</Badge></td>
                  </tr>
                ))}
                {payload.functionalRequirements.length === 0 && (
                  <tr><td colSpan={3} className="py-4 text-center text-text-subtle">No functional requirements.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card p-4">
          <h3 className="text-[13.5px] font-semibold text-text">Candidate domain entities ({payload.candidateEntities.length})</h3>
          <p className="mt-0.5 text-[11.5px] text-text-subtle">Derived from the Phase 1 inventory and requirement wording. Review each before approving.</p>
          <div className="mt-2 max-h-72 space-y-1.5 overflow-y-auto">
            {payload.candidateEntities.map((c) => (
              <div key={`${c.name}-${c.source}`} className="flex items-center justify-between gap-2 rounded-md border border-border px-2.5 py-1.5">
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-medium text-text">{c.name}</p>
                  <p className="truncate text-[11px] text-text-subtle">{c.evidence}</p>
                </div>
                <Badge tone={c.source.startsWith('Phase 1') ? 'success' : 'violet'}>{c.source.startsWith('Phase 1') ? 'Phase 1' : c.source}</Badge>
              </div>
            ))}
            {payload.candidateEntities.length === 0 && <p className="py-3 text-center text-[12.5px] text-text-subtle">No candidates detected.</p>}
          </div>
        </section>

        <section className="card p-4">
          <h3 className="text-[13.5px] font-semibold text-text">Business rules ({payload.businessRules.length})</h3>
          <div className="mt-2 max-h-64 space-y-1.5 overflow-y-auto">
            {payload.businessRules.map((r) => (
              <div key={r.id} className="rounded-md border border-border px-2.5 py-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[11px] text-text-subtle">{r.code}</span>
                  <Badge tone="neutral">{r.category}</Badge>
                  <Badge tone={['confirmed', 'approved'].includes(r.status) ? 'success' : 'neutral'}>{r.status}</Badge>
                </div>
                <p className="mt-0.5 text-[12px] text-text">{r.title}</p>
              </div>
            ))}
            {payload.businessRules.length === 0 && <p className="py-3 text-center text-[12.5px] text-text-subtle">No business rules.</p>}
          </div>
        </section>

        <section className="card p-4">
          <h3 className="text-[13.5px] font-semibold text-text">Non-functional requirements ({payload.nonFunctionalRequirements.length})</h3>
          <div className="mt-2 max-h-64 space-y-1.5 overflow-y-auto">
            {payload.nonFunctionalRequirements.map((n) => (
              <div key={n.id} className="rounded-md border border-border px-2.5 py-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[11px] text-text-subtle">{n.code}</span>
                  <Badge tone="neutral">{n.category}</Badge>
                  <Badge tone={['confirmed', 'approved'].includes(n.status) ? 'success' : 'neutral'}>{n.status}</Badge>
                </div>
                <p className="mt-0.5 text-[12px] text-text">{n.title}</p>
                {n.target && <p className="text-[11px] text-text-subtle">Target: {n.target}</p>}
              </div>
            ))}
            {payload.nonFunctionalRequirements.length === 0 && <p className="py-3 text-center text-[12.5px] text-text-subtle">No non-functional requirements.</p>}
          </div>
        </section>
      </div>
    </div>
  )
}
