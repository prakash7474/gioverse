import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Info,
  Map as MapIcon,
  Play,
  RefreshCw,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PageBody, PageHeader } from '@/components/layout/PageHeader'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Panel } from '@/components/common/Card'
import { Progress } from '@/components/common/Progress'
import { ErrorState } from '@/components/common/States'
import { LoadingRows } from '@/components/common/Spinner'
import { StatusPill } from '@/components/common/StatusPill'
import { CategoryBarChart } from '@/components/charts/CategoryBarChart'
import { DonutChart } from '@/components/charts/DonutChart'
import { StatCard } from '@/components/dashboard/StatCard'
import { MapCanvas } from '@/components/maps/MapCanvas'
import { useAsync, useInterval } from '@/hooks/useAsync'
import { generateReport, getAnalysis } from '@/services/analysis'
import { formatBytes, formatDateTime, formatRelative } from '@/utils/format'
import { cn } from '@/utils/cn'

const stepTone: Record<string, string> = {
  pending: 'border-border bg-surface-2 text-text-subtle',
  running: 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]',
  done: 'border-transparent bg-[var(--success-soft)] text-[var(--success)]',
  failed: 'border-transparent bg-[var(--danger-soft)] text-[var(--danger)]',
  skipped: 'border-border bg-surface-3 text-text-subtle',
}

export function AnalysisPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const analysis = useAsync(() => getAnalysis(id ?? ''), [id])
  const [reportBusy, setReportBusy] = useState(false)
  const [reportNote, setReportNote] = useState<string | null>(null)

  useInterval(() => analysis.refetch(), analysis.data?.status === 'running' ? 2200 : null)

  const data = analysis.data

  if (analysis.loading && !data) {
    return (
      <PageBody>
        <LoadingRows rows={5} />
      </PageBody>
    )
  }

  if (analysis.error || !data) {
    return (
      <PageBody>
        <ErrorState
          title="Analysis not found"
          description={analysis.error ?? 'This analysis does not exist or was deleted.'}
          onRetry={analysis.refetch}
        />
      </PageBody>
    )
  }

  const createReport = async () => {
    setReportBusy(true)
    setReportNote(null)
    try {
      const report = await generateReport({
        projectId: data.projectId,
        analysisId: data.id,
        title: data.title,
      })
      setReportNote(`Report ${report.id} queued — it will appear in Reports when ready.`)
    } catch (e) {
      setReportNote(e instanceof Error ? e.message : 'Could not create the report')
    } finally {
      setReportBusy(false)
    }
  }

  const layerState = [
    { id: 'affected' as const, visible: true, opacity: 0.75 },
    { id: 'districts' as const, visible: true, opacity: 0.5 },
  ]

  return (
    <>
      <PageHeader
        breadcrumb="Analysis"
        title={data.title}
        description={data.description}
        actions={
          <>
            <StatusPill status={data.status} />
            {data.status === 'completed' && (
              <>
                <Button
                  variant="secondary"
                  icon={<MapIcon size={14} />}
                  onClick={() => navigate('/map')}
                >
                  Open on map
                </Button>
                <Button
                  variant="primary"
                  loading={reportBusy}
                  icon={<FileText size={14} />}
                  onClick={createReport}
                >
                  Generate report
                </Button>
              </>
            )}
          </>
        }
      />

      <PageBody className="space-y-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-border bg-surface px-4 py-3 text-[12px] text-text-secondary">
          <span>
            Created <span className="text-text">{formatDateTime(data.createdAt)}</span>
          </span>
          {data.completedAt && (
            <span>
              Completed <span className="text-text">{formatDateTime(data.completedAt)}</span>
            </span>
          )}
          <span>
            Analysis ID <span className="mono-num text-text">{data.id}</span>
          </span>
          <span className="ml-auto">
            <Link to="/reports" className="font-medium text-[var(--accent-text)] hover:underline">
              Reports
            </Link>
          </span>
        </div>

        {reportNote && (
          <div className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-3 text-[12.5px] text-[var(--accent-text)]">
            {reportNote}
          </div>
        )}

        {data.disclaimer && (
          <div
            className={cn(
              'flex items-start gap-2.5 rounded-lg border px-4 py-3 text-[12.5px] leading-relaxed',
              data.status === 'completed'
                ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                : 'border-border bg-surface-2 text-text-secondary',
            )}
          >
            <Info size={15} className="mt-0.5 shrink-0" />
            {data.disclaimer}
          </div>
        )}

        {data.status === 'failed' && (
          <div className="rounded-xl border border-[color-mix(in_srgb,var(--danger)_35%,transparent)] bg-[var(--danger-soft)] p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--danger)]/15 text-[var(--danger)]">
                <AlertTriangle size={17} />
              </span>
              <div>
                <h2 className="text-[14px] font-semibold text-[var(--danger)]">
                  Analysis failed
                </h2>
                <p className="mt-1 max-w-3xl text-[13px] leading-relaxed text-text-secondary">
                  {data.error ?? 'The workflow stopped unexpectedly.'}
                </p>
                <div className="mt-3 flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<RefreshCw size={13} />}
                    onClick={analysis.refetch}
                  >
                    Retry check
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => navigate('/assistant')}
                    icon={<Play size={13} />}
                  >
                    Revise workflow
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        <Panel
          title="Workflow progress"
          description={`${data.workflowSteps.filter((s) => s.status === 'done').length} of ${data.workflowSteps.length} stages complete`}
          actions={
            data.status === 'running' && (
              <span className="mono-num text-[12.5px] font-medium text-[var(--accent-text)]">
                {data.progress}%
              </span>
            )
          }
        >
          <Progress
            value={data.progress}
            tone={data.status === 'failed' ? 'danger' : data.status === 'completed' ? 'success' : 'accent'}
            className="mb-4"
          />
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.workflowSteps.map((step, index) => (
              <li
                key={step.id}
                className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-2 p-3"
              >
                <span
                  className={cn(
                    'grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[11px] font-semibold',
                    stepTone[step.status],
                  )}
                >
                  {step.status === 'done' ? (
                    <CheckCircle2 size={12} />
                  ) : step.status === 'failed' ? (
                    <AlertTriangle size={12} />
                  ) : (
                    index + 1
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-[12.5px] font-medium leading-snug text-text">
                    {step.title}
                  </p>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-text-subtle">
                    {step.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Panel>

        {data.status === 'completed' && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {data.stats.map((stat, index) => (
                <StatCard
                  key={stat.key}
                  label={stat.label}
                  value={stat.value}
                  icon={[MapIcon, FileText, RefreshCw, CheckCircle2][index % 4]}
                  hint={stat.delta}
                />
              ))}
            </div>

            <div className="grid gap-5 xl:grid-cols-3">
              <Panel
                title="Affected zones"
                description="Ranked by affected area share"
                className="xl:col-span-2"
              >
                <CategoryBarChart data={data.chartCategories} color="#2f6fed" />
              </Panel>
              <Panel title="Distribution" description="Share of affected vs stable">
                <DonutChart data={data.chartSeries} />
              </Panel>
            </div>

            <div className="grid gap-5 xl:grid-cols-3">
              <Panel
                title="Result map"
                description="Sample layer rendering"
                padded={false}
                className="xl:col-span-2"
              >
                <div className="h-[360px]">
                  <MapCanvas
                    center={[78.2, 11.1]}
                    zoom={6.6}
                    baseMapId="light"
                    layers={layerState}
                  />
                </div>
              </Panel>

              <div className="space-y-5">
                <Panel title="Datasets used">
                  <ul className="space-y-2.5">
                    {data.datasetsUsed.length === 0 && (
                      <li className="text-[12.5px] text-text-subtle">None recorded.</li>
                    )}
                    {data.datasetsUsed.map((dataset) => (
                      <li key={dataset.id} className="flex items-center gap-2.5">
                        <Badge tone="accent">{dataset.format.toUpperCase()}</Badge>
                        <span className="min-w-0 flex-1 truncate text-[12.5px] text-text">
                          {dataset.name}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Panel>

                <Panel title="Output files" padded={false}>
                  {data.outputs.length === 0 ? (
                    <p className="px-5 py-4 text-[12.5px] text-text-subtle">
                      Outputs are produced when the analysis completes.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[var(--border)]">
                      {data.outputs.map((output) => (
                        <li
                          key={output.name}
                          className="flex items-center gap-3 px-5 py-3"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[12.5px] font-medium text-text">
                              {output.name}
                            </p>
                            <p className="text-[11px] text-text-subtle">
                              {output.format} · {formatBytes(output.sizeBytes)}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<Download size={13} />}
                            onClick={() =>
                              setReportNote(
                                'Downloads are served by the backend once connected.',
                              )
                            }
                          >
                            Get
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <Panel title="Processing methodology">
                <ol className="space-y-2.5">
                  {data.methodology.map((step, index) => (
                    <li key={step} className="flex gap-2.5 text-[12.5px] text-text-secondary">
                      <span className="mono-num shrink-0 text-text-subtle">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      {step}
                    </li>
                  ))}
                </ol>
              </Panel>

              <Panel title="Feature results" description="Attribute table of the output layer" padded={false}>
                <div className="max-h-72 overflow-auto">
                  <table className="w-full text-left text-[12.5px]">
                    <thead className="sticky top-0 bg-surface-2 text-[11px] uppercase tracking-wide text-text-subtle">
                      <tr>
                        {data.rows[0] &&
                          Object.keys(data.rows[0].attributes).map((key) => (
                            <th key={key} className="px-4 py-2.5 font-semibold">
                              {key.replace(/_/g, ' ')}
                            </th>
                          ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.rows.map((row) => (
                        <tr key={row.id} className="border-t border-border">
                          {Object.values(row.attributes).map((value, index) => (
                            <td
                              key={index}
                              className={cn(
                                'px-4 py-2.5',
                                typeof value === 'number'
                                  ? 'mono-num text-text-secondary'
                                  : 'text-text',
                              )}
                            >
                              {typeof value === 'number'
                                ? value.toLocaleString('en-US')
                                : value}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </div>
          </>
        )}

        {data.status === 'running' && (
          <div className="flex items-center gap-3 rounded-xl border border-border bg-surface px-5 py-4 text-[12.5px] text-text-secondary">
            <RefreshCw size={15} className="animate-spin text-[var(--accent)]" />
            Processing on the backend — this page refreshes automatically.{' '}
            <span className="mono-num">Last checked {formatRelative(new Date().toISOString())}</span>
          </div>
        )}
      </PageBody>
    </>
  )
}
