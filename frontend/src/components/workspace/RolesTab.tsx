import { Check, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Field, Input, Textarea } from '@/components/common/Form'
import { Modal } from '@/components/common/Modal'
import { Skeleton } from '@/components/common/Spinner'
import { EmptyState, ErrorState } from '@/components/common/States'
import { useAsync } from '@/hooks/useAsync'
import { createRole, deleteRole, fetchCatalog, listRoles, updateRole, type RoleInput } from '@/services/api'
import type { Role } from '@/types'
import { ApiError } from '@/services/client'

type Form = Omit<Role, 'id' | 'createdAt' | 'updatedAt'>
const EMPTY: Form = { name: '', responsibilities: '', permissions: [], modules: [], restrictions: '' }

export function RolesTab({ projectId, onChanged }: { projectId: string; onChanged: () => void }) {
  const roles = useAsync(() => listRoles(projectId), [projectId])
  const catalog = useAsync(fetchCatalog, [])
  const [editing, setEditing] = useState<Role | 'new' | null>(null)
  const [form, setForm] = useState<Form>(EMPTY)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const permissions = catalog.data?.permissions ?? []
  const modules = catalog.data?.modules ?? []
  const list = roles.data ?? []

  function openNew() { setForm(EMPTY); setError(null); setEditing('new') }
  function openEdit(r: Role) {
    setForm({ name: r.name, responsibilities: r.responsibilities, permissions: [...r.permissions], modules: [...r.modules], restrictions: r.restrictions })
    setError(null); setEditing(r)
  }
  const toggle = (key: 'permissions' | 'modules', value: string) =>
    setForm((f) => ({ ...f, [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value] }))

  async function save() {
    setBusy(true); setError(null)
    try {
      const payload: RoleInput = form
      if (editing === 'new') await createRole(projectId, payload)
      else if (editing) await updateRole(projectId, editing.id, payload)
      setEditing(null); roles.refetch(); onChanged()
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save the role.') }
    finally { setBusy(false) }
  }

  async function remove(r: Role) {
    if (!window.confirm(`Delete role "${r.name}"?`)) return
    try { await deleteRole(projectId, r.id); roles.refetch(); onChanged() }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not delete the role.') }
  }

  if (roles.loading) return <Skeleton className="h-48" />
  if (roles.error) return <div className="card"><ErrorState description={roles.error} onRetry={roles.refetch} /></div>

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="max-w-2xl text-[12.5px] text-text-secondary">Define who does what: responsibilities, permissions per module, and restrictions. Requirements and rules reference these roles.</p>
        <Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={openNew}>Add role</Button>
      </div>
      {error && !editing && <p className="rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{error}</p>}

      {list.length === 0 ? (
        <div className="card"><EmptyState title="No roles defined" description="Add the actors in your system — end users, admins, external systems — and what each is allowed to do." action={<Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={openNew}>Add role</Button>} /></div>
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            {list.map((r) => (
              <article key={r.id} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-[14px] font-semibold text-text">{r.name}</h3>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" aria-label={`Edit ${r.name}`} onClick={() => openEdit(r)}><Pencil size={13} /></Button>
                    <Button size="icon" variant="ghost" aria-label={`Delete ${r.name}`} onClick={() => void remove(r)}><Trash2 size={13} /></Button>
                  </div>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-[12.5px] leading-relaxed text-text-secondary">{r.responsibilities || 'No responsibilities described.'}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {r.permissions.map((p) => <Badge key={p} tone="accent">{p}</Badge>)}
                  {r.permissions.length === 0 && <span className="text-[11.5px] text-text-subtle">No permissions</span>}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {r.modules.map((m) => <Badge key={m} tone="neutral">{m}</Badge>)}
                </div>
                {r.restrictions && <p className="mt-2.5 border-t border-border pt-2.5 text-[12px] text-text-secondary"><span className="font-medium text-text">Restrictions:</span> {r.restrictions}</p>}
              </article>
            ))}
          </div>

          <section className="card overflow-x-auto p-4">
            <h3 className="text-[13.5px] font-semibold text-text">Permission matrix</h3>
            <table className="mt-3 w-full min-w-[560px] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-border text-text-subtle">
                  <th className="py-2 pr-3 font-medium">Permission</th>
                  {list.map((r) => <th key={r.id} className="px-2 py-2 text-center font-medium">{r.name}</th>)}
                </tr>
              </thead>
              <tbody>
                {permissions.map((p) => (
                  <tr key={p} className="border-b border-border/60 last:border-0">
                    <td className="py-2 pr-3 text-text">{p}</td>
                    {list.map((r) => (
                      <td key={r.id} className="px-2 py-2 text-center">
                        {r.permissions.includes(p) ? <Check size={14} className="inline text-[var(--success)]" /> : <span className="text-text-subtle">—</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add role' : `Edit role — ${form.name || 'role'}`} size="lg"
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" loading={busy} onClick={() => void save()}>Save role</Button></>}>
        <div className="space-y-4">
          <Field label="Role name"><Input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Clinic Receptionist" /></Field>
          <Field label="Responsibilities"><Textarea value={form.responsibilities} onChange={(e) => setForm({ ...form, responsibilities: e.target.value })} placeholder="What this role is responsible for…" /></Field>
          <div>
            <p className="mb-2 text-[12.5px] font-medium text-text">Permissions</p>
            <div className="flex flex-wrap gap-2">
              {permissions.map((p) => (
                <label key={p} className="flex cursor-pointer items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-[12px] text-text-secondary has-[:checked]:border-[var(--accent-border)] has-[:checked]:bg-[var(--accent-soft)] has-[:checked]:text-[var(--accent-text)]">
                  <input type="checkbox" checked={form.permissions.includes(p)} onChange={() => toggle('permissions', p)} className="h-3.5 w-3.5 accent-[var(--accent)]" /> {p}
                </label>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-[12.5px] font-medium text-text">Modules they can access</p>
            <div className="flex flex-wrap gap-2">
              {modules.map((m) => (
                <label key={m} className="flex cursor-pointer items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-[12px] text-text-secondary has-[:checked]:border-[var(--accent-border)] has-[:checked]:bg-[var(--accent-soft)] has-[:checked]:text-[var(--accent-text)]">
                  <input type="checkbox" checked={form.modules.includes(m)} onChange={() => toggle('modules', m)} className="h-3.5 w-3.5 accent-[var(--accent)]" /> {m}
                </label>
              ))}
            </div>
          </div>
          <Field label="Restrictions"><Textarea value={form.restrictions} onChange={(e) => setForm({ ...form, restrictions: e.target.value })} placeholder="Limits that apply to this role…" /></Field>
          {error && <p className="rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{error}</p>}
        </div>
      </Modal>
    </div>
  )
}
