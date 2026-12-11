import { FolderPlus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createProject } from '@/services/projects'
import { useProjects } from '@/context/ProjectContext'
import { Button } from '@/components/common/Button'
import { Field, Input, Textarea } from '@/components/common/Form'
import { Modal } from '@/components/common/Modal'

interface CreateProjectModalProps {
  open: boolean
  onClose: () => void
}

export function CreateProjectModal({ open, onClose }: CreateProjectModalProps) {
  const navigate = useNavigate()
  const { refresh, selectProject } = useProjects()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const reset = () => {
    setName('')
    setDescription('')
    setError(null)
    setSaving(false)
  }

  const submit = async () => {
    if (!name.trim()) {
      setError('Project name is required.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const project = await createProject({
        name: name.trim(),
        description: description.trim(),
      })
      await refresh()
      selectProject(project.id)
      reset()
      onClose()
      navigate(`/projects/${project.id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the project')
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        reset()
        onClose()
      }}
      title="Create new project"
      description="Projects group datasets, analyses, maps and reports together."
      footer={
        <>
          <Button
            variant="ghost"
            onClick={() => {
              reset()
              onClose()
            }}
          >
            Cancel
          </Button>
          <Button variant="primary" loading={saving} onClick={submit}>
            Create project
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Project name" htmlFor="project-name" error={error ?? undefined}>
          <Input
            id="project-name"
            value={name}
            autoFocus
            placeholder="e.g. Western Ghats land cover study"
            onChange={(e) => {
              setName(e.target.value)
              setError(null)
            }}
            invalid={!!error}
          />
        </Field>

        <Field
          label="Description"
          htmlFor="project-desc"
          hint="Optional"
        >
          <Textarea
            id="project-desc"
            value={description}
            placeholder="What question is this project trying to answer?"
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>

        <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-2 px-3.5 py-3">
          <FolderPlus size={15} className="mt-0.5 shrink-0 text-text-subtle" />
          <p className="text-[12px] leading-relaxed text-text-secondary">
            After creation you will land in the project workspace, where you can
            upload datasets, ask the assistant to plan an analysis, and open the
            results on the map.
          </p>
        </div>
      </div>
    </Modal>
  )
}
