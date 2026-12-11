import {
  Download,
  FileText,
  FileSpreadsheet,
  Globe,
  Image as ImageIcon,
  Plus,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageBody, PageHeader } from '@/components/layout/PageHeader'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Panel } from '@/components/common/Card'
import { Field, Select } from '@/components/common/Form'
import { Modal } from '@/components/common/Modal'
import { EmptyState, ErrorState } from '@/components/common/States'
import { LoadingRows } from '@/components/common/Spinner'
import { StatusPill } from '@/components/common/StatusPill'
import { useProjects } from '@/context/ProjectContext'
import { useAsync } from '@/hooks/useAsync'
import {
  generateReport,
  listAnalyses,
  listReports,
} from '@/services/analysis'
import type { Report, ReportFormat } from '@/types'
import { formatDate, formatRelative } from '@/utils/format'
import { cn } from '@/utils/cn'

const FORMAT_META: Record<ReportFormat, { label: string; icon: typeof Download; tone: 'accent' | 'success' | 'violet' | 'warning' }> = {
  pdf: { label: 'PDF', icon: FileText, tone: 'accent' },
  csv: { label: 'CSV', icon: FileSpreadsheet, tone: 'success' },
  geojson: { label: 'GeoJSON', icon: Globe, tone: 'violet' },
  geotiff: { label: 'GeoTIFF', icon: ImageIcon, tone: 'warning' },
}

export function ReportsPage() {
  const { projects, activeProject } = useProjects()
  const [statusFilter, setStatusFilter] = useState('all')
  const [createOpen, setCreateOpen] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  const reports = useAsync(() => listReports(), [])
  const analyses = useAsync(() => listAnalyses(), [])

  const filtered = useMemo(
    () =>
      (reports.data ?? []).filter((report) =>
        statusFilter === 'all' ? true : report.status === statusFilter,
      ),
    [reports.data, statusFilter],
  )

  const counts = {
    all: reports.data?.length ?? 0,
    ready: (reports.data ?? []).filter((r) => r.status === 'ready').length,
    generating: (reports.data ?? []).filter((r) => r.status === 'generating').length,
    failed: (reports.data ?? []).filter((r) => r.status === 'failed').length,
  }

  return (
    <>
      <PageHeader
        title="Reports"
        description="Generated analysis reports with downloadable PDF, CSV, GeoJSON and GeoTIFF outputs."
        actions={
          <Button variant="primary" icon={<Plus size={15} />} onClick={() => setCreateOpen(true)}>
            Create report
          </Button>
        }
      />

      <PageBody className="space-y-5">
        {note && (
          <div className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-3 text-[12.5px] text-[var(--accent-text)]">
            {note}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'ready', 'generating', 'failed'] as const).map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={cn(
                'cursor-pointer rounded-lg border px-3 py-1.5 text-[12.5px] font-medium capitalize transition-colors',
                statusFilter === status
                  ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'border-border bg-surface text-text-secondary hover:border-border-strong hover:text-text',
              )}
            >
              {status} ({counts[status]})
            </button>
          ))}
        </div>

        {reports.loading ? (
          <LoadingRows rows={4} />
        ) : reports.error ? (
          <ErrorState description={reports.error} onRetry={reports.refetch} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No reports yet"
            description="Complete an analysis, then generate a report to export maps, statistics and tables."
            action={
              <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
                Create report
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((report) => (
              <ReportCard
                key={report.id}
                report={report}
                projectName={projects.find((p) => p.id === report.projectId)?.name}
                onDownload={(format) =>
                  setNote(
                    `${FORMAT_META[format].label} export for “${report.title}” is served by GET /api/reports/${report.id}/export?format=${format.toLowerCase()}`,
                  )
                }
              />
            ))}
          </div>
        )}

        <Panel title="Export reference" description="Backend endpoints for report delivery">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[12.5px]">
              <thead className="text-[11px] uppercase tracking-wide text-text-subtle">
                <tr>
                  <th className="py-2 pr-4 font-semibold">Format</th>
                  <th className="py-2 pr-4 font-semibold">Endpoint</th>
                  <th className="py-2 font-semibold">Notes</th>
                </tr>
              </thead>
              <tbody className="text-text-secondary">
                <tr className="border-t border-border">
                  <td className="py-2.5 pr-4 text-text">PDF</td>
                  <td className="mono-num py-2.5 pr-4">GET /api/reports/{'{id}'}/pdf</td>
                  <td className="py-2.5">Full report with map and methodology</td>
                </tr>
                <tr className="border-t border-border">
                  <td className="py-2.5 pr-4 text-text">CSV</td>
                  <td className="mono-num py-2.5 pr-4">GET /api/reports/{'{id}'}/csv</td>
                  <td className="py-2.5">Feature attribute table</td>
                </tr>
                <tr className="border-t border-border">
                  <td className="py-2.5 pr-4 text-text">GeoJSON</td>
                  <td className="mono-num py-2.5 pr-4">GET /api/reports/{'{id}'}/geojson</td>
                  <td className="py-2.5">Vector output layer</td>
                </tr>
                <tr className="border-t border-border">
                  <td className="py-2.5 pr-4 text-text">GeoTIFF</td>
                  <td className="mono-num py-2.5 pr-4">GET /api/reports/{'{id}'}/geotiff</td>
                  <td className="py-2.5">Raster outputs where available</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Panel>
      </PageBody>

      <CreateReportModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        analyses={(analyses.data ?? []).map((a) => ({
          id: a.id,
          title: a.title,
          status: a.status,
          projectId: a.projectId,
        }))}
        defaultProjectId={activeProject?.id}
        onCreated={(report) => {
          setNote(`Report queued: ${report.title}`)
          reports.refetch()
        }}
      />
    </>
  )
}

function ReportCard({
  report,
  projectName,
  onDownload,
}: {
  report: Report
  projectName?: string
  onDownload: (format: ReportFormat) => void
}) {
  return (
    <article className="card flex flex-col p-4">
      <div className="flex items-start justify-between gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)]">
          <FileText size={16} />
        </span>
        <StatusPill status={report.status} />
      </div>

      <h3 className="mt-3 line-clamp-2 text-[13.5px] font-semibold leading-snug text-text">
        {report.title}
      </h3>
      <p className="mt-1 text-[11.5px] text-text-subtle">
        {projectName ?? 'Project'} ·{' '}
        {report.status === 'ready'
          ? `${report.pages} pages · ${formatDate(report.createdAt)}`
          : formatRelative(report.createdAt)}
      </p>

      {report.status === 'failed' && (
        <p className="mt-2 rounded-md bg-[var(--danger-soft)] px-2.5 py-2 text-[11.5px] text-[var(--danger)]">
          Generation failed — the analysis it references did not complete.
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-3">
        {report.formats.map((format) => {
          const meta = FORMAT_META[format]
          const disabled = report.status !== 'ready'
          return (
            <button
              key={format}
              disabled={disabled}
              onClick={() => onDownload(format)}
              title={disabled ? 'Available once the report is ready' : `Download ${meta.label}`}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11.5px] font-medium transition-colors',
                disabled
                  ? 'cursor-not-allowed border-border bg-surface-2 text-text-subtle opacity-70'
                  : 'cursor-pointer border-border bg-surface text-text-secondary hover:border-[var(--accent-border)] hover:text-[var(--accent-text)]',
              )}
            >
              <meta.icon size={12} />
              {meta.label}
              {!disabled && <Download size={11} className="opacity-60" />}
            </button>
          )
        })}
      </div>

      <Link
        to={`/analysis/${report.analysisId}`}
        className="mt-3 text-[12px] font-medium text-[var(--accent-text)] hover:underline"
      >
        View source analysis →
      </Link>
    </article>
  )
}

function CreateReportModal({
  open,
  onClose,
  analyses,
  defaultProjectId,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  analyses: { id: string; title: string; status: string; projectId: string }[]
  defaultProjectId?: string
  onCreated: (report: Report) => void
}) {
  const [analysisId, setAnalysisId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const eligible = analyses.filter((a) => a.status === 'completed')
  const chosen = eligible.find((a) => a.id === analysisId) ?? eligible[0]

  const submit = async () => {
    if (!chosen) {
      setError('No completed analysis is available to report on.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const report = await generateReport({
        projectId: chosen.projectId ?? defaultProjectId ?? '',
        analysisId: chosen.id,
        title: `${chosen.title} — analysis report`,
      })
      onCreated(report)
      setAnalysisId('')
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the report')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create report"
      description="Reports are generated from completed analyses."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" loading={busy} onClick={submit}>
            Generate report
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field
          label="Source analysis"
          htmlFor="report-analysis"
          error={error ?? undefined}
        >
          <Select
            id="report-analysis"
            value={chosen?.id ?? ''}
            onChange={(e) => setAnalysisId(e.target.value)}
          >
            {eligible.length === 0 && <option value="">No completed analyses</option>}
            {eligible.map((analysis) => (
              <option key={analysis.id} value={analysis.id}>
                {analysis.title}
              </option>
            ))}
          </Select>
        </Field>

        <div className="rounded-lg border border-border bg-surface-2 px-3.5 py-3">
          <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-wide text-text-subtle">
            Included exports
          </p>
          <div className="flex flex-wrap gap-1.5">
            {(['pdf', 'csv', 'geojson'] as ReportFormat[]).map((format) => (
              <Badge key={format} tone={FORMAT_META[format].tone}>
                {FORMAT_META[format].label}
              </Badge>
            ))}
          </div>
        </div>

        {eligible.length === 0 && (
          <p className="text-[12.5px] text-text-secondary">
            Run an analysis first — reports can only reference completed
            workflows.
          </p>
        )}
      </div>
    </Modal>
  )
}
