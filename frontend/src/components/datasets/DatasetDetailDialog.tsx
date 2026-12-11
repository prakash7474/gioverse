import { Map as MapIcon, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { Dataset } from '@/types'
import { formatBytes, formatDateTime, formatNumber } from '@/utils/format'
import { formatTone, kindLabel } from '@/utils/dataset'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Modal } from '@/components/common/Modal'
import { StatusPill } from '@/components/common/StatusPill'

interface DatasetDetailDialogProps {
  dataset: Dataset | null
  onClose: () => void
  onDelete: (dataset: Dataset) => void
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border/70 py-2.5 last:border-0">
      <span className="text-[12px] text-text-subtle">{label}</span>
      <span className="mono-num text-right text-[12.5px] text-text">{value}</span>
    </div>
  )
}

export function DatasetDetailDialog({ dataset, onClose, onDelete }: DatasetDetailDialogProps) {
  const navigate = useNavigate()
  if (!dataset) return null

  return (
    <Modal
      open={!!dataset}
      onClose={onClose}
      title={dataset.name}
      description={`${kindLabel(dataset.kind)} · uploaded ${formatDateTime(dataset.uploadedAt)}`}
      size="lg"
      footer={
        <>
          <Button
            variant="ghost"
            icon={<Trash2 size={14} />}
            onClick={() => {
              onDelete(dataset)
              onClose()
            }}
          >
            Delete dataset
          </Button>
          <Button
            variant="primary"
            icon={<MapIcon size={14} />}
            onClick={() => {
              onClose()
              navigate('/map')
            }}
          >
            Open on map
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={formatTone(dataset.format)}>{dataset.format.toUpperCase()}</Badge>
          <StatusPill status={dataset.status === 'ready' ? 'ready' : dataset.status} />
          <Badge tone="neutral">{kindLabel(dataset.kind)}</Badge>
          {dataset.layerId && <Badge tone="success">Mapped layer</Badge>}
        </div>

        {dataset.error && (
          <div className="rounded-lg border border-[color-mix(in_srgb,var(--danger)_35%,transparent)] bg-[var(--danger-soft)] px-3.5 py-3 text-[12.5px] text-[var(--danger)]">
            {dataset.error}
          </div>
        )}

        {dataset.description && (
          <p className="text-[13px] leading-relaxed text-text-secondary">
            {dataset.description}
          </p>
        )}

        <div className="grid gap-x-8 sm:grid-cols-2">
          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-text-subtle">
              Spatial metadata
            </p>
            <Row label="Coordinate system" value={dataset.crs} />
            <Row label="Geometry type" value={dataset.geometryType ?? 'Raster / non-spatial'} />
            <Row
              label="Feature count"
              value={
                dataset.featureCount !== null ? formatNumber(dataset.featureCount) : '—'
              }
            />
            <Row label="Bounding box" value={dataset.bbox ? dataset.bbox.map((v) => v.toFixed(2)).join(', ') : '—'} />
          </div>
          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-text-subtle">
              File metadata
            </p>
            <Row label="File size" value={formatBytes(dataset.sizeBytes)} />
            <Row label="Format" value={dataset.format.toUpperCase()} />
            <Row label="Geographic coverage" value={dataset.coverageLabel ?? '—'} />
            <Row label="Upload status" value={dataset.status} />
          </div>
        </div>

        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-text-subtle">
            Attribute fields {dataset.fields.length > 0 ? `(${dataset.fields.length})` : ''}
          </p>
          {dataset.fields.length === 0 ? (
            <p className="rounded-lg border border-border bg-surface-2 px-3.5 py-4 text-[12.5px] text-text-subtle">
              {dataset.kind === 'raster'
                ? 'Raster band values are served as pixels, not attribute columns.'
                : 'No attribute fields detected yet — validation may still be running.'}
            </p>
          ) : (
            <div className="overflow-hidden rounded-lg border border-border">
              <table className="w-full text-left text-[12.5px]">
                <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-text-subtle">
                  <tr>
                    <th className="px-3.5 py-2 font-semibold">Field</th>
                    <th className="px-3.5 py-2 font-semibold">Type</th>
                    <th className="px-3.5 py-2 font-semibold">Sample value</th>
                  </tr>
                </thead>
                <tbody>
                  {dataset.fields.map((field) => (
                    <tr key={field.name} className="border-t border-border">
                      <td className="mono-num px-3.5 py-2 text-text">{field.name}</td>
                      <td className="px-3.5 py-2 text-text-secondary">{field.type}</td>
                      <td className="mono-num px-3.5 py-2 text-text-secondary">
                        {field.sample}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
