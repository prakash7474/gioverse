import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Field, Input, Select, Textarea } from '@/components/common/Form'
import { Modal } from '@/components/common/Modal'
import { Skeleton } from '@/components/common/Spinner'
import { EmptyState, ErrorState } from '@/components/common/States'
import { RequirementStatusBadge } from '@/components/common/Badges'
import { useAsync } from '@/hooks/useAsync'
import { createEntity, deleteEntity, listEntities, updateEntity } from '@/services/api'
import type { DomainEntity, EntityAttribute, EntityPersistence, EntityRelationship, RequirementStatus } from '@/types'
import { ApiError } from '@/services/client'

type Form = Omit<DomainEntity, 'id' | 'createdAt' | 'updatedAt'>
const EMPTY: Form = { name: '', description: '', attributes: [{ name: '', type: 'string', required: true }], relationships: [], ownership: '', lifecycle: '', persistence: 'persisted', status: 'draft' }

export function DomainTab({ projectId, onChanged }: { projectId: string; onChanged: () => void }) {
  const { data, loading, error, refetch } = useAsync(() => listEntities(projectId), [projectId])
  const [editing, setEditing] = useState<DomainEntity | 'new' | null>(null)
  const [form, setForm] = useState<Form>(EMPTY)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  function open(e?: DomainEntity) {
    setErr(null)
    if (!e) { setForm(EMPTY); setEditing('new'); return }
    setForm({ name: e.name, description: e.description, attributes: e.attributes.length ? e.attributes : [{ name: '', type: 'string', required: true }], relationships: e.relationships, ownership: e.ownership, lifecycle: e.lifecycle, persistence: e.persistence, status: e.status })
    setEditing(e)
  }

  function setAttr(i: number, patch: Partial<EntityAttribute>) { setForm((f) => ({ ...f, attributes: f.attributes.map((a, idx) => idx === i ? { ...a, ...patch } : a) })) }
  function setRel(i: number, patch: Partial<EntityRelationship>) { setForm((f) => ({ ...f, relationships: f.relationships.map((r, idx) => idx === i ? { ...r, ...patch } : r) })) }

  async function save() {
    setBusy(true); setErr(null)
    try {
      const payload = { ...form, attributes: form.attributes.filter((a) => a.name.trim()), relationships: form.relationships.filter((r) => r.to.trim()) }
      if (editing === 'new') await createEntity(projectId, payload)
      else if (editing) await updateEntity(projectId, editing.id, payload)
      setEditing(null); refetch(); onChanged()
    } catch (e) { setErr(e instanceof ApiError ? e.message : 'Save failed.') }
    finally { setBusy(false) }
  }

  if (loading) return <Skeleton className="h-40" />
  if (error) return <div className="card"><ErrorState description={error} onRetry={refetch} /></div>

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="max-w-2xl text-[12.5px] text-text-secondary">Model the domain: entities, attributes, relationships, ownership, lifecycle, and persistence. This drives the SRS data model section.</p>
        <Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={() => open()}>Add entity</Button>
      </div>

      {(data ?? []).length === 0 ? (
        <div className="card"><EmptyState title="No domain entities" description="Define the key things your system knows about — users, orders, appointments, records." action={<Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={() => open()}>Add entity</Button>} /></div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {(data ?? []).map((e) => (
            <article key={e.id} className="card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-[14px] font-semibold text-text">{e.name}</h3>
                  <p className="mt-0.5 text-[12.5px] text-text-secondary">{e.description || 'No description.'}</p>
                </div>
                <div className="flex items-center gap-1">
                  <RequirementStatusBadge status={e.status} />
                  <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => open(e)}><Pencil size={13} /></Button>
                  <Button size="icon" variant="ghost" aria-label="Delete" onClick={async () => { if (window.confirm(`Delete entity "${e.name}"?`)) { await deleteEntity(projectId, e.id); refetch(); onChanged() } }}><Trash2 size={13} /></Button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5"><Badge tone="accent">{e.persistence}</Badge>{e.ownership && <Badge tone="neutral">owner: {e.ownership}</Badge>}</div>
              {e.attributes.length > 0 && (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-[12px]">
                    <thead className="text-text-subtle"><tr><th className="pb-1 pr-2 text-left font-medium">Attribute</th><th className="pb-1 pr-2 text-left font-medium">Type</th><th className="pb-1 text-left font-medium">Req.</th></tr></thead>
                    <tbody>{e.attributes.map((a, i) => <tr key={i} className="border-t border-border/60"><td className="py-1 pr-2 text-text">{a.name}</td><td className="py-1 pr-2 font-mono text-[11px] text-text-secondary">{a.type}</td><td className="py-1 text-text-secondary">{a.required ? 'yes' : 'no'}</td></tr>)}</tbody>
                  </table>
                </div>
              )}
              {e.relationships.length > 0 && <p className="mt-2 text-[11.5px] text-text-secondary"><span className="font-medium text-text">Relations:</span> {e.relationships.map((r) => `${r.type} ${r.to}${r.description ? ` (${r.description})` : ''}`).join('; ')}</p>}
              {e.lifecycle && <p className="mt-1 text-[11.5px] text-text-secondary"><span className="font-medium text-text">Lifecycle:</span> {e.lifecycle}</p>}
            </article>
          ))}
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add domain entity' : `Edit ${form.name || 'entity'}`} size="lg"
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" loading={busy} onClick={() => void save()}>Save entity</Button></>}>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Entity name"><Input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Appointment" /></Field>
            <Field label="Persistence"><Select value={form.persistence} onChange={(e) => setForm({ ...form, persistence: e.target.value as EntityPersistence })}><option value="persisted">Persisted</option><option value="logical">Logical only</option><option value="external">External system</option></Select></Field>
            <Field label="Description" className="sm:col-span-2"><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            <Field label="Owner / responsible role"><Input value={form.ownership} onChange={(e) => setForm({ ...form, ownership: e.target.value })} /></Field>
            <Field label="Status"><Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as RequirementStatus })}><option value="draft">Draft</option><option value="proposed">Proposed</option><option value="confirmed">Confirmed</option><option value="approved">Approved</option><option value="rejected">Rejected</option></Select></Field>
            <Field label="Lifecycle" className="sm:col-span-2"><Textarea value={form.lifecycle} onChange={(e) => setForm({ ...form, lifecycle: e.target.value })} placeholder="Created when…, transitions…, archived when…" /></Field>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between"><p className="text-[12.5px] font-medium text-text">Attributes</p><Button size="sm" variant="ghost" onClick={() => setForm((f) => ({ ...f, attributes: [...f.attributes, { name: '', type: 'string', required: false }] }))}>Add</Button></div>
            <div className="space-y-2">
              {form.attributes.map((a, i) => (
                <div key={i} className="grid grid-cols-[1fr_120px_70px_36px] items-center gap-2">
                  <Input value={a.name} onChange={(e) => setAttr(i, { name: e.target.value })} placeholder="name" />
                  <Input value={a.type} onChange={(e) => setAttr(i, { type: e.target.value })} placeholder="type" />
                  <label className="flex items-center gap-1.5 text-[12px] text-text-secondary"><input type="checkbox" checked={a.required} onChange={(e) => setAttr(i, { required: e.target.checked })} className="accent-[var(--accent)]" /> req</label>
                  <Button size="icon" variant="ghost" aria-label="Remove" onClick={() => setForm((f) => ({ ...f, attributes: f.attributes.filter((_, idx) => idx !== i) }))}><Trash2 size={13} /></Button>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between"><p className="text-[12.5px] font-medium text-text">Relationships</p><Button size="sm" variant="ghost" onClick={() => setForm((f) => ({ ...f, relationships: [...f.relationships, { to: '', type: 'has many', description: '' }] }))}>Add</Button></div>
            <div className="space-y-2">
              {form.relationships.map((r, i) => (
                <div key={i} className="grid grid-cols-[1fr_120px_1fr_36px] items-center gap-2">
                  <Input value={r.to} onChange={(e) => setRel(i, { to: e.target.value })} placeholder="target entity" />
                  <Input value={r.type} onChange={(e) => setRel(i, { type: e.target.value })} placeholder="type" />
                  <Input value={r.description} onChange={(e) => setRel(i, { description: e.target.value })} placeholder="note" />
                  <Button size="icon" variant="ghost" aria-label="Remove" onClick={() => setForm((f) => ({ ...f, relationships: f.relationships.filter((_, idx) => idx !== i) }))}><Trash2 size={13} /></Button>
                </div>
              ))}
            </div>
          </div>
          {err && <p className="rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{err}</p>}
        </div>
      </Modal>
    </div>
  )
}
