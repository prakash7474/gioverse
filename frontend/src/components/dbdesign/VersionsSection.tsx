import { GitCompare, History, RotateCcw, Save } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Field, Input, Select, Textarea } from '@/components/common/Form'
import { Modal } from '@/components/common/Modal'
import { Skeleton } from '@/components/common/Spinner'
import { EmptyState, ErrorState } from '@/components/common/States'
import { useAsync } from '@/hooks/useAsync'
import { compareDbVersions, listDbVersions, restoreDbVersion, saveDbVersion } from '@/services/api'
import { ApiError } from '@/services/client'
import type { DbDesignVersion } from '@/types/dbdesign'
import { PageNote, StatusBadge, Toolbar } from './shared'
import { formatRelative } from '@/utils/format'

type Diff = Awaited<ReturnType<typeof compareDbVersions>>

export function VersionsSection({ projectId, onChanged }: { projectId: string; onChanged: () => void }) {
  const { data, loading, error, refetch } = useAsync(() => listDbVersions(projectId), [projectId])
  const [saving, setSaving] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [compareOpen, setCompareOpen] = useState(false)
  const [fromId, setFromId] = useState('')
  const [toId, setToId] = useState('')
  const [diff, setDiff] = useState<Diff | null>(null)
  const [diffError, setDiffError] = useState<string | null>(null)
  const [restoring, setRestoring] = useState<DbDesignVersion | null>(null)

  const versions = data ?? []

  async function save() {
    setBusy(true)
    setFailure(null)
    setMessage(null)
    try {
      const created = await saveDbVersion(projectId, title, description)
      setMessage(`Saved v${created.version} as a draft snapshot.`)
      setSaving(false)
      setTitle('')
      setDescription('')
      refetch()
      onChanged()
    } catch (e) {
      setFailure(e instanceof ApiError ? e.message : 'Could not save the version.')
    } finally {
      setBusy(false)
    }
  }

  async function loadDiff() {
    setDiffError(null)
    setDiff(null)
    if (!fromId || !toId || fromId === toId) {
      setDiffError('Pick two different versions.')
      return
    }
    setBusy(true)
    try {
      setDiff(await compareDbVersions(projectId, fromId, toId))
    } catch {
      setDiffError('Could not compare those versions.')
    } finally {
      setBusy(false)
    }
  }

  async function doRestore() {
    if (!restoring) return
    setBusy(true)
    setFailure(null)
    try {
      const created = await restoreDbVersion(projectId, restoring.id)
      setMessage(`Restored v${restoring.version} into new draft v${created.version}. The approved snapshot is untouched.`)
      setRestoring(null)
      refetch()
      onChanged()
    } catch (e) {
      setFailure(e instanceof ApiError ? e.message : 'Restore failed.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <Skeleton className="h-64" />
  if (error) return <div className="card"><ErrorState description={error} onRetry={refetch} /></div>

  return (
    <div className="space-y-4">
      <Toolbar>
        <PageNote>
          Versions are immutable snapshots of the whole design (entities, relationships and tables). Editing the
          working model never changes an approved version — save a new version to capture changes.
        </PageNote>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" icon={<GitCompare size={13} />} onClick={() => setCompareOpen(true)} disabled={versions.length < 2}>Compare</Button>
          <Button size="sm" variant="primary" icon={<Save size={13} />} onClick={() => setSaving(true)}>Save version</Button>
        </div>
      </Toolbar>

      {message && <p className="rounded-md bg-[var(--success-soft)] px-3 py-2 text-[12.5px] text-[var(--success)]">{message}</p>}
      {failure && <p className="rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{failure}</p>}

      {versions.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={History}
            title="No versions saved"
            description="Save a snapshot once the design is ready for review; approval happens from the Approval section."
            action={<Button size="sm" variant="primary" icon={<Save size={13} />} onClick={() => setSaving(true)}>Save first version</Button>}
          />
        </div>
      ) : (
        <div className="space-y-2">
          {versions.map((version) => (
            <article key={version.id} className="card flex flex-wrap items-start justify-between gap-3 p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mono-num text-[13px] font-semibold text-text">v{version.version}</span>
                  <StatusBadge status={version.status} />
                  {version.sourceSrsVersion && <Badge tone="info">from SRS v{version.sourceSrsVersion}</Badge>}
                  {version.status === 'approved' && <Badge tone="success">frozen</Badge>}
                </div>
                {version.title && <p className="mt-1 text-[12.5px] font-medium text-text">{version.title}</p>}
                {version.changeDescription && <p className="mt-0.5 max-w-2xl text-[12px] leading-relaxed text-text-secondary">{version.changeDescription}</p>}
                <p className="mt-1 text-[11px] text-text-subtle">
                  Created {formatRelative(version.createdAt)}
                  {version.approvedAt ? ` · approved ${formatRelative(version.approvedAt)}` : ''}
                  {version.approvalIssues.length > 0 ? ` · ${version.approvalIssues.length} notice(s) at approval` : ''}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-1.5">
                <Button size="sm" variant="ghost" icon={<RotateCcw size={12} />} onClick={() => setRestoring(version)}>Restore</Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={saving}
        onClose={() => setSaving(false)}
        title="Save design version"
        description="Creates an immutable snapshot of the current working model."
        footer={<><Button variant="ghost" onClick={() => setSaving(false)}>Cancel</Button><Button variant="primary" loading={busy} onClick={() => void save()}>Save version</Button></>}
      >
        <div className="space-y-3.5">
          <Field label="Title">
            <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Initial physical design" />
          </Field>
          <Field label="Change description">
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="What changed in this revision and why" />
          </Field>
        </div>
      </Modal>

      <Modal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        title="Compare versions"
        description="Shows added/removed entities, modified attributes, relationship changes and table-level differences."
        size="lg"
        footer={<><Button variant="ghost" onClick={() => setCompareOpen(false)}>Close</Button><Button variant="primary" loading={busy} onClick={() => void loadDiff()}>Compare</Button></>}
      >
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="From">
              <Select value={fromId} onChange={(e) => setFromId(e.target.value)}>
                <option value="">Select version…</option>
                {versions.map((v) => <option key={v.id} value={v.id}>v{v.version} · {v.status}</option>)}
              </Select>
            </Field>
            <Field label="To">
              <Select value={toId} onChange={(e) => setToId(e.target.value)}>
                <option value="">Select version…</option>
                {versions.map((v) => <option key={v.id} value={v.id}>v{v.version} · {v.status}</option>)}
              </Select>
            </Field>
          </div>
          {diffError && <p className="rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{diffError}</p>}
          {diff && (
            <div className="max-h-80 space-y-2.5 overflow-y-auto rounded-md border border-border p-3 text-[12px]">
              <DiffRow label="Added entities" values={diff.addedEntities} tone="success" />
              <DiffRow label="Removed entities" values={diff.removedEntities} tone="danger" />
              <DiffRow label="Added relationships" values={diff.addedRelationships} tone="success" />
              <DiffRow label="Removed relationships" values={diff.removedRelationships} tone="danger" />
              <DiffRow label="Added tables" values={diff.tables.addedTables} tone="success" />
              <DiffRow label="Removed tables" values={diff.tables.removedTables} tone="danger" />
              <DiffRow label="Added columns" values={diff.tables.addedColumns.map((c) => `${c.table}.${c.column}`)} tone="success" />
              <DiffRow label="Removed columns" values={diff.tables.removedColumns.map((c) => `${c.table}.${c.column}`)} tone="danger" />
              <DiffRow label="Type/nullability changes" values={diff.tables.changedColumns.map((c) => `${c.table}.${c.column}: ${c.from} → ${c.to}`)} tone="warning" />
              {diff.modifiedAttributes.map((entry) => (
                <div key={entry.entity}>
                  <p className="font-medium text-text">Modified attributes · {entry.entity}</p>
                  <p className="text-text-secondary">
                    {entry.added.length > 0 && <>added: {entry.added.join(', ')} </>}
                    {entry.removed.length > 0 && <>removed: {entry.removed.join(', ')} </>}
                    {entry.changed.map((c) => `${c.attribute} (${c.from} → ${c.to})`).join('; ')}
                    {entry.added.length + entry.removed.length + entry.changed.length === 0 && 'none'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      <Modal
        open={restoring !== null}
        onClose={() => setRestoring(null)}
        title={`Restore v${restoring?.version ?? ''}`}
        description="Replaces the working model with this snapshot and saves the result as a new draft version. Approved versions are never modified."
        footer={<><Button variant="ghost" onClick={() => setRestoring(null)}>Cancel</Button><Button variant="primary" loading={busy} onClick={() => void doRestore()}>Restore snapshot</Button></>}
      >
        <p className="text-[12.5px] text-text-secondary">
          {restoring?.title || 'This version'} — {restoring?.changeDescription || 'no change description'}.
        </p>
        <p className="mt-2 text-[12px] text-text-subtle">
          Any uncommitted edits in the working model will be replaced. Save them as a version first if you need to keep them.
        </p>
      </Modal>
    </div>
  )
}

function DiffRow({ label, values, tone }: { label: string; values: string[]; tone: 'success' | 'danger' | 'warning' }) {
  if (values.length === 0) return null
  return (
    <div>
      <p className="font-medium text-text">{label}</p>
      <div className="mt-1 flex flex-wrap gap-1">
        {values.map((value) => <Badge key={value} tone={tone}>{value}</Badge>)}
      </div>
    </div>
  )
}
