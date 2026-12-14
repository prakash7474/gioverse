import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Field, Input, Select, Textarea } from '@/components/common/Form'
import { Modal } from '@/components/common/Modal'
import { Skeleton } from '@/components/common/Spinner'
import { EmptyState, ErrorState } from '@/components/common/States'
import { useAsync } from '@/hooks/useAsync'
import {
  createDbRelationship,
  deleteDbRelationship,
  listDbEntities,
  listDbRelationships,
  updateDbRelationship,
} from '@/services/api'
import { ApiError } from '@/services/client'
import type { Cardinality, DbRelationship, Optionality, ReferentialBehavior } from '@/types/dbdesign'
import type { RequirementStatus } from '@/types'
import { CardinalityBadge, PageNote, StatusBadge, Toolbar } from './shared'

interface FormState {
  sourceEntityId: string
  targetEntityId: string
  name: string
  cardinality: Cardinality
  sourceOptionality: Optionality
  targetOptionality: Optionality
  referentialBehavior: ReferentialBehavior
  businessMeaning: string
  status: RequirementStatus
  uncertain: boolean
}

const EMPTY: FormState = {
  sourceEntityId: '',
  targetEntityId: '',
  name: '',
  cardinality: 'one-to-many',
  sourceOptionality: 'required',
  targetOptionality: 'required',
  referentialBehavior: 'restrict',
  businessMeaning: '',
  status: 'proposed',
  uncertain: false,
}

const BEHAVIOR_LABEL: Record<ReferentialBehavior, string> = {
  cascade: 'Cascade delete',
  restrict: 'Restrict delete',
  set_null: 'Set null',
  no_action: 'No action',
}

export function RelationshipsSection({ projectId, onChanged }: { projectId: string; onChanged: () => void }) {
  const rels = useAsync(() => listDbRelationships(projectId), [projectId])
  const entities = useAsync(() => listDbEntities(projectId), [projectId])
  const [editing, setEditing] = useState<DbRelationship | 'new' | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const list = rels.data ?? []
  const entityList = entities.data ?? []

  function open(rel?: DbRelationship) {
    setErr(null)
    if (!rel) {
      setForm({ ...EMPTY, sourceEntityId: entityList[0]?.id ?? '', targetEntityId: entityList[1]?.id ?? '' })
      setEditing('new')
      return
    }
    setForm({
      sourceEntityId: rel.sourceEntityId,
      targetEntityId: rel.targetEntityId,
      name: rel.name,
      cardinality: rel.cardinality,
      sourceOptionality: rel.sourceOptionality,
      targetOptionality: rel.targetOptionality,
      referentialBehavior: rel.referentialBehavior,
      businessMeaning: rel.businessMeaning,
      status: rel.status,
      uncertain: rel.uncertain,
    })
    setEditing(rel)
  }

  async function save() {
    setBusy(true)
    setErr(null)
    try {
      if (editing === 'new') await createDbRelationship(projectId, form)
      else if (editing) await updateDbRelationship(projectId, editing.id, form)
      setEditing(null)
      rels.refetch()
      onChanged()
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Save failed.')
    } finally {
      setBusy(false)
    }
  }

  if (rels.loading || entities.loading) return <Skeleton className="h-52" />
  if (rels.error) return <div className="card"><ErrorState description={rels.error} onRetry={rels.refetch} /></div>

  return (
    <div className="space-y-4">
      <Toolbar>
        <PageNote>
          Relationships define cardinality, optionality and referential behaviour. Foreign keys and junction tables
          are generated from these, so mark anything uncertain for review instead of guessing.
        </PageNote>
        <Button size="sm" variant="primary" icon={<Plus size={13} />} onClick={() => open()} disabled={entityList.length < 2}>
          Add relationship
        </Button>
      </Toolbar>

      {list.length === 0 ? (
        <div className="card">
          <EmptyState
            title="No relationships defined"
            description={entityList.length < 2 ? 'Add at least two entities before connecting them.' : 'Connect entities to express how records reference each other.'}
            action={entityList.length >= 2 ? <Button size="sm" variant="primary" icon={<Plus size={13} />} onClick={() => open()}>Add relationship</Button> : undefined}
          />
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[860px] text-[12px]">
            <thead className="border-b border-border text-text-subtle">
              <tr>
                <th className="px-3 py-2 text-left font-medium">Relationship</th>
                <th className="px-3 py-2 text-left font-medium">Cardinality</th>
                <th className="px-3 py-2 text-left font-medium">Optionality</th>
                <th className="px-3 py-2 text-left font-medium">On delete</th>
                <th className="px-3 py-2 text-left font-medium">FK / junction</th>
                <th className="px-3 py-2 text-left font-medium">Status</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {list.map((rel) => (
                <tr key={rel.id} className="border-b border-border/60 align-top last:border-0">
                  <td className="px-3 py-2.5">
                    <p className="font-medium text-text">{rel.sourceName} → {rel.targetName}</p>
                    <p className="text-[11px] text-text-subtle">{rel.name}</p>
                    {rel.businessMeaning && <p className="mt-0.5 text-[11px] text-text-secondary">{rel.businessMeaning}</p>}
                    {rel.uncertain && <Badge tone="warning" className="mt-1">needs review</Badge>}
                  </td>
                  <td className="px-3 py-2.5"><CardinalityBadge cardinality={rel.cardinality} /></td>
                  <td className="px-3 py-2.5 text-text-secondary">
                    <span className="block">source: {rel.sourceOptionality}</span>
                    <span className="block">target: {rel.targetOptionality}</span>
                  </td>
                  <td className="px-3 py-2.5 text-text-secondary">{BEHAVIOR_LABEL[rel.referentialBehavior] ?? rel.referentialBehavior}</td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-text-secondary">
                    {rel.cardinality === 'many-to-many' ? rel.junctionTableName : rel.fkColumn || '—'}
                  </td>
                  <td className="px-3 py-2.5"><StatusBadge status={rel.status} /></td>
                  <td className="px-3 py-2.5">
                    <div className="flex justify-end gap-0.5">
                      <Button size="icon" variant="ghost" aria-label={`Edit ${rel.name}`} onClick={() => open(rel)}><Pencil size={13} /></Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Delete ${rel.name}`}
                        onClick={async () => {
                          if (!window.confirm(`Delete relationship "${rel.name}"?`)) return
                          await deleteDbRelationship(projectId, rel.id)
                          rels.refetch()
                          onChanged()
                        }}
                      >
                        <Trash2 size={13} />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add relationship' : `Edit ${form.name}`}
        description="Cardinality drives foreign key placement; many-to-many generates a junction table."
        size="lg"
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" loading={busy} onClick={() => void save()}>Save relationship</Button></>}
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Source entity">
              <Select value={form.sourceEntityId} onChange={(e) => setForm({ ...form, sourceEntityId: e.target.value })}>
                <option value="">Select…</option>
                {entityList.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </Select>
            </Field>
            <Field label="Target entity">
              <Select value={form.targetEntityId} onChange={(e) => setForm({ ...form, targetEntityId: e.target.value })}>
                <option value="">Select…</option>
                {entityList.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </Select>
            </Field>
            <Field label="Relationship name">
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Customer places orders" />
            </Field>
            <Field label="Cardinality">
              <Select value={form.cardinality} onChange={(e) => setForm({ ...form, cardinality: e.target.value as Cardinality })}>
                <option value="one-to-one">One to one</option>
                <option value="one-to-many">One to many</option>
                <option value="many-to-one">Many to one</option>
                <option value="many-to-many">Many to many</option>
              </Select>
            </Field>
            <Field label="Source optionality">
              <Select value={form.sourceOptionality} onChange={(e) => setForm({ ...form, sourceOptionality: e.target.value as Optionality })}>
                <option value="required">Required</option>
                <option value="optional">Optional</option>
              </Select>
            </Field>
            <Field label="Target optionality">
              <Select value={form.targetOptionality} onChange={(e) => setForm({ ...form, targetOptionality: e.target.value as Optionality })}>
                <option value="required">Required</option>
                <option value="optional">Optional</option>
              </Select>
            </Field>
            <Field label="Referential behaviour">
              <Select value={form.referentialBehavior} onChange={(e) => setForm({ ...form, referentialBehavior: e.target.value as ReferentialBehavior })}>
                <option value="restrict">Restrict delete</option>
                <option value="cascade">Cascade delete</option>
                <option value="set_null">Set null</option>
                <option value="no_action">No action</option>
              </Select>
            </Field>
            <Field label="Status">
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as RequirementStatus })}>
                <option value="draft">Draft</option>
                <option value="proposed">Proposed</option>
                <option value="confirmed">Confirmed</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </Select>
            </Field>
            <Field label="Business meaning" className="sm:col-span-2">
              <Textarea value={form.businessMeaning} onChange={(e) => setForm({ ...form, businessMeaning: e.target.value })} rows={2} placeholder="What this relationship means in business terms" />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-[12.5px] text-text-secondary">
            <input type="checkbox" className="accent-[var(--accent)]" checked={form.uncertain} onChange={(e) => setForm({ ...form, uncertain: e.target.checked })} />
            Mark as uncertain — flag for review instead of assuming the cardinality
          </label>
          {err && <p className="rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{err}</p>}
        </div>
      </Modal>
    </div>
  )
}
