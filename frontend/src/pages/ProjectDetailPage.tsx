import {
  Database,
  FileText,
  MessageSquareText,
  Pencil,
  Plus,
  Upload,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PageBody, PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/common/Button'
import { Badge } from '@/components/common/Badge'
import { Panel } from '@/components/common/Card'
import { Field, Input, Textarea } from '@/components/common/Form'
import { Modal } from '@/components/common/Modal'
import { EmptyState, ErrorState } from '@/components/common/States'
import { LoadingRows, Skeleton } from '@/components/common/Spinner'
import { StatusPill } from '@/components/common/StatusPill'
import { DatasetTable } from '@/components/datasets/DatasetTable'
import { DatasetDetailDialog } from '@/components/datasets/DatasetDetailDialog'
import { UploadDropzone } from '@/components/datasets/UploadDropzone'
import { MapCanvas } from '@/components/maps/MapCanvas'
import { demoLayers } from '@/data/demoLayers'
import { useAsync } from '@/hooks/useAsync'
import { useProjects } from '@/context/ProjectContext'
import { deleteDataset, listDatasets } from '@/services/projects'
import { listAnalyses } from '@/services/analysis'
import { updateProject } from '@/services/projects'
import type { Dataset } from '@/types'
import { formatRelative } from '@/utils/format'

export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { projects, refresh, selectProject } = useProjects()
  const project = projects.find((p) => p.id === id)

  const [uploadOpen, setUploadOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [selectedDataset, setSelectedDataset] = useState<Dataset | null>(null)

  const datasets = useAsync(() => listDatasets(id), [id])
  const analyses = useAsync(() => listAnalyses(id), [id])

  const layerState = demoLayers.map((layer) => ({
    id: layer.id,
    visible: layer.id === 'districts' || layer.id === 'rivers',
    opacity: 1,
  }))

  if (!project && !projects.length) {
    return (
      <PageBody>
        <LoadingRows rows={4} />
      </PageBody>
    )
  }

  if (!project) {
    return (
      <PageBody>
        <ErrorState
          title="Project not found"
          description="This project may have been deleted or the link is incorrect."
          onRetry={refresh}
        />
      </PageBody>
    )
  }

  return (
    <>
      <PageHeader
        breadcrumb="My Projects"
        title={project.name}
        description={project.description}
        actions={
          <>
            <Button variant="secondary" icon={<Pencil size={13} />} onClick={() => setEditOpen(true)}>
              Edit
            </Button>
            <Button variant="secondary" icon={<Upload size={14} />} onClick={() => setUploadOpen(true)}>
              Upload data
            </Button>
            <Button
              variant="primary"
              icon={<MessageSquareText size={14} />}
              onClick={() => {
                selectProject(project.id)
                navigate('/assistant')
              }}
            >
              Create analysis
            </Button>
          </>
        }
      />

      <PageBody className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: 'Datasets', value: project.datasetCount, icon: Database },
            { label: 'Analyses', value: project.analysisCount, icon: FileText },
            { label: 'Reports', value: project.reportCount, icon: FileText },
            { label: 'Updated', value: formatRelative(project.updatedAt), icon: Pencil },
          ].map((stat) => (
            <div key={stat.label} className="card flex items-center gap-3 p-4">
              <span className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-surface-2 text-[var(--accent)]">
                <stat.icon size={16} />
              </span>
              <div>
                <p className="text-[12px] text-text-secondary">{stat.label}</p>
                <p className="text-[17px] font-semibold capitalize text-text">{stat.value}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-5 xl:grid-cols-3">
          <div className="space-y-5 xl:col-span-2">
            <Panel
              title="Dataset collection"
              description={`${datasets.data?.length ?? 0} datasets in this project`}
              padded={false}
              actions={
                <Button size="sm" variant="secondary" icon={<Plus size={13} />} onClick={() => setUploadOpen(true)}>
                  Add dataset
                </Button>
              }
            >
              <DatasetTable
                datasets={datasets.data ?? []}
                loading={datasets.loading}
                error={datasets.error}
                onRetry={datasets.refetch}
                onSelect={setSelectedDataset}
                onDelete={(dataset) => {
                  void deleteDataset(dataset.id).then(() => {
                    datasets.refetch()
                    refresh()
                  })
                }}
                selectedId={selectedDataset?.id}
              />
            </Panel>

            <Panel
              title="Analysis history"
              description="Workflows executed for this project"
              padded={false}
            >
              {analyses.loading ? (
                <div className="p-4">
                  <LoadingRows rows={3} />
                </div>
              ) : (analyses.data ?? []).length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="No analyses yet"
                  description="Ask the assistant a spatial question, review the proposed workflow, then execute it."
                  action={
                    <Button size="sm" variant="primary" onClick={() => navigate('/assistant')}>
                      Open AI assistant
                    </Button>
                  }
                  compact
                />
              ) : (
                <ul className="divide-y divide-[var(--border)]">
                  {(analyses.data ?? []).map((analysis) => (
                    <li key={analysis.id}>
                      <Link
                        to={`/analysis/${analysis.id}`}
                        className="flex flex-wrap items-center gap-3 px-5 py-3.5 hover:bg-surface-2"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium text-text">
                            {analysis.title}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-[11.5px] text-text-subtle">
                            {analysis.description}
                          </p>
                        </div>
                        <span className="text-[11.5px] text-text-subtle">
                          {formatRelative(analysis.createdAt)}
                        </span>
                        <StatusPill status={analysis.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          <div className="space-y-5">
            <Panel
              title="Project map preview"
              description="Sample layers · switch to the map workspace for full controls"
              padded={false}
            >
              <div className="h-[280px] w-full">
                <MapCanvas
                  center={project.center}
                  zoom={project.zoom}
                  baseMapId="light"
                  layers={layerState}
                >
                  <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-md border border-border bg-[var(--map-chrome)] px-2.5 py-1.5 text-[11px] text-text-secondary backdrop-blur">
                    <Badge tone="accent">Sample data</Badge>
                  </div>
                </MapCanvas>
              </div>
              <div className="border-t border-border px-4 py-3">
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full justify-center"
                  onClick={() => {
                    selectProject(project.id)
                    navigate('/map')
                  }}
                >
                  Open map workspace
                </Button>
              </div>
            </Panel>

            <Panel title="Project overview">
              <dl className="space-y-3 text-[12.5px]">
                <div className="flex justify-between gap-3">
                  <dt className="text-text-subtle">Created</dt>
                  <dd className="text-text">{new Date(project.createdAt).toLocaleDateString('en-GB')}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-text-subtle">Status</dt>
                  <dd>
                    <StatusPill status={project.status} />
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-text-subtle">Default extent</dt>
                  <dd className="mono-num text-text-secondary">
                    {project.center[1].toFixed(2)}, {project.center[0].toFixed(2)}
                  </dd>
                </div>
              </dl>
              <p className="mt-3.5 border-t border-border pt-3.5 text-[12.5px] leading-relaxed text-text-secondary">
                {project.description || 'No description provided.'}
              </p>
            </Panel>
          </div>
        </div>
      </PageBody>

      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload datasets"
        description="Add geographic files to this project."
        size="lg"
        footer={
          <Button variant="secondary" onClick={() => setUploadOpen(false)}>
            Done
          </Button>
        }
      >
        <UploadDropzone
          projectId={project.id}
          compact
          onUploaded={() => {
            datasets.refetch()
            refresh()
          }}
        />
      </Modal>

      <EditProjectModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        projectId={project.id}
        initialName={project.name}
        initialDescription={project.description}
        onSaved={refresh}
      />

      <DatasetDetailDialog
        dataset={selectedDataset}
        onClose={() => setSelectedDataset(null)}
        onDelete={(dataset) => {
          void deleteDataset(dataset.id).then(() => {
            datasets.refetch()
            refresh()
          })
        }}
      />
    </>
  )
}

function EditProjectModal({
  open,
  onClose,
  projectId,
  initialName,
  initialDescription,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  projectId: string
  initialName: string
  initialDescription: string
  onSaved: () => void
}) {
  const [name, setName] = useState(initialName)
  const [description, setDescription] = useState(initialDescription)
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    try {
      await updateProject(projectId, { name, description })
      onSaved()
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit project"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" loading={saving} onClick={save}>
            Save changes
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Project name" htmlFor="edit-name">
          <Input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Description" htmlFor="edit-desc">
          <Textarea
            id="edit-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <div className="flex items-center gap-2 text-[11.5px] text-text-subtle">
          <Skeleton className="h-3 w-3 rounded-full" />
          Changes are stored through PATCH /api/projects/:id
        </div>
      </div>
    </Modal>
  )
}
