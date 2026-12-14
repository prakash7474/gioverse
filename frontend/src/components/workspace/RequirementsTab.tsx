import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Field, Input, Select, Textarea } from '@/components/common/Form'
import { Modal } from '@/components/common/Modal'
import { Skeleton } from '@/components/common/Spinner'
import { EmptyState, ErrorState } from '@/components/common/States'
import { PriorityBadge, RequirementStatusBadge, SourceBadge } from '@/components/common/Badges'
import { useAsync } from '@/hooks/useAsync'
import {
  PRIORITIES, REQ_STATUSES, createFunctional, createNonFunctional, deleteFunctional, deleteNonFunctional,
  listFunctional, listNonFunctional, listRoles, updateFunctional, updateNonFunctional,
} from '@/services/api'
import type { FunctionalRequirement, NfrCategory, NonFunctionalRequirement, Priority, RequirementStatus } from '@/types'
import { ApiError } from '@/services/client'

const NFR_CATEGORIES: { value: NfrCategory; label: string }[] = [
  { value: 'security', label: 'Security' }, { value: 'performance', label: 'Performance' },
  { value: 'scalability', label: 'Scalability' }, { value: 'availability', label: 'Availability' },
  { value: 'reliability', label: 'Reliability' }, { value: 'maintainability', label: 'Maintainability' },
  { value: 'usability', label: 'Usability' }, { value: 'accessibility', label: 'Accessibility' },
  { value: 'observability', label: 'Observability' },
]

type FrForm = Omit<FunctionalRequirement, 'id' | 'code' | 'createdAt' | 'updatedAt'>
const FR_EMPTY: FrForm = { title: '', description: '', module: '', role: '', priority: 'medium', acceptanceCriteria: [], dependencies: '', status: 'draft', source: 'manual' }

function FrModal({ open, onClose, onSave, initial, roles, busy, error }: { open: boolean; onClose: () => void; onSave: (f: FrForm) => void; initial: FrForm; roles: string[]; busy: boolean; error: string | null }) {
  const [form, setForm] = useState<FrForm>(initial)
  const [acText, setAcText] = useState(initial.acceptanceCriteria.join('\n'))
  // re-sync when initial identity changes by keying modal usage; simpler: set on open via effect-free pattern below
  return (
    <Modal open={open} onClose={onClose} title={initial.title ? 'Edit functional requirement' : 'Add functional requirement'} size="lg"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={() => onSave({ ...form, acceptanceCriteria: acText.split('\n').map((s) => s.trim()).filter(Boolean) })}>Save</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" className="sm:col-span-2"><Input autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Short, verifiable title" /></Field>
        <Field label="Description" className="sm:col-span-2"><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What the system must do…" /></Field>
        <Field label="Module"><Input value={form.module} onChange={(e) => setForm({ ...form, module: e.target.value })} placeholder="e.g. Scheduling" /></Field>
        <Field label="Role">
          <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="">—</option>
            {roles.map((r) => <option key={r} value={r}>{r}</option>)}
          </Select>
        </Field>
        <Field label="Priority"><Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}>{PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}</Select></Field>
        <Field label="Status"><Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as RequirementStatus })}>{REQ_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</Select></Field>
        <Field label="Dependencies" className="sm:col-span-2"><Input value={form.dependencies} onChange={(e) => setForm({ ...form, dependencies: e.target.value })} placeholder="Other FR IDs or systems" /></Field>
        <Field label="Acceptance criteria" hint="One per line" className="sm:col-span-2"><Textarea value={acText} onChange={(e) => setAcText(e.target.value)} placeholder={"Given ... when ... then ..."} /></Field>
        {error && <p className="sm:col-span-2 rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{error}</p>}
      </div>
    </Modal>
  )
}

type NfrForm = Omit<NonFunctionalRequirement, 'id' | 'code' | 'createdAt' | 'updatedAt'>
const NFR_EMPTY: NfrForm = { category: 'security', title: '', requirement: '', metric: '', target: '', acceptanceCriteria: '', priority: 'medium', status: 'draft' }

function NfrModal({ open, onClose, onSave, initial, busy, error }: { open: boolean; onClose: () => void; onSave: (f: NfrForm) => void; initial: NfrForm; busy: boolean; error: string | null }) {
  const [form, setForm] = useState<NfrForm>(initial)
  return (
    <Modal open={open} onClose={onClose} title={initial.title ? 'Edit non-functional requirement' : 'Add non-functional requirement'} size="lg"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={() => onSave(form)}>Save</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category"><Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as NfrCategory })}>{NFR_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Select></Field>
        <Field label="Priority"><Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}>{PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}</Select></Field>
        <Field label="Title" className="sm:col-span-2"><Input autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
        <Field label="Requirement" className="sm:col-span-2"><Textarea value={form.requirement} onChange={(e) => setForm({ ...form, requirement: e.target.value })} placeholder="What quality/property must hold…" /></Field>
        <Field label="Metric"><Input value={form.metric} onChange={(e) => setForm({ ...form, metric: e.target.value })} placeholder="e.g. p95 response time" /></Field>
        <Field label="Target"><Input value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} placeholder="e.g. < 300ms" /></Field>
        <Field label="Acceptance criteria" className="sm:col-span-2"><Textarea value={form.acceptanceCriteria} onChange={(e) => setForm({ ...form, acceptanceCriteria: e.target.value })} /></Field>
        <Field label="Status"><Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as RequirementStatus })}>{REQ_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</Select></Field>
        {error && <p className="sm:col-span-2 rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{error}</p>}
      </div>
    </Modal>
  )
}

export function RequirementsTab({ projectId, onChanged }: { projectId: string; onChanged: () => void }) {
  const fr = useAsync(() => listFunctional(projectId), [projectId])
  const nfr = useAsync(() => listNonFunctional(projectId), [projectId])
  const roles = useAsync(() => listRoles(projectId), [projectId])
  const roleNames = (roles.data ?? []).map((r) => r.name)

  const [editingFr, setEditingFr] = useState<FunctionalRequirement | 'new' | null>(null)
  const [editingNfr, setEditingNfr] = useState<NonFunctionalRequirement | 'new' | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function saveFr(form: FrForm) {
    setBusy(true); setErr(null)
    try {
      if (editingFr === 'new') await createFunctional(projectId, form)
      else if (editingFr) await updateFunctional(projectId, editingFr.id, form)
      setEditingFr(null); fr.refetch(); onChanged()
    } catch (e) { setErr(e instanceof ApiError ? e.message : 'Save failed.') }
    finally { setBusy(false) }
  }
  async function saveNfr(form: NfrForm) {
    setBusy(true); setErr(null)
    try {
      if (editingNfr === 'new') await createNonFunctional(projectId, form)
      else if (editingNfr) await updateNonFunctional(projectId, editingNfr.id, form)
      setEditingNfr(null); nfr.refetch(); onChanged()
    } catch (e) { setErr(e instanceof ApiError ? e.message : 'Save failed.') }
    finally { setBusy(false) }
  }

  return (
    <div className="space-y-6">
      <section>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-semibold text-text">Functional requirements</h3>
            <p className="mt-0.5 text-[12px] text-text-subtle">What the system must do. Each has acceptance criteria and a traceable status.</p>
          </div>
          <Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={() => { setErr(null); setEditingFr('new') }}>Add FR</Button>
        </div>
        {fr.loading && <div className="mt-3"><Skeleton className="h-32" /></div>}
        {fr.error && <div className="card mt-3"><ErrorState compact description={fr.error} onRetry={fr.refetch} /></div>}
        {!fr.loading && !fr.error && (fr.data?.length === 0 ? (
          <div className="card mt-3"><EmptyState compact title="No functional requirements" description="Add requirements manually or accept AI suggestions from Discovery." /></div>
        ) : (
          <div className="mt-3 overflow-x-auto card">
            <table className="w-full min-w-[860px] text-left text-[12.5px]">
              <thead className="bg-surface-2 text-text-subtle">
                <tr><th className="px-3 py-2.5 font-medium">ID</th><th className="px-3 py-2.5 font-medium">Requirement</th><th className="px-3 py-2.5 font-medium">Module / Role</th><th className="px-3 py-2.5 font-medium">Priority</th><th className="px-3 py-2.5 font-medium">Status</th><th className="px-3 py-2.5 font-medium">Source</th><th className="px-3 py-2.5"></th></tr>
              </thead>
              <tbody>
                {(fr.data ?? []).map((r) => (
                  <tr key={r.id} className="border-t border-border align-top">
                    <td className="px-3 py-2.5 mono-num text-text-subtle">{r.code}</td>
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-text">{r.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-text-secondary">{r.description}</p>
                      {r.acceptanceCriteria.length > 0 && <p className="mt-1 text-[11px] text-text-subtle">{r.acceptanceCriteria.length} acceptance criteria</p>}
                    </td>
                    <td className="px-3 py-2.5 text-text-secondary">{r.module || '—'}{r.role ? ` · ${r.role}` : ''}</td>
                    <td className="px-3 py-2.5"><PriorityBadge value={r.priority} /></td>
                    <td className="px-3 py-2.5"><RequirementStatusBadge status={r.status} /></td>
                    <td className="px-3 py-2.5"><SourceBadge source={r.source} /></td>
                    <td className="px-3 py-2.5">
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => { setErr(null); setEditingFr(r) }}><Pencil size={13} /></Button>
                        <Button size="icon" variant="ghost" aria-label="Delete" onClick={async () => { if (window.confirm(`Delete ${r.code}?`)) { await deleteFunctional(projectId, r.id); fr.refetch(); onChanged() } }}><Trash2 size={13} /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </section>

      <section>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-semibold text-text">Non-functional requirements</h3>
            <p className="mt-0.5 text-[12px] text-text-subtle">Quality attributes with measurable targets — security, performance, reliability, and more.</p>
          </div>
          <Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={() => { setErr(null); setEditingNfr('new') }}>Add NFR</Button>
        </div>
        {nfr.loading && <div className="mt-3"><Skeleton className="h-24" /></div>}
        {nfr.error && <div className="card mt-3"><ErrorState compact description={nfr.error} onRetry={nfr.refetch} /></div>}
        {!nfr.loading && !nfr.error && (nfr.data?.length === 0 ? (
          <div className="card mt-3"><EmptyState compact title="No non-functional requirements" description="Define measurable quality targets so the SRS is testable." /></div>
        ) : (
          <div className="mt-3 overflow-x-auto card">
            <table className="w-full min-w-[820px] text-left text-[12.5px]">
              <thead className="bg-surface-2 text-text-subtle">
                <tr><th className="px-3 py-2.5 font-medium">ID</th><th className="px-3 py-2.5 font-medium">Category</th><th className="px-3 py-2.5 font-medium">Requirement</th><th className="px-3 py-2.5 font-medium">Metric / target</th><th className="px-3 py-2.5 font-medium">Priority</th><th className="px-3 py-2.5 font-medium">Status</th><th className="px-3 py-2.5"></th></tr>
              </thead>
              <tbody>
                {(nfr.data ?? []).map((r) => (
                  <tr key={r.id} className="border-t border-border align-top">
                    <td className="px-3 py-2.5 mono-num text-text-subtle">{r.code}</td>
                    <td className="px-3 py-2.5"><Badge tone="neutral">{r.category}</Badge></td>
                    <td className="px-3 py-2.5"><p className="font-medium text-text">{r.title}</p><p className="mt-0.5 text-text-secondary">{r.requirement}</p></td>
                    <td className="px-3 py-2.5 text-text-secondary">{r.metric || '—'}{r.target ? <span className="text-text"> → {r.target}</span> : ''}</td>
                    <td className="px-3 py-2.5"><PriorityBadge value={r.priority} /></td>
                    <td className="px-3 py-2.5"><RequirementStatusBadge status={r.status} /></td>
                    <td className="px-3 py-2.5">
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => { setErr(null); setEditingNfr(r) }}><Pencil size={13} /></Button>
                        <Button size="icon" variant="ghost" aria-label="Delete" onClick={async () => { if (window.confirm(`Delete ${r.code}?`)) { await deleteNonFunctional(projectId, r.id); nfr.refetch(); onChanged() } }}><Trash2 size={13} /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </section>

      {editingFr !== null && <FrModal key={editingFr === 'new' ? 'new-fr' : editingFr.id} open onClose={() => setEditingFr(null)} onSave={(f) => void saveFr(f)}
        initial={editingFr === 'new' ? FR_EMPTY : { title: editingFr.title, description: editingFr.description, module: editingFr.module, role: editingFr.role, priority: editingFr.priority, acceptanceCriteria: editingFr.acceptanceCriteria, dependencies: editingFr.dependencies, status: editingFr.status, source: editingFr.source }}
        roles={roleNames} busy={busy} error={err} />}
      {editingNfr !== null && <NfrModal key={editingNfr === 'new' ? 'new-nfr' : editingNfr.id} open onClose={() => setEditingNfr(null)} onSave={(f) => void saveNfr(f)}
        initial={editingNfr === 'new' ? NFR_EMPTY : { category: editingNfr.category, title: editingNfr.title, requirement: editingNfr.requirement, metric: editingNfr.metric, target: editingNfr.target, acceptanceCriteria: editingNfr.acceptanceCriteria, priority: editingNfr.priority, status: editingNfr.status }}
        busy={busy} error={err} />}
    </div>
  )
}
