import { Database, Filter, Search, Upload } from 'lucide-react'
import { useMemo, useState } from 'react'
import { PageBody, PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/common/Button'
import { Badge } from '@/components/common/Badge'
import { Panel } from '@/components/common/Card'
import { EmptyState } from '@/components/common/States'
import { Input, Select } from '@/components/common/Form'
import { DatasetDetailDialog } from '@/components/datasets/DatasetDetailDialog'
import { DatasetTable } from '@/components/datasets/DatasetTable'
import { UploadDropzone } from '@/components/datasets/UploadDropzone'
import { useProjects } from '@/context/ProjectContext'
import { useAsync } from '@/hooks/useAsync'
import { deleteDataset, listDatasets } from '@/services/projects'
import type { Dataset, DatasetKind } from '@/types'
import { kindLabel } from '@/utils/dataset'

type KindFilter = 'all' | DatasetKind

const KIND_FILTERS: { id: KindFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'vector', label: 'Vector' },
  { id: 'raster', label: 'Raster' },
  { id: 'tabular', label: 'Tabular' },
  { id: 'image', label: 'Imagery' },
  { id: 'track', label: 'Tracks' },
]

export function DataExplorerPage() {
  const { activeProject, projects } = useProjects()
  const projectId = activeProject?.id ?? null

  const datasets = useAsync(() => listDatasets(projectId ?? undefined), [projectId])
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<KindFilter>('all')
  const [status, setStatus] = useState('all')
  const [selected, setSelected] = useState<Dataset | null>(null)
  const [uploadOpen, setUploadOpen] = useState(true)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (datasets.data ?? []).filter((d) => {
      if (q && !d.name.toLowerCase().includes(q) && !d.crs.toLowerCase().includes(q)) {
        return false
      }
      if (kind !== 'all' && d.kind !== kind) return false
      if (status !== 'all' && d.status !== status) return false
      return true
    })
  }, [datasets.data, query, kind, status])

  const allDatasets = datasets.data ?? []
  const totals = {
    count: allDatasets.length,
    ready: allDatasets.filter((d) => d.status === 'ready').length,
    processing: allDatasets.filter((d) => d.status === 'processing' || d.status === 'uploading').length,
    failed: allDatasets.filter((d) => d.status === 'failed').length,
  }

  if (projects.length === 0) {
    return (
      <>
        <PageHeader
          title="Data Explorer"
          description="Upload, validate and inspect every geographic dataset in your workspace."
        />
        <PageBody>
          <EmptyState
            icon={Database}
            title="Create a project first"
            description="Datasets are stored inside projects. Create a project to begin uploading data."
          />
        </PageBody>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Data Explorer"
        description={
          activeProject
            ? `Managing ${totals.count} datasets in “${activeProject.name}”. Upload files, validate CRS, inspect metadata and preview attributes.`
            : 'Upload, validate and inspect geographic datasets.'
        }
        actions={
          <Button
            variant="primary"
            icon={<Upload size={14} />}
            onClick={() => setUploadOpen((v) => !v)}
          >
            {uploadOpen ? 'Hide upload' : 'Upload dataset'}
          </Button>
        }
      />

      <PageBody className="space-y-5">
        {uploadOpen && (
          <Panel
            title="Upload geographic data"
            description="Files are validated for format, coordinate system and geometry before they become available to analyses."
            actions={
              <Badge tone="neutral">
                {activeProject ? activeProject.name : 'No project selected'}
              </Badge>
            }
          >
            <UploadDropzone
              projectId={projectId ?? ''}
              onUploaded={() => datasets.refetch()}
            />
          </Panel>
        )}

        <Panel padded={false}>
          <div className="flex flex-wrap items-center gap-2.5 border-b border-border px-4 py-3">
            <div className="relative min-w-56 flex-1">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-subtle"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name or CRS…"
                className="pl-8.5"
                aria-label="Search datasets"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-border bg-surface-2 p-1">
              <Filter size={13} className="ml-1.5 text-text-subtle" />
              {KIND_FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  onClick={() => setKind(filter.id)}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors ${
                    kind === filter.id
                      ? 'bg-surface text-text shadow-[var(--shadow-sm)]'
                      : 'text-text-secondary hover:text-text'
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-9 w-40"
              aria-label="Filter by status"
            >
              <option value="all">All statuses</option>
              <option value="ready">Ready</option>
              <option value="processing">Processing</option>
              <option value="failed">Failed</option>
            </Select>

            <div className="ml-auto hidden items-center gap-3 text-[11.5px] text-text-subtle sm:flex">
              <span>{totals.ready} ready</span>
              <span>{totals.processing} processing</span>
              <span className="text-[var(--danger)]">{totals.failed} failed</span>
            </div>
          </div>

          <DatasetTable
            datasets={filtered}
            loading={datasets.loading}
            error={datasets.error}
            onRetry={datasets.refetch}
            onSelect={setSelected}
            onDelete={(dataset) => {
              void deleteDataset(dataset.id).then(() => {
                datasets.refetch()
              })
            }}
            selectedId={selected?.id}
          />

          {filtered.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-2 px-4 py-2.5 text-[11.5px] text-text-subtle">
              <span>
                Showing {filtered.length} of {totals.count} datasets ·{' '}
                {kind === 'all' ? 'all types' : kindLabel(kind as DatasetKind)}
              </span>
              <span>Metadata served by GET /api/datasets</span>
            </div>
          )}
        </Panel>
      </PageBody>

      <DatasetDetailDialog
        dataset={selected}
        onClose={() => setSelected(null)}
        onDelete={(dataset) => {
          void deleteDataset(dataset.id).then(() => datasets.refetch())
        }}
      />
    </>
  )
}
