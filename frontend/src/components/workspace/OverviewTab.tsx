import { Archive, ArchiveRestore, CheckCircle2, History, Save } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/common/Button'
import { Field, Input, Select, Textarea } from '@/components/common/Form'
import { Progress } from '@/components/common/Progress'
import { ProjectStatusBadge } from '@/components/common/Badges'
import { archiveProject, fetchAuditLog, restoreProject, updateProject, type ProjectInput } from '@/services/api'
import type { Project, ProjectStatus } from '@/types'
import { ApiError } from '@/services/client'
import { formatDateTime } from '@/utils/format'

const FIELDS: { key: keyof ProjectInput; label: string; hint?: string }[] = [
  { key: 'description', label: 'Description' },
  { key: 'problemStatement', label: 'Problem statement' },
  { key: 'targetAudience', label: 'Target audience' },
  { key: 'objectives', label: 'Objectives' },
  { key: 'expectedOutcomes', label: 'Expected outcomes' },
  { key: 'techPreferences', label: 'Technology preferences', hint: 'Optional' },
  { key: 'constraints', label: 'Constraints' },
]

export function OverviewTab({ project, onChanged }: { project: Project; onChanged: () => void }) {
  const [form, setForm] = useState<ProjectInput>({ name: project.name, description: project.description, problemStatement: project.problemStatement, targetAudience: project.targetAudience, objectives: project.objectives, expectedOutcomes: project.expectedOutcomes, techPreferences: project.techPreferences, constraints: project.constraints })
  const [status, setStatus] = useState<ProjectStatus>(project.status)
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [audit, setAudit] = useState<Awaited<ReturnType<typeof fetchAuditLog>>>([])

  useEffect(() => {
    setForm({ name: project.name, description: project.description, problemStatement: project.problemStatement, targetAudience: project.targetAudience, objectives: project.objectives, expectedOutcomes: project.expectedOutcomes, techPreferences: project.techPreferences, constraints: project.constraints })
    setStatus(project.status)
  }, [project])

  useEffect(() => { fetchAuditLog(project.id).then(setAudit).catch(() => setAudit([])) }, [project.id, project.updatedAt])

  async function save() {
    setBusy(true); setMsg(null)
    try { await updateProject(project.id, { ...form, status }); setMsg({ kind: 'ok', text: 'Project brief updated.' }); onChanged() }
    catch (e) { setMsg({ kind: 'err', text: e instanceof ApiError ? e.message : 'Could not save.' }) }
    finally { setBusy(false) }
  }

  async function toggleArchive() {
    try {
      if (project.status === 'archived') await restoreProject(project.id)
      else await archiveProject(project.id)
      onChanged()
    } catch (e) { setMsg({ kind: 'err', text: e instanceof ApiError ? e.message : 'Action failed.' }) }
  }

  const c = project.counts

  return (
    <div className="space-y-5">
      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-semibold text-text">Completion</h3>
            <p className="mt-0.5 text-[12px] text-text-subtle">{Math.round(project.progress)}% of the requirement inventory is confirmed</p>
          </div>
          <ProjectStatusBadge status={project.status} />
        </div>
        <Progress value={project.progress} className="mt-3" />
        <dl className="mt-4 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
          {[
            ['Confirmed requirements', c.confirmedRequirements],
            ['Open questions', c.openQuestions],
            ['Functional / Non-functional', `${c.functionalRequirements} / ${c.nonFunctionalRequirements}`],
            ['Roles · Entities · Rules', `${c.roles} · ${c.entities} · ${c.businessRules}`],
          ].map(([label, value]) => (
            <div key={label as string} className="rounded-md bg-surface-2 px-3 py-3">
              <dt className="text-[11px] uppercase tracking-wide text-text-subtle">{label}</dt>
              <dd className="mono-num mt-1 text-[16px] font-semibold text-text">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="card p-5">
        <div className="flex items-center justify-between">
          <h3 className="text-[14px] font-semibold text-text">Project brief</h3>
          <Button variant="ghost" size="sm" icon={project.status === 'archived' ? <ArchiveRestore size={13} /> : <Archive size={13} />} onClick={() => void toggleArchive()}>
            {project.status === 'archived' ? 'Restore project' : 'Archive project'}
          </Button>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Project name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)}>
              <option value="draft">Draft</option>
              <option value="active">Active</option>
              <option value="in_review">In review</option>
              <option value="approved">Approved</option>
              <option value="archived">Archived</option>
            </Select>
          </Field>
          {FIELDS.map((f) => (
            <Field key={f.key} label={f.label} hint={f.hint} className={f.key === 'description' ? 'sm:col-span-2' : undefined}>
              <Textarea value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
            </Field>
          ))}
        </div>
        {msg && <p className={`mt-4 rounded-md px-3 py-2 text-[12.5px] ${msg.kind === 'ok' ? 'bg-[var(--success-soft)] text-[var(--success)]' : 'bg-[var(--danger-soft)] text-[var(--danger)]'}`}>{msg.text}</p>}
        <div className="mt-4 flex justify-end">
          <Button variant="primary" icon={<Save size={14} />} loading={busy} onClick={() => void save()}>Save brief</Button>
        </div>
      </section>

      <section className="card p-5">
        <h3 className="flex items-center gap-2 text-[14px] font-semibold text-text"><History size={15} className="text-[var(--accent-text)]" /> Activity log</h3>
        <div className="mt-3 space-y-2.5">
          {audit.length === 0 && <p className="py-4 text-center text-[12.5px] text-text-subtle">No recorded activity yet.</p>}
          {audit.slice(0, 20).map((a) => (
            <div key={a.id} className="flex gap-2.5 text-[12.5px]">
              <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-text-subtle" />
              <div className="min-w-0">
                <p className="text-text-secondary">{a.summary} <span className="text-text-subtle">— {a.userName}</span></p>
                <p className="text-[11px] text-text-subtle">{formatDateTime(a.createdAt)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
