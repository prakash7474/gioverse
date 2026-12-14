import { GitMerge, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Field, Input, Select, Textarea } from '@/components/common/Form'
import { Modal } from '@/components/common/Modal'
import { Skeleton } from '@/components/common/Spinner'
import { EmptyState, ErrorState } from '@/components/common/States'
import { useAsync } from '@/hooks/useAsync'
import {
  createDbEntity,
  deleteDbEntity,
  listDbEntities,
  mergeDbEntities,
  updateDbEntity,
} from '@/services/api'
import { ApiError } from '@/services/client'
import type { DbEntity, DbEntityAttribute, EntityKind, Persistence } from '@/types/dbdesign'
import type { RequirementStatus } from '@/types'
import { AttributeEditor } from './AttributeEditor'
import { EntityTypeBadge, PageNote, SensitivityDot, StatusBadge, Toolbar } from './shared'

interface FormState {
  name: string
  description: string
  businessPurpose: string
  entityType: EntityKind
  persistence: Persistence
  status: RequirementStatus
  ownership: string
  lifecycle: string
  sourceRequirementIds: string
  attributes: DbEntityAttribute[]
}

const EMPTY: FormState = {
  name: '',
  description: '',
  businessPurpose: '',
  entityType: 'core',
  persistence: 'persisted',
  status: 'draft',
  ownership: '',
  lifecycle: '',
  sourceRequirementIds: '',
  attributes: [{ name: 'id', type: 'uuid', required: true, primaryKey: true, nullable: false }],
}

export function EntitiesSection({ projectId, onChanged }: { projectId: string; onChanged: () => void }) {
  const { data, loading, error, refetch } = useAsync(() => listDbEntities(projectId), [projectId])
  const [editing, setEditing] = useState<DbEntity | 'new' | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [merging, setMerging] = useState(false)
  const [survivorId, setSurvivorId] = useState('')
  const [duplicateId, setDuplicateId] = useState('')
  const [mergeErr, setMergeErr] = useState<string | null>(null)

  const entities = data ?? []
  const entityNames = entities.map((e) => e.name)

  function open(entity?: DbEntity) {
    setErr(null)
    if (!entity) {
      setForm(EMPTY)
      setEditing('new')
      return
    }
    setForm({
      name: entity.name,
      description: entity.description,
      businessPurpose: entity.businessPurpose,
      entityType: entity.entityType,
      persistence: entity.persistence,
      status: entity.status,
      ownership: entity.ownership,
      lifecycle: entity.lifecycle,
      sourceRequirementIds: entity.sourceRequirementIds.join(', '),
      attributes: entity.attributes.length > 0 ? entity.attributes : EMPTY.attributes,
    })
    setEditing(entity)
  }

  async function save() {
    setBusy(true)
    setErr(null)
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description,
        businessPurpose: form.businessPurpose,
        entityType: form.entityType,
        persistence: form.persistence,
        status: form.status,
        ownership: form.ownership,
        lifecycle: form.lifecycle,
        sourceRequirementIds: form.sourceRequirementIds.split(',').map((v) => v.trim()).filter(Boolean),
        attributes: form.attributes
          .filter((a) => a.name.trim())
          .map((a) => ({ ...a, name: a.name.trim() })),
      }
      if (editing === 'new') await createDbEntity(projectId, payload)
      else if (editing) await updateDbEntity(projectId, editing.id, payload)
      setEditing(null)
      refetch()
      onChanged()
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Save failed.')
    } finally {
      setBusy(false)
    }
  }

  async function doMerge() {
    setMergeErr(null)
    if (!survivorId || !duplicateId || survivorId === duplicateId) {
      setMergeErr('Pick two different entities.')
      return
    }
    setBusy(true)
    try {
      await mergeDbEntities(projectId, survivorId, duplicateId)
      setMerging(false)
      setSurvivorId('')
      setDuplicateId('')
      refetch()
      onChanged()
    } catch (e) {
      setMergeErr(e instanceof ApiError ? e.message : 'Merge failed.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <div className="grid gap-3 lg:grid-cols-2"><Skeleton className="h-40" /><Skeleton className="h-40" /></div>
  if (error) return <div className="card"><ErrorState description={error} onRetry={refetch} /></div>

  return (
    <div className="space-y-4">
      <Toolbar>
        <PageNote>
          Domain entities discovered from the approved requirements. Not every concept becomes a table — mark value
          objects and external systems so the schema generator leaves them out.
        </PageNote>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" icon={<GitMerge size={13} />} onClick={() => setMerging(true)} disabled={entities.length < 2}>
            Merge duplicates
          </Button>
          <Button size="sm" variant="primary" icon={<Plus size={13} />} onClick={() => open()}>Add entity</Button>
        </div>
      </Toolbar>

      {entities.length === 0 ? (
        <div className="card">
          <EmptyState
            title="No domain entities yet"
            description="Import Phase 1 requirements or add entities manually, then define attributes and relationships."
            action={<Button size="sm" variant="primary" icon={<Plus size={13} />} onClick={() => open()}>Add entity</Button>}
          />
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {entities.map((entity) => (
            <article key={entity.id} className="card p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-[13.5px] font-semibold text-text">{entity.name}</h3>
                    <EntityTypeBadge type={entity.entityType} />
                    <StatusBadge status={entity.status} />
                  </div>
                  <p className="mt-1 text-[12px] leading-relaxed text-text-secondary">
                    {entity.description || 'No description.'}
                  </p>
                  {entity.businessPurpose && (
                    <p className="mt-1 text-[11.5px] text-text-subtle"><span className="font-medium text-text-secondary">Purpose:</span> {entity.businessPurpose}</p>
                  )}
                </div>
                <div className="flex shrink-0 gap-0.5">
                  <Button size="icon" variant="ghost" aria-label={`Edit ${entity.name}`} onClick={() => open(entity)}><Pencil size={13} /></Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Delete ${entity.name}`}
                    onClick={async () => {
                      if (!window.confirm(`Delete entity "${entity.name}"? Relationships pointing at it will need review.`)) return
                      await deleteDbEntity(projectId, entity.id)
                      refetch()
                      onChanged()
                    }}
                  >
                    <Trash2 size={13} />
                  </Button>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge tone="neutral">{entity.persistence}</Badge>
                {entity.ownership && <Badge tone="neutral">owner: {entity.ownership}</Badge>}
                {entity.sourceRequirementIds.map((code) => <Badge key={code} tone="info">{code}</Badge>)}
              </div>

              {entity.attributes.length > 0 && (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-[11.5px]">
                    <thead className="text-text-subtle">
                      <tr>
                        <th className="pb-1 pr-2 text-left font-medium">Attribute</th>
                        <th className="pb-1 pr-2 text-left font-medium">Type</th>
                        <th className="pb-1 text-left font-medium">Rules</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entity.attributes.map((a) => (
                        <tr key={a.name} className="border-t border-border/60">
                          <td className="py-1 pr-2 font-mono text-[11px] text-text">{a.name}</td>
                          <td className="py-1 pr-2 text-text-secondary">
                            {a.type}{a.length ? `(${a.length})` : ''}{a.enumValues?.length ? ` [${a.enumValues.join('|')}]` : ''}
                          </td>
                          <td className="py-1">
                            <span className="flex flex-wrap items-center gap-1">
                              {a.primaryKey && <Badge tone="accent">PK</Badge>}
                              {a.foreignKey && <Badge tone="info">FK</Badge>}
                              {a.unique && <Badge tone="neutral">UQ</Badge>}
                              {a.required && <Badge tone="neutral">NN</Badge>}
                              <SensitivityDot value={a.sensitivity} />
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {entity.lifecycle && (
                <p className="mt-2 text-[11.5px] text-text-subtle"><span className="font-medium text-text-secondary">Lifecycle:</span> {entity.lifecycle}</p>
              )}
            </article>
          ))}
        </div>
      )}

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add domain entity' : `Edit ${form.name || 'entity'}`}
        description="Changes save to the working model. Approved versions stay frozen."
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button variant="primary" loading={busy} onClick={() => void save()}>Save entity</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Entity name">
              <Input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Appointment" />
            </Field>
            <Field label="Entity type">
              <Select value={form.entityType} onChange={(e) => setForm({ ...form, entityType: e.target.value as EntityKind })}>
                <option value="core">Core domain entity</option>
                <option value="supporting">Supporting entity</option>
                <option value="associative">Associative entity</option>
                <option value="value_object">Value object</option>
                <option value="reference">Reference data</option>
                <option value="external">External entity</option>
              </Select>
            </Field>
            <Field label="Description" className="sm:col-span-2">
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} />
            </Field>
            <Field label="Business purpose" className="sm:col-span-2" hint="why this entity exists">
              <Textarea value={form.businessPurpose} onChange={(e) => setForm({ ...form, businessPurpose: e.target.value })} rows={2} />
            </Field>
            <Field label="Persistence">
              <Select value={form.persistence} onChange={(e) => setForm({ ...form, persistence: e.target.value as Persistence })}>
                <option value="persisted">Persisted (becomes a table)</option>
                <option value="logical">Logical only</option>
                <option value="external">External system</option>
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
            <Field label="Owner / responsible role">
              <Input value={form.ownership} onChange={(e) => setForm({ ...form, ownership: e.target.value })} placeholder="e.g. Clinic administrator" />
            </Field>
            <Field label="Source requirements" hint="comma separated FR/NFR codes">
              <Input value={form.sourceRequirementIds} onChange={(e) => setForm({ ...form, sourceRequirementIds: e.target.value })} placeholder="FR-001, FR-003" />
            </Field>
            <Field label="Lifecycle" className="sm:col-span-2">
              <Textarea value={form.lifecycle} onChange={(e) => setForm({ ...form, lifecycle: e.target.value })} rows={2} placeholder="created when…, transitions…, archived when…" />
            </Field>
          </div>

          <div>
            <p className="mb-2 text-[12.5px] font-medium text-text">Attributes</p>
            <AttributeEditor
              attributes={form.attributes}
              entityNames={entityNames.filter((n) => n !== form.name)}
              onChange={(attributes) => setForm({ ...form, attributes })}
            />
          </div>

          {err && <p className="rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{err}</p>}
        </div>
      </Modal>

      <Modal
        open={merging}
        onClose={() => setMerging(false)}
        title="Merge duplicate entities"
        description="Attributes, traceability and relationships move to the surviving entity; the duplicate is deleted."
        footer={
          <>
            <Button variant="ghost" onClick={() => setMerging(false)}>Cancel</Button>
            <Button variant="primary" loading={busy} onClick={() => void doMerge()}>Merge</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Keep this entity">
            <Select value={survivorId} onChange={(e) => setSurvivorId(e.target.value)}>
              <option value="">Select survivor…</option>
              {entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </Select>
          </Field>
          <Field label="Merge this duplicate into it">
            <Select value={duplicateId} onChange={(e) => setDuplicateId(e.target.value)}>
              <option value="">Select duplicate…</option>
              {entities.filter((e) => e.id !== survivorId).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </Select>
          </Field>
          {mergeErr && <p className="rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{mergeErr}</p>}
        </div>
      </Modal>
    </div>
  )
}
