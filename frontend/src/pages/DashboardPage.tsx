import {
  Activity,
  ArrowRight,
  BarChart3,
  Database,
  FileText,
  FolderKanban,
  Map as MapIcon,
  MessageSquareText,
  Plus,
  Upload,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { JobStatusList } from '@/components/dashboard/JobStatusList'
import { ProjectCard } from '@/components/dashboard/ProjectCard'
import { StatCard } from '@/components/dashboard/StatCard'
import { TrendAreaChart } from '@/components/charts/TrendAreaChart'
import { PageBody, PageHeader } from '@/components/layout/PageHeader'
import { CreateProjectModal } from '@/components/projects/CreateProjectModal'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Panel } from '@/components/common/Card'
import { EmptyState } from '@/components/common/States'
import { LoadingRows } from '@/components/common/Spinner'
import { StatusPill } from '@/components/common/StatusPill'
import { useAsync } from '@/hooks/useAsync'
import { useProjects } from '@/context/ProjectContext'
import { listAnalyses } from '@/services/analysis'
import { listJobs, suggestedQueries } from '@/services/assistant'
import { listDatasets } from '@/services/projects'
import { formatBytes, formatDate, formatRelative } from '@/utils/format'

const usageSeries = [
  { label: 'Mon', value: 4 },
  { label: 'Tue', value: 7 },
  { label: 'Wed', value: 5 },
  { label: 'Thu', value: 11 },
  { label: 'Fri', value: 9 },
  { label: 'Sat', value: 3 },
  { label: 'Sun', value: 6 },
]

export function DashboardPage() {
  const navigate = useNavigate()
  const { projects, loading: projectsLoading } = useProjects()
  const [createOpen, setCreateOpen] = useState(false)

  const datasets = useAsync(() => listDatasets(), [])
  const analyses = useAsync(() => listAnalyses(), [])
  const jobs = useAsync(() => listJobs(), [])

  const readyDatasets = (datasets.data ?? []).filter((d) => d.status === 'ready')
  const storage = readyDatasets.reduce((sum, d) => sum + d.sizeBytes, 0)
  const runningJobs = (jobs.data ?? []).filter((j) => j.status === 'running')
  const completedAnalyses = (analyses.data ?? []).filter((a) => a.status === 'completed')
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <>
      <PageHeader
        title={`${greeting}, Arun`}
        description="Track your geospatial projects, datasets and analyses. Ask the assistant to turn a question into a mapped result."
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/assistant')} icon={<MessageSquareText size={14} />}>
              Open AI assistant
            </Button>
            <Button variant="primary" onClick={() => setCreateOpen(true)} icon={<Plus size={15} />}>
              Create new project
            </Button>
          </>
        }
      />

      <PageBody className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Datasets stored"
            value={datasets.loading ? '—' : String(readyDatasets.length)}
            icon={Database}
            hint={datasets.loading ? 'Loading' : `${formatBytes(storage)} used`}
          />
          <StatCard
            label="Analyses completed"
            value={analyses.loading ? '—' : String(completedAnalyses.length)}
            icon={BarChart3}
            hint={`${analyses.data?.length ?? 0} total in workspace`}
          />
          <StatCard
            label="Active jobs"
            value={String(runningJobs.length)}
            icon={Activity}
            hint={
              runningJobs.length > 0
                ? `${runningJobs[0].progress}% · ${runningJobs[0].name.slice(0, 28)}…`
                : 'All queues idle'
            }
          />
          <StatCard
            label="Reports generated"
            value={String(projects.reduce((sum, p) => sum + p.reportCount, 0))}
            icon={FileText}
            hint="PDF · CSV · GeoJSON exports"
          />
        </div>

        <div className="grid gap-5 xl:grid-cols-3">
          <div className="space-y-5 xl:col-span-2">
            <Panel
              title="Recent projects"
              description="Continue where you left off"
              actions={
                <Link
                  to="/projects"
                  className="flex items-center gap-1 text-[12.5px] font-medium text-[var(--accent-text)] hover:underline"
                >
                  View all <ArrowRight size={13} />
                </Link>
              }
            >
              {projectsLoading ? (
                <LoadingRows rows={2} />
              ) : projects.length === 0 ? (
                <EmptyState
                  icon={FolderKanban}
                  title="No projects yet"
                  description="Create your first project to start uploading geographic data."
                  action={
                    <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
                      Create project
                    </Button>
                  }
                  compact
                />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {projects.slice(0, 4).map((project) => (
                    <ProjectCard key={project.id} project={project} />
                  ))}
                </div>
              )}
            </Panel>

            <div className="grid gap-5 lg:grid-cols-2">
              <Panel
                title="Recent analyses"
                description="Latest spatial workflows"
                actions={
                  <Link
                    to="/reports"
                    className="flex items-center gap-1 text-[12.5px] font-medium text-[var(--accent-text)] hover:underline"
                  >
                    All <ArrowRight size={13} />
                  </Link>
                }
              >
                {analyses.loading ? (
                  <LoadingRows rows={3} />
                ) : (
                  <ul className="divide-y divide-[var(--border)]">
                    {(analyses.data ?? []).slice(0, 4).map((analysis) => (
                      <li key={analysis.id}>
                        <Link
                          to={`/analysis/${analysis.id}`}
                          className="flex items-center gap-3 py-3 first:pt-0 last:pb-0 hover:opacity-80"
                        >
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-border bg-surface-2 text-text-subtle">
                            <MapIcon size={14} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[12.5px] font-medium text-text">
                              {analysis.title}
                            </p>
                            <p className="text-[11px] text-text-subtle">
                              {formatRelative(analysis.createdAt)}
                            </p>
                          </div>
                          <StatusPill status={analysis.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>

              <Panel
                title="Activity"
                description="Analyses executed this week"
                actions={<Badge tone="neutral">{usageSeries.reduce((s, d) => s + d.value, 0)} runs</Badge>}
              >
                <TrendAreaChart data={usageSeries} height={190} />
              </Panel>
            </div>
          </div>

          <div className="space-y-5">
            <Panel
              title="Ask the GIS assistant"
              description="Turn a question into a mapped workflow"
            >
              <Button
                variant="primary"
                className="w-full justify-center"
                icon={<MessageSquareText size={14} />}
                onClick={() => navigate('/assistant')}
              >
                Start a new query
              </Button>
              <ul className="mt-3 space-y-2">
                {suggestedQueries.slice(0, 4).map((suggestion) => (
                  <li key={suggestion.query}>
                    <button
                      onClick={() => navigate('/assistant', { state: { query: suggestion.query } })}
                      className="w-full cursor-pointer rounded-lg border border-border bg-surface-2 px-3 py-2.5 text-left transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)]"
                    >
                      <span className="block text-[11px] font-semibold uppercase tracking-wide text-text-subtle">
                        {suggestion.label}
                      </span>
                      <span className="mt-0.5 block text-[12px] leading-snug text-text-secondary">
                        {suggestion.query}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel
              title="Processing jobs"
              description="Backend queues and progress"
              padded={false}
            >
              {jobs.loading ? (
                <div className="p-4">
                  <LoadingRows rows={3} />
                </div>
              ) : (
                <JobStatusList jobs={jobs.data ?? []} compact />
              )}
            </Panel>

            <Panel
              title="Latest uploads"
              actions={
                <Link
                  to="/data"
                  className="flex items-center gap-1 text-[12.5px] font-medium text-[var(--accent-text)] hover:underline"
                >
                  Data explorer <ArrowRight size={13} />
                </Link>
              }
            >
              {datasets.loading ? (
                <LoadingRows rows={3} />
              ) : (
                <ul className="space-y-2.5">
                  {(datasets.data ?? []).slice(0, 4).map((dataset) => (
                    <li key={dataset.id} className="flex items-center gap-2.5">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-border bg-surface-2 text-text-subtle">
                        <Upload size={12} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-medium text-text">
                          {dataset.name}
                        </p>
                        <p className="text-[11px] text-text-subtle">
                          {dataset.format.toUpperCase()} · {formatBytes(dataset.sizeBytes)} ·{' '}
                          {formatDate(dataset.uploadedAt)}
                        </p>
                      </div>
                      <StatusPill status={dataset.status === 'ready' ? 'ready' : dataset.status} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      </PageBody>

      <CreateProjectModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </>
  )
}
