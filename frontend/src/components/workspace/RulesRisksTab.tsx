import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Field, Input, Select, Textarea } from '@/components/common/Form'
import { Modal } from '@/components/common/Modal'
import { Skeleton } from '@/components/common/Spinner'
import { EmptyState, ErrorState } from '@/components/common/States'
import { PriorityBadge, RequirementStatusBadge } from '@/components/common/Badges'
import { useAsync } from '@/hooks/useAsync'
import {
  PRIORITIES, REQ_STATUSES, createAssumption, createRisk, createRule, deleteAssumption, deleteRisk, deleteRule,
  fetchRisks, listRules, updateAssumption, updateRisk, updateRule,
} from '@/services/api'
import type { Assumption, BusinessRule, Priority, RequirementStatus, Risk, RuleCategory, RiskCategory } from '@/types'
import { ApiError } from '@/services/client'

const RULE_CATS: { value: RuleCategory; label: string }[] = [
  { value: 'validation', label: 'Validation' }, { value: 'authorization', label: 'Authorization' },
  { value: 'data', label: 'Data' }, { value: 'workflow', label: 'Workflow' },
  { value: 'state', label: 'State' }, { value: 'exception', label: 'Exception' }, { value: 'integrity', label: 'Integrity' },
]

type RuleForm = Omit<BusinessRule, 'id' | 'code' | 'createdAt' | 'updatedAt'>
const RULE_EMPTY: RuleForm = { category: 'validation', title: '', description: '', enforcement: '', priority: 'medium', status: 'draft' }

export function RulesTab({ projectId, onChanged }: { projectId: string; onChanged: () => void }) {
  const { data, loading, error, refetch } = useAsync(() => listRules(projectId), [projectId])
  const [editing, setEditing] = useState<BusinessRule | 'new' | null>(null)
  const [form, setForm] = useState<RuleForm>(RULE_EMPTY)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  function open(r?: BusinessRule) {
    setErr(null)
    if (!r) { setForm(RULE_EMPTY); setEditing('new') }
    else { setForm({ category: r.category, title: r.title, description: r.description, enforcement: r.enforcement, priority: r.priority, status: r.status }); setEditing(r) }
  }
  async function save() {
    setBusy(true); setErr(null)
    try {
      if (editing === 'new') await createRule(projectId, form)
      else if (editing) await updateRule(projectId, editing.id, form)
      setEditing(null); refetch(); onChanged()
    } catch (e) { setErr(e instanceof ApiError ? e.message : 'Save failed.') }
    finally { setBusy(false) }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="max-w-2xl text-[12.5px] text-text-secondary">Business rules the system must enforce — validation, authorization, state transitions, integrity, and exception handling.</p>
        <Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={() => open()}>Add rule</Button>
      </div>
      {loading && <Skeleton className="h-40" />}
      {error && <div className="card"><ErrorState description={error} onRetry={refetch} /></div>}
      {!loading && !error && (data?.length === 0 ? (
        <div className="card"><EmptyState title="No business rules" description="Capture the rules of the domain: who can do what, what must always hold, and what happens on violation." action={<Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={() => open()}>Add rule</Button>} /></div>
      ) : (
        <div className="space-y-2.5">
          {(data ?? []).map((r) => (
            <article key={r.id} className="card flex gap-3 p-4">
              <span className="mono-num mt-0.5 shrink-0 text-[11.5px] text-text-subtle">{r.code}</span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[13.5px] font-semibold text-text">{r.title}</h3>
                  <Badge tone="neutral">{r.category}</Badge><RequirementStatusBadge status={r.status} /><PriorityBadge value={r.priority} />
                </div>
                <p className="mt-1 text-[12.5px] leading-relaxed text-text-secondary">{r.description}</p>
                {r.enforcement && <p className="mt-1 text-[12px] text-text-subtle">Enforcement: {r.enforcement}</p>}
              </div>
              <div className="flex shrink-0 gap-1">
                <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => open(r)}><Pencil size={13} /></Button>
                <Button size="icon" variant="ghost" aria-label="Delete" onClick={async () => { if (window.confirm(`Delete ${r.code}?`)) { await deleteRule(projectId, r.id); refetch(); onChanged() } }}><Trash2 size={13} /></Button>
              </div>
            </article>
          ))}
        </div>
      ))}
      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add business rule' : 'Edit business rule'} size="lg"
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" loading={busy} onClick={() => void save()}>Save rule</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category"><Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as RuleCategory })}>{RULE_CATS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Select></Field>
          <Field label="Priority"><Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}>{PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}</Select></Field>
          <Field label="Title" className="sm:col-span-2"><Input autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <Field label="Description" className="sm:col-span-2"><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <Field label="Enforcement" className="sm:col-span-2"><Input value={form.enforcement} onChange={(e) => setForm({ ...form, enforcement: e.target.value })} placeholder="How/where it is enforced (e.g. server-side on save)" /></Field>
          <Field label="Status"><Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as RequirementStatus })}>{REQ_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</Select></Field>
          {err && <p className="sm:col-span-2 rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{err}</p>}
        </div>
      </Modal>
    </div>
  )
}

// ── Risks & assumptions ────────────────────────────────────────────────

type RiskForm = Omit<Risk, 'id' | 'code' | 'createdAt' | 'updatedAt'>
const RISK_EMPTY: RiskForm = { category: 'technical', title: '', description: '', severity: 'medium', likelihood: 'medium', mitigation: '', owner: '', status: 'open' }

export function RisksTab({ projectId, onChanged }: { projectId: string; onChanged: () => void }) {
  const { data, loading, error, refetch } = useAsync(() => fetchRisks(projectId), [projectId])
  const [editingRisk, setEditingRisk] = useState<Risk | 'new' | null>(null)
  const [riskForm, setRiskForm] = useState<RiskForm>(RISK_EMPTY)
  const [editingAsm, setEditingAsm] = useState<Assumption | 'new' | null>(null)
  const [asmForm, setAsmForm] = useState<{ statement: string; rationale: string; status: Assumption['status'] }>({ statement: '', rationale: '', status: 'unverified' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  function openRisk(r?: Risk) {
    setErr(null)
    if (!r) { setRiskForm(RISK_EMPTY); setEditingRisk('new') }
    else { setRiskForm({ category: r.category, title: r.title, description: r.description, severity: r.severity, likelihood: r.likelihood, mitigation: r.mitigation, owner: r.owner, status: r.status }); setEditingRisk(r) }
  }
  function openAsm(a?: Assumption) {
    setErr(null)
    if (!a) { setAsmForm({ statement: '', rationale: '', status: 'unverified' }); setEditingAsm('new') }
    else { setAsmForm({ statement: a.statement, rationale: a.rationale, status: a.status }); setEditingAsm(a) }
  }
  async function saveRisk() {
    setBusy(true); setErr(null)
    try {
      if (editingRisk === 'new') await createRisk(projectId, riskForm)
      else if (editingRisk) await updateRisk(projectId, editingRisk.id, riskForm)
      setEditingRisk(null); refetch(); onChanged()
    } catch (e) { setErr(e instanceof ApiError ? e.message : 'Save failed.') }
    finally { setBusy(false) }
  }
  async function saveAsm() {
    setBusy(true); setErr(null)
    try {
      if (editingAsm === 'new') await createAssumption(projectId, asmForm)
      else if (editingAsm) await updateAssumption(projectId, editingAsm.id, asmForm)
      setEditingAsm(null); refetch(); onChanged()
    } catch (e) { setErr(e instanceof ApiError ? e.message : 'Save failed.') }
    finally { setBusy(false) }
  }

  if (loading) return <Skeleton className="h-40" />
  if (error) return <div className="card"><ErrorState description={error} onRetry={refetch} /></div>

  return (
    <div className="space-y-6">
      <section>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-semibold text-text">Risks & dependencies</h3>
            <p className="mt-0.5 text-[12px] text-text-subtle">What could go wrong, how severe/likely it is, and the mitigation plan.</p>
          </div>
          <Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={() => openRisk()}>Add risk</Button>
        </div>
        {(data?.risks.length ?? 0) === 0 ? (
          <div className="card mt-3"><EmptyState compact title="No risks recorded" description="Dependency failures, integration unknowns, and delivery threats belong here." /></div>
        ) : (
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {(data?.risks ?? []).map((r) => (
              <article key={r.id} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-[13.5px] font-semibold text-text">{r.code} · {r.title} <Badge tone="neutral">{r.category}</Badge>
                      <Badge tone={r.status === 'open' ? 'warning' : r.status === 'mitigated' ? 'accent' : 'success'}>{r.status}</Badge></p>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-text-secondary">{r.description}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => openRisk(r)}><Pencil size={13} /></Button>
                    <Button size="icon" variant="ghost" aria-label="Delete" onClick={async () => { if (window.confirm(`Delete ${r.code}?`)) { await deleteRisk(projectId, r.id); refetch(); onChanged() } }}><Trash2 size={13} /></Button>
                  </div>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11.5px] text-text-secondary">
                  <span>Severity</span><PriorityBadge value={r.severity} /><span>Likelihood</span><PriorityBadge value={r.likelihood} />
                  {r.owner && <span>Owner: <span className="font-medium text-text">{r.owner}</span></span>}
                </div>
                {r.mitigation && <p className="mt-2 border-t border-border pt-2.5 text-[12px] text-text-secondary"><span className="font-medium text-text">Mitigation:</span> {r.mitigation}</p>}
              </article>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-semibold text-text">Assumptions</h3>
            <p className="mt-0.5 text-[12px] text-text-subtle">Things taken as true for now — tracked until verified or invalidated. Unresolved questions also live in Discovery.</p>
          </div>
          <Button variant="secondary" size="sm" icon={<Plus size={13} />} onClick={() => openAsm()}>Add assumption</Button>
        </div>
        <div className="mt-3 space-y-2.5">
          {(data?.assumptions.length ?? 0) === 0 && <div className="card"><EmptyState compact title="No assumptions" description="Record assumptions explicitly so reviewers can challenge them." /></div>}
          {(data?.assumptions ?? []).map((a) => (
            <article key={a.id} className="card flex gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-text">{a.statement}</p>
                {a.rationale && <p className="mt-0.5 text-[12px] text-text-secondary">{a.rationale}</p>}
                <div className="mt-1.5"><Badge tone={a.status === 'verified' ? 'success' : a.status === 'invalidated' ? 'danger' : 'warning'}>{a.status}</Badge></div>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => openAsm(a)}><Pencil size={13} /></Button>
                <Button size="icon" variant="ghost" aria-label="Delete" onClick={async () => { if (window.confirm('Delete this assumption?')) { await deleteAssumption(projectId, a.id); refetch(); onChanged() } }}><Trash2 size={13} /></Button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <Modal open={editingRisk !== null} onClose={() => setEditingRisk(null)} title={editingRisk === 'new' ? 'Add risk' : 'Edit risk'} size="lg"
        footer={<><Button variant="ghost" onClick={() => setEditingRisk(null)}>Cancel</Button><Button variant="primary" loading={busy} onClick={() => void saveRisk()}>Save risk</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category"><Select value={riskForm.category} onChange={(e) => setRiskForm({ ...riskForm, category: e.target.value as RiskCategory })}><option value="technical">Technical</option><option value="business">Business</option><option value="dependency">Dependency</option><option value="integration">Integration</option></Select></Field>
          <Field label="Status"><Select value={riskForm.status} onChange={(e) => setRiskForm({ ...riskForm, status: e.target.value as Risk['status'] })}><option value="open">Open</option><option value="mitigated">Mitigated</option><option value="accepted">Accepted</option><option value="closed">Closed</option></Select></Field>
          <Field label="Title" className="sm:col-span-2"><Input autoFocus value={riskForm.title} onChange={(e) => setRiskForm({ ...riskForm, title: e.target.value })} /></Field>
          <Field label="Description" className="sm:col-span-2"><Textarea value={riskForm.description} onChange={(e) => setRiskForm({ ...riskForm, description: e.target.value })} /></Field>
          <Field label="Severity"><Select value={riskForm.severity} onChange={(e) => setRiskForm({ ...riskForm, severity: e.target.value as Priority })}>{PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}</Select></Field>
          <Field label="Likelihood"><Select value={riskForm.likelihood} onChange={(e) => setRiskForm({ ...riskForm, likelihood: e.target.value as Priority })}>{PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}</Select></Field>
          <Field label="Owner"><Input value={riskForm.owner} onChange={(e) => setRiskForm({ ...riskForm, owner: e.target.value })} /></Field>
          <Field label="Mitigation" className="sm:col-span-2"><Textarea value={riskForm.mitigation} onChange={(e) => setRiskForm({ ...riskForm, mitigation: e.target.value })} /></Field>
          {err && <p className="sm:col-span-2 rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{err}</p>}
        </div>
      </Modal>

      <Modal open={editingAsm !== null} onClose={() => setEditingAsm(null)} title={editingAsm === 'new' ? 'Add assumption' : 'Edit assumption'}
        footer={<><Button variant="ghost" onClick={() => setEditingAsm(null)}>Cancel</Button><Button variant="primary" loading={busy} onClick={() => void saveAsm()}>Save assumption</Button></>}>
        <div className="space-y-4">
          <Field label="Statement"><Textarea autoFocus value={asmForm.statement} onChange={(e) => setAsmForm({ ...asmForm, statement: e.target.value })} /></Field>
          <Field label="Rationale"><Textarea value={asmForm.rationale} onChange={(e) => setAsmForm({ ...asmForm, rationale: e.target.value })} /></Field>
          <Field label="Status"><Select value={asmForm.status} onChange={(e) => setAsmForm({ ...asmForm, status: e.target.value as Assumption['status'] })}><option value="unverified">Unverified</option><option value="verified">Verified</option><option value="invalidated">Invalidated</option></Select></Field>
          {err && <p className="rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{err}</p>}
        </div>
      </Modal>
    </div>
  )
}
