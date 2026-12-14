import { Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Field, Input, Select } from '@/components/common/Form'
import { Modal } from '@/components/common/Modal'
import { Skeleton } from '@/components/common/Spinner'
import { EmptyState, ErrorState } from '@/components/common/States'
import { useAsync } from '@/hooks/useAsync'
import {
  createDbTable,
  deleteDbTable,
  generateDbTables,
  listDbTables,
  updateDbTable,
} from '@/services/api'
import { ApiError } from '@/services/client'
import type { DbColumn, DbTable } from '@/types/dbdesign'
import { PageNote, SensitivityDot, Toolbar, TYPE_OPTIONS } from './shared'

const EMPTY_COLUMN: DbColumn = { name: '', type: 'uuid', nullable: false, primaryKey: false }

interface TableForm {
  name: string
  description: string
  kind: DbTable['kind']
  columns: DbColumn[]
}

const EMPTY_FORM: TableForm = {
  name: '',
  description: '',
  kind: 'entity',
  columns: [{ ...EMPTY_COLUMN, name: 'id', primaryKey: true }],
}

function ColumnRow({
  column,
  index,
  tables,
  onChange,
  onRemove,
}: {
  column: DbColumn
  index: number
  tables: string[]
  onChange: (patch: Partial<DbColumn>) => void
  onRemove: () => void
}) {
  return (
    <div className="rounded-md border border-border bg-surface-2/60 p-2.5">
      <div className="grid gap-2 sm:grid-cols-[1.2fr_1fr_84px_1fr_32px]">
        <Input value={column.name} onChange={(e) => onChange({ name: e.target.value })} placeholder="column_name" aria-label={`Column ${index + 1} name`} />
        <Select value={column.type} onChange={(e) => onChange({ type: e.target.value })} aria-label={`Column ${index + 1} type`}>
          {TYPE_OPTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
        </Select>
        <Input
          value={column.length ?? ''}
          inputMode="numeric"
          placeholder="len"
          onChange={(e) => onChange({ length: e.target.value ? Number(e.target.value) : null })}
          aria-label={`Column ${index + 1} length`}
        />
        <Input value={column.defaultValue ?? ''} onChange={(e) => onChange({ defaultValue: e.target.value })} placeholder="default" aria-label={`Column ${index + 1} default`} />
        <Button size="icon" variant="ghost" aria-label={`Remove column ${column.name || index + 1}`} onClick={onRemove}>
          <Trash2 size={13} />
        </Button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-text-secondary">
        <label className="flex items-center gap-1.5">
          <input type="checkbox" className="accent-[var(--accent)]" checked={!!column.primaryKey} onChange={(e) => onChange({ primaryKey: e.target.checked, nullable: e.target.checked ? false : column.nullable })} />
          primary key
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" className="accent-[var(--accent)]" checked={!!column.unique} onChange={(e) => onChange({ unique: e.target.checked })} />
          unique
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" className="accent-[var(--accent)]" checked={column.nullable} onChange={(e) => onChange({ nullable: e.target.checked })} />
          nullable
        </label>
        <Select
          className="h-7 w-auto min-w-40 text-[11.5px]"
          value={column.references?.table ?? ''}
          onChange={(e) =>
            onChange({
              references: e.target.value ? { table: e.target.value, column: 'id' } : null,
            })
          }
          aria-label={`Column ${index + 1} foreign key target`}
        >
          <option value="">no foreign key</option>
          {tables.map((t) => <option key={t} value={t}>FK → {t}.id</option>)}
        </Select>
        {column.type === 'enum' && (
          <Input
            className="h-7 min-w-44 flex-1 text-[11.5px]"
            value={(column.enumValues ?? []).join(', ')}
            onChange={(e) => onChange({ enumValues: e.target.value.split(',').map((v) => v.trim()).filter(Boolean) })}
            placeholder="enum values"
            aria-label={`Column ${index + 1} enum values`}
          />
        )}
        <SensitivityDot value={column.sensitivity} />
      </div>
      <Input
        className="mt-2 h-8"
        value={column.description ?? ''}
        onChange={(e) => onChange({ description: e.target.value })}
        placeholder="column description / check expression context"
        aria-label={`Column ${index + 1} description`}
      />
    </div>
  )
}

export function SchemaSection({ projectId, onChanged }: { projectId: string; onChanged: () => void }) {
  const { data, loading, error, refetch } = useAsync(() => listDbTables(projectId), [projectId])
  const [editing, setEditing] = useState<DbTable | 'new' | null>(null)
  const [form, setForm] = useState<TableForm>(EMPTY_FORM)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [skipped, setSkipped] = useState<{ entity: string; reason: string }[]>([])

  const tables = data ?? []
  const tableNames = tables.map((t) => t.name)

  function open(table?: DbTable) {
    setErr(null)
    if (!table) {
      setForm({ ...EMPTY_FORM, columns: [{ ...EMPTY_COLUMN, name: 'id', primaryKey: true }], name: '' })
      setEditing('new')
      return
    }
    setForm({ name: table.name, description: table.description, kind: table.kind, columns: table.columns })
    setEditing(table)
  }

  function setColumn(index: number, patch: Partial<DbColumn>) {
    setForm((f) => ({ ...f, columns: f.columns.map((c, i) => (i === index ? { ...c, ...patch } : c)) }))
  }

  async function save() {
    setBusy(true)
    setErr(null)
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description,
        kind: form.kind,
        columns: form.columns.filter((c) => c.name.trim()),
      }
      if (editing === 'new') await createDbTable(projectId, payload)
      else if (editing) await updateDbTable(projectId, editing.id, payload)
      setEditing(null)
      refetch()
      onChanged()
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Save failed.')
    } finally {
      setBusy(false)
    }
  }

  async function generate() {
    setBusy(true)
    setErr(null)
    try {
      const result = await generateDbTables(projectId)
      setSkipped(result.skipped)
      refetch()
      onChanged()
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Generation failed.')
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
          Convert approved domain entities into physical tables. Generation is additive and traceable — each table
          remembers its source entity, and logical/value-object/external entities are skipped.
        </PageNote>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" icon={<Sparkles size={13} />} loading={busy} onClick={() => void generate()}>Generate from entities</Button>
          <Button size="sm" variant="primary" icon={<Plus size={13} />} onClick={() => open()}>Add table</Button>
        </div>
      </Toolbar>

      {skipped.length > 0 && (
        <div className="card p-3">
          <p className="text-[12px] font-medium text-text">Skipped entities</p>
          <ul className="mt-1 space-y-0.5">
            {skipped.map((s) => (
              <li key={s.entity} className="text-[11.5px] text-text-secondary">• {s.entity} — {s.reason}</li>
            ))}
          </ul>
        </div>
      )}

      {tables.length === 0 ? (
        <div className="card">
          <EmptyState
            title="No physical tables yet"
            description="Generate tables from your domain entities, or create one manually."
            action={<Button size="sm" variant="primary" icon={<Sparkles size={13} />} onClick={() => void generate()}>Generate from entities</Button>}
          />
        </div>
      ) : (
        <div className="space-y-3">
          {tables.map((table) => (
            <article key={table.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="font-mono text-[13px] font-semibold text-text">{table.name}</h3>
                    <Badge tone={table.kind === 'junction' ? 'violet' : table.kind === 'reference' ? 'neutral' : 'accent'}>{table.kind}</Badge>
                    <Badge tone="neutral">{table.columns.length} columns</Badge>
                    {table.columns.some((c) => c.primaryKey) ? <Badge tone="success">PK</Badge> : <Badge tone="danger">no PK</Badge>}
                  </div>
                  {table.description && <p className="mt-1 text-[12px] text-text-secondary">{table.description}</p>}
                </div>
                <div className="flex shrink-0 gap-0.5">
                  <Button size="icon" variant="ghost" aria-label={`Edit table ${table.name}`} onClick={() => open(table)}><Pencil size={13} /></Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Delete table ${table.name}`}
                    onClick={async () => {
                      if (!window.confirm(`Delete table "${table.name}"?`)) return
                      await deleteDbTable(projectId, table.id)
                      refetch()
                      onChanged()
                    }}
                  >
                    <Trash2 size={13} />
                  </Button>
                </div>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[560px] text-[11.5px]">
                  <thead className="text-text-subtle">
                    <tr>
                      <th className="pb-1 pr-3 text-left font-medium">Column</th>
                      <th className="pb-1 pr-3 text-left font-medium">Type</th>
                      <th className="pb-1 pr-3 text-left font-medium">Null</th>
                      <th className="pb-1 pr-3 text-left font-medium">Keys</th>
                      <th className="pb-1 pr-3 text-left font-medium">Default</th>
                      <th className="pb-1 text-left font-medium">Reference</th>
                    </tr>
                  </thead>
                  <tbody>
                    {table.columns.map((col) => (
                      <tr key={col.name} className="border-t border-border/60">
                        <td className="py-1 pr-3 font-mono text-[11px] text-text">{col.name}</td>
                        <td className="py-1 pr-3 font-mono text-[11px] text-text-secondary">
                          {col.type}{col.length ? `(${col.length})` : ''}
                        </td>
                        <td className="py-1 pr-3 text-text-secondary">{col.nullable ? 'yes' : 'no'}</td>
                        <td className="py-1 pr-3">
                          <span className="flex flex-wrap gap-1">
                            {col.primaryKey && <Badge tone="accent">PK</Badge>}
                            {col.unique && <Badge tone="neutral">UQ</Badge>}
                            <SensitivityDot value={col.sensitivity} />
                          </span>
                        </td>
                        <td className="py-1 pr-3 font-mono text-[11px] text-text-secondary">{col.defaultValue || '—'}</td>
                        <td className="py-1 font-mono text-[11px] text-text-secondary">
                          {col.references ? `${col.references.table}.${col.references.column}` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {table.indexes.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {table.indexes.map((idx) => (
                    <Badge key={idx.name} tone={idx.unique ? 'info' : 'neutral'}>
                      {idx.unique ? 'UQ ' : 'IDX '}{idx.name}
                    </Badge>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add table' : `Edit table ${form.name}`}
        description="Columns map to PostgreSQL types in the SQL generator."
        size="lg"
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" loading={busy} onClick={() => void save()}>Save table</Button></>}
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Table name" hint="lower snake_case">
              <Input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. appointments" />
            </Field>
            <Field label="Kind">
              <Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as DbTable['kind'] })}>
                <option value="entity">Entity</option>
                <option value="junction">Junction</option>
                <option value="reference">Reference data</option>
              </Select>
            </Field>
            <Field label="Description" className="sm:col-span-2">
              <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </Field>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[12.5px] font-medium text-text">Columns</p>
              <Button size="sm" variant="ghost" icon={<Plus size={12} />} onClick={() => setForm((f) => ({ ...f, columns: [...f.columns, { ...EMPTY_COLUMN }] }))}>Add column</Button>
            </div>
            <div className="max-h-[46vh] space-y-2 overflow-y-auto pr-1">
              {form.columns.map((col, index) => (
                <ColumnRow
                  key={index}
                  column={col}
                  index={index}
                  tables={tableNames.filter((n) => n !== form.name)}
                  onChange={(patch) => setColumn(index, patch)}
                  onRemove={() => setForm((f) => ({ ...f, columns: f.columns.filter((_, i) => i !== index) }))}
                />
              ))}
            </div>
          </div>

          {err && <p className="rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{err}</p>}
        </div>
      </Modal>
    </div>
  )
}
