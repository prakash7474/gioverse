import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/common/Button'
import { Field, Input, Textarea } from '@/components/common/Form'
import { Modal } from '@/components/common/Modal'
import { Progress } from '@/components/common/Progress'
import { createProject, type ProjectInput } from '@/services/api'
import { ApiError } from '@/services/client'

const STEPS = [
  { key: 'name', label: 'Project', description: 'Name and description' },
  { key: 'problem', label: 'Problem', description: 'Problem & audience' },
  { key: 'goals', label: 'Goals', description: 'Objectives & outcomes' },
  { key: 'context', label: 'Context', description: 'Tech & constraints' },
] as const

type StepKey = (typeof STEPS)[number]['key']

const EMPTY: ProjectInput = {
  name: '', description: '', problemStatement: '', targetAudience: '',
  objectives: '', expectedOutcomes: '', techPreferences: '', constraints: '',
}

export function CreateProjectModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const [data, setData] = useState<ProjectInput>(EMPTY)
  const [step, setStep] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const set = (k: keyof ProjectInput) => (e: { target: { value: string } }) =>
    setData((d) => ({ ...d, [k]: e.target.value }))

  const canNext = step === 0 ? data.name.trim().length >= 3 : true

  async function submit() {
    setBusy(true); setError(null)
    try {
      const project = await createProject(data)
      onClose(); setData(EMPTY); setStep(0)
      navigate(`/projects/${project.id}?tab=discovery`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create the project.')
    } finally { setBusy(false) }
  }

  const key: StepKey = STEPS[step].key

  return (
    <Modal
      open={open} onClose={onClose} title="New project" size="lg"
      description="Capture the initial brief — AI discovery will ask about anything still missing."
      footer={
        <>
          <span className="mr-auto text-[12px] text-text-subtle">Step {step + 1} of {STEPS.length} · {STEPS[step].label}</span>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          {step > 0 && <Button variant="secondary" onClick={() => setStep(step - 1)}>Back</Button>}
          {step < STEPS.length - 1
            ? <Button variant="primary" disabled={!canNext} onClick={() => setStep(step + 1)}>Continue</Button>
            : <Button variant="primary" loading={busy} onClick={() => void submit()}>Create project</Button>}
        </>
      }
    >
      <div className="mb-5"><Progress value={((step + 1) / STEPS.length) * 100} /></div>
      <form onSubmit={(e) => { e.preventDefault(); if (step === STEPS.length - 1) void submit() }} className="space-y-4">
        {key === 'name' && (
          <>
            <Field label="Project name"><Input autoFocus value={data.name} onChange={set('name')} placeholder="e.g. MediBook — Clinic Appointment Platform" /></Field>
            <Field label="Description" hint="What is being built?"><Textarea value={data.description} onChange={set('description')} placeholder="Describe the product in a few sentences…" /></Field>
          </>
        )}
        {key === 'problem' && (
          <>
            <Field label="Problem statement"><Textarea autoFocus value={data.problemStatement} onChange={set('problemStatement')} placeholder="What pain does this solve, and for whom?" /></Field>
            <Field label="Target audience"><Textarea value={data.targetAudience} onChange={set('targetAudience')} placeholder="Primary user groups and their context…" /></Field>
          </>
        )}
        {key === 'goals' && (
          <>
            <Field label="Objectives"><Textarea autoFocus value={data.objectives} onChange={set('objectives')} placeholder="Measurable goals the project must achieve…" /></Field>
            <Field label="Expected outcomes"><Textarea value={data.expectedOutcomes} onChange={set('expectedOutcomes')} placeholder="What success looks like after launch…" /></Field>
          </>
        )}
        {key === 'context' && (
          <>
            <Field label="Technology preferences" hint="Optional"><Textarea autoFocus value={data.techPreferences} onChange={set('techPreferences')} placeholder="Preferred stack, platforms, integrations…" /></Field>
            <Field label="Constraints"><Textarea value={data.constraints} onChange={set('constraints')} placeholder="Budget, timeline, compliance, team constraints…" /></Field>
          </>
        )}
        {error && <p className="rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]" role="alert">{error}</p>}
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}
