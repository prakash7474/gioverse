import { AlertTriangle, CheckCircle2, Lock, Send, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Modal } from '@/components/common/Modal'
import { Skeleton } from '@/components/common/Spinner'
import { ErrorState } from '@/components/common/States'
import { useAsync } from '@/hooks/useAsync'
import { approveDbVersion, fetchDbAnalysis, listDbVersions, submitDbVersion } from '@/services/api'
import { ApiError } from '@/services/client'
import type { DbDesignVersion } from '@/types/dbdesign'
import { IssueBadge, PageNote, StatusBadge, Toolbar } from './shared'
import { formatRelative } from '@/utils/format'

export function ApprovalSection({ projectId, onChanged }: { projectId: string; onChanged: () => void }) {
  const analysis = useAsync(() => fetchDbAnalysis(projectId), [projectId])
  const versions = useAsync(() => listDbVersions(projectId), [projectId])
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<DbDesignVersion | null>(null)

  const validation = analysis.data?.validation
  const blocking = validation?.errors ?? 0

  async function submit(version: DbDesignVersion) {
    setBusy(version.id)
    setFailure(null)
    setMessage(null)
    try {
      await submitDbVersion(projectId, version.id)
      setMessage(`v${version.version} submitted for review. Approval requires a passing validation.`)
      versions.refetch()
      onChanged()
    } catch (e) {
      setFailure(e instanceof ApiError ? e.message : 'Could not submit the version.')
    } finally {
      setBusy(null)
    }
  }

  async function approve() {
    if (!confirming) return
    setBusy(confirming.id)
    setFailure(null)
    setMessage(null)
    try {
      await approveDbVersion(projectId, confirming.id)
      setMessage(`v${confirming.version} approved and frozen. Further edits require a new version.`)
      setConfirming(null)
      versions.refetch()
      analysis.refetch()
      onChanged()
    } catch (e) {
      setFailure(e instanceof ApiError ? e.message : 'Approval failed.')
    } finally {
      setBusy(null)
    }
  }

  if (analysis.loading || versions.loading) return <Skeleton className="h-64" />
  if (analysis.error) return <div className="card"><ErrorState description={analysis.error} onRetry={analysis.refetch} /></div>

  const list = versions.data ?? []
  const draft = list.filter((v) => v.status !== 'approved')

  return (
    <div className="space-y-4">
      <Toolbar>
        <PageNote>
          A database design can only be approved when validation has no blocking errors. Approval freezes an
          immutable snapshot; any later change must be saved as a new version.
        </PageNote>
        <Badge tone={blocking > 0 ? 'danger' : 'success'}>
          {blocking > 0 ? `${blocking} blocking error(s)` : 'Validation passing'}
        </Badge>
      </Toolbar>

      {message && <p className="rounded-md bg-[var(--success-soft)] px-3 py-2 text-[12.5px] text-[var(--success)]">{message}</p>}
      {failure && <p className="rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{failure}</p>}

      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <section className="card p-4">
          <h2 className="text-[13.5px] font-semibold text-text">Validation gate</h2>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <div className="rounded-md border border-border px-2.5 py-2">
              <p className="mono-num text-[16px] font-semibold text-[var(--danger)]">{validation?.errors ?? 0}</p>
              <p className="text-[11px] text-text-subtle">errors</p>
            </div>
            <div className="rounded-md border border-border px-2.5 py-2">
              <p className="mono-num text-[16px] font-semibold text-[var(--warning)]">{validation?.warnings ?? 0}</p>
              <p className="text-[11px] text-text-subtle">warnings</p>
            </div>
            <div className="rounded-md border border-border px-2.5 py-2">
              <p className="mono-num text-[16px] font-semibold text-text-secondary">{validation?.recommendations ?? 0}</p>
              <p className="text-[11px] text-text-subtle">recommendations</p>
            </div>
          </div>

          <div className="mt-3 max-h-72 space-y-1.5 overflow-y-auto">
            {(validation?.issues ?? []).map((issue, index) => (
              <div key={`${issue.code}-${index}`} className="rounded-md border border-border px-2.5 py-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <IssueBadge severity={issue.severity} />
                  <span className="font-mono text-[10px] text-text-subtle">{issue.code}</span>
                  {issue.table && <Badge tone="neutral">{issue.table}</Badge>}
                </div>
                <p className="mt-0.5 text-[11.5px] text-text">{issue.message}</p>
                {issue.suggestion && <p className="text-[11px] text-text-subtle">→ {issue.suggestion}</p>}
              </div>
            ))}
            {(validation?.issues.length ?? 0) === 0 && (
              <p className="flex items-center gap-1.5 text-[12.5px] text-[var(--success)]">
                <CheckCircle2 size={14} /> No issues found.
              </p>
            )}
          </div>
        </section>

        <section className="card p-4">
          <h2 className="text-[13.5px] font-semibold text-text">Design versions</h2>
          {list.length === 0 && (
            <p className="mt-2 text-[12.5px] text-text-subtle">
              Save a version in Version History before submitting for approval.
            </p>
          )}
          <div className="mt-2 space-y-2">
            {list.map((version) => (
              <div key={version.id} className="rounded-md border border-border px-3 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mono-num text-[12.5px] font-semibold text-text">v{version.version}</span>
                    <StatusBadge status={version.status} />
                    {version.status === 'approved' && <Badge tone="success" icon={<Lock size={10} />}>immutable</Badge>}
                  </div>
                  <div className="flex gap-1.5">
                    {version.status === 'draft' && (
                      <Button size="sm" variant="secondary" icon={<Send size={12} />} loading={busy === version.id} onClick={() => void submit(version)}>Submit</Button>
                    )}
                    {version.status !== 'approved' && (
                      <Button
                        size="sm"
                        variant="primary"
                        icon={<ShieldCheck size={12} />}
                        disabled={blocking > 0}
                        title={blocking > 0 ? 'Fix blocking validation errors first' : undefined}
                        onClick={() => setConfirming(version)}
                      >
                        Approve
                      </Button>
                    )}
                  </div>
                </div>
                <p className="mt-1 text-[11px] text-text-subtle">
                  {version.title || 'Untitled version'} · {formatRelative(version.createdAt)}
                </p>
              </div>
            ))}
          </div>

          {blocking > 0 && draft.length > 0 && (
            <p className="mt-3 flex items-start gap-1.5 rounded-md bg-[var(--warning-soft)] px-3 py-2 text-[11.5px] text-[var(--warning)]">
              <AlertTriangle size={13} className="mt-0.5 shrink-0" />
              Approval stays disabled until the working model validates. Fix the errors, save a new version, then approve that.
            </p>
          )}
        </section>
      </div>

      <Modal
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title={`Approve database design v${confirming?.version ?? ''}`}
        description="This freezes the snapshot. Later changes create a new version."
        footer={<><Button variant="ghost" onClick={() => setConfirming(null)}>Cancel</Button><Button variant="primary" loading={busy === confirming?.id} onClick={() => void approve()}>Approve & freeze</Button></>}
      >
        <ul className="space-y-1.5 text-[12.5px] text-text-secondary">
          <li>• The snapshot becomes read-only; restoring it creates a new draft.</li>
          <li>• The SQL generator and documentation will reflect this version.</li>
          <li>• Validation errors: {blocking}. {blocking === 0 ? 'Ready to approve.' : 'Resolve them first.'}</li>
        </ul>
      </Modal>
    </div>
  )
}
