import { Database, Eye, Trash2 } from 'lucide-react'
import type { Dataset } from '@/types'
import { formatBytes, formatDate } from '@/utils/format'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Skeleton } from '@/components/common/Spinner'
import { StatusPill } from '@/components/common/StatusPill'
import { formatTone, kindLabel } from '@/utils/dataset'
import { cn } from '@/utils/cn'

interface DatasetTableProps {
  datasets: Dataset[]
  loading: boolean
  error: string | null
  onRetry: () => void
  onSelect: (dataset: Dataset) => void
  onDelete: (dataset: Dataset) => void
  selectedId?: string | null
}

export function DatasetTable({
  datasets,
  loading,
  error,
  onRetry,
  onSelect,
  onDelete,
  selectedId,
}: DatasetTableProps) {
  if (loading) {
    return (
      <div className="space-y-2.5 p-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="h-9 w-9 rounded-md" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-40" />
              <Skeleton className="h-3 w-64" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (error) {
    return <ErrorState description={error} onRetry={onRetry} compact />
  }

  if (datasets.length === 0) {
    return (
      <EmptyState
        icon={Database}
        title="No datasets in this project"
        description="Upload a shapefile, GeoJSON, CSV with GPS columns or a GeoTIFF to start analysing."
        compact
      />
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] text-left">
        <thead>
          <tr className="border-b border-border bg-surface-2 text-[11px] font-semibold uppercase tracking-wide text-text-subtle">
            <th className="px-4 py-2.5">Dataset</th>
            <th className="px-3 py-2.5">Type</th>
            <th className="px-3 py-2.5">CRS</th>
            <th className="px-3 py-2.5">Coverage</th>
            <th className="px-3 py-2.5 text-right">Size</th>
            <th className="px-3 py-2.5">Status</th>
            <th className="px-3 py-2.5">Uploaded</th>
            <th className="px-4 py-2.5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {datasets.map((dataset) => (
            <tr
              key={dataset.id}
              onClick={() => onSelect(dataset)}
              className={cn(
                'cursor-pointer border-b border-border/70 text-[12.5px] transition-colors last:border-0 hover:bg-surface-2',
                selectedId === dataset.id && 'bg-[var(--accent-soft)]',
              )}
            >
              <td className="px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-border bg-surface-2 text-text-subtle">
                    <Database size={14} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-medium text-text">{dataset.name}</p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <Badge tone={formatTone(dataset.format)}>
                        {dataset.format.toUpperCase()}
                      </Badge>
                      {dataset.geometryType && (
                        <span className="text-[11px] text-text-subtle">
                          {dataset.geometryType}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </td>
              <td className="px-3 py-3 text-text-secondary">{kindLabel(dataset.kind)}</td>
              <td className="mono-num px-3 py-3 text-text-secondary">{dataset.crs}</td>
              <td className="px-3 py-3">
                <p className="truncate text-text-secondary">
                  {dataset.coverageLabel ?? '—'}
                </p>
                {dataset.featureCount !== null && (
                  <p className="mono-num text-[11px] text-text-subtle">
                    {dataset.featureCount.toLocaleString('en-US')} features
                  </p>
                )}
              </td>
              <td className="mono-num px-3 py-3 text-right text-text-secondary">
                {formatBytes(dataset.sizeBytes)}
              </td>
              <td className="px-3 py-3">
                <StatusPill status={dataset.status === 'ready' ? 'ready' : dataset.status} />
              </td>
              <td className="px-3 py-3 text-text-secondary">{formatDate(dataset.uploadedAt)}</td>
              <td className="px-4 py-3">
                <div className="flex items-center justify-end gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<Eye size={13} />}
                    onClick={(e) => {
                      e.stopPropagation()
                      onSelect(dataset)
                    }}
                  >
                    Details
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete ${dataset.name}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      onDelete(dataset)
                    }}
                  >
                    <Trash2 size={13} />
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
