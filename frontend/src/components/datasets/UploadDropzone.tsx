import { AlertTriangle, CheckCircle2, FileUp, Trash2, UploadCloud } from 'lucide-react'
import { useRef, useState } from 'react'
import { uploadDataset } from '@/services/projects'
import type { Dataset } from '@/types'
import { formatBytes } from '@/utils/format'
import { Button } from '@/components/common/Button'
import { Progress } from '@/components/common/Progress'
import { cn } from '@/utils/cn'

interface UploadDropzoneProps {
  projectId: string
  onUploaded: (dataset: Dataset) => void
  compact?: boolean
}

interface UploadItem {
  id: string
  name: string
  size: number
  progress: number
  status: 'uploading' | 'processing' | 'done' | 'error'
  error?: string
}

const SUPPORTED_FORMATS = [
  { ext: '.shp / .zip', label: 'Shapefile' },
  { ext: '.geojson', label: 'GeoJSON' },
  { ext: '.csv', label: 'CSV with GPS columns' },
  { ext: '.tif / .tiff', label: 'GeoTIFF raster' },
  { ext: '.gpkg', label: 'GeoPackage' },
  { ext: '.kml', label: 'KML' },
  { ext: '.jpg / .png', label: 'Georeferenced image' },
]

export function UploadDropzone({ projectId, onUploaded, compact = false }: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [items, setItems] = useState<UploadItem[]>([])

  const handleFiles = async (files: FileList | File[]) => {
    for (const file of Array.from(files)) {
      const id = `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setItems((prev) => [
        { id, name: file.name, size: file.size, progress: 0, status: 'uploading' },
        ...prev,
      ])

      try {
        const dataset = await uploadDataset(projectId, file, (percent) => {
          setItems((prev) =>
            prev.map((item) =>
              item.id === id
                ? {
                    ...item,
                    progress: percent,
                    status: percent >= 100 ? 'processing' : 'uploading',
                  }
                : item,
            ),
          )
        })
        setItems((prev) =>
          prev.map((item) => (item.id === id ? { ...item, progress: 100, status: 'done' } : item)),
        )
        onUploaded(dataset)
      } catch (error) {
        setItems((prev) =>
          prev.map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: 'error',
                  error: error instanceof Error ? error.message : 'Upload failed',
                }
              : item,
          ),
        )
      }
    }
  }

  const dismiss = (id: string) => setItems((prev) => prev.filter((i) => i.id !== id))

  return (
    <div className={cn('space-y-4', compact && 'space-y-3')}>
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          if (e.dataTransfer.files.length) void handleFiles(e.dataTransfer.files)
        }}
        className={cn(
          'flex flex-col items-center justify-center gap-2.5 rounded-xl border-2 border-dashed px-6 text-center transition-colors',
          compact ? 'py-7' : 'py-11',
          dragging
            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
            : 'border-border-strong bg-surface-2 hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)]/40',
        )}
      >
        <span
          className={cn(
            'grid place-items-center rounded-xl border border-border bg-surface text-[var(--accent)]',
            compact ? 'h-9 w-9' : 'h-12 w-12',
          )}
        >
          <UploadCloud size={compact ? 17 : 21} strokeWidth={1.8} />
        </span>
        <div>
          <p className="text-[13.5px] font-medium text-text">
            Drop geographic files here, or
          </p>
          <p className="mt-0.5 text-[12px] text-text-secondary">
            Shapefiles, GeoJSON, CSV, GeoTIFF, GPS tracks and drone imagery
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          icon={<FileUp size={14} />}
          onClick={() => inputRef.current?.click()}
        >
          Choose files
        </Button>
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) void handleFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {!compact && (
        <div>
          <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-wide text-text-subtle">
            Supported formats
          </p>
          <div className="flex flex-wrap gap-1.5">
            {SUPPORTED_FORMATS.map((format) => (
              <span
                key={format.ext}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2 py-1 text-[11.5px] text-text-secondary"
              >
                <span className="mono-num font-medium text-text">{format.ext}</span>
                {format.label}
              </span>
            ))}
          </div>
        </div>
      )}

      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-lg border border-border bg-surface px-3.5 py-3"
            >
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    'grid h-7 w-7 shrink-0 place-items-center rounded-md',
                    item.status === 'done'
                      ? 'bg-[var(--success-soft)] text-[var(--success)]'
                      : item.status === 'error'
                        ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
                        : 'bg-[var(--accent-soft)] text-[var(--accent-text)]',
                  )}
                >
                  {item.status === 'done' ? (
                    <CheckCircle2 size={14} />
                  ) : item.status === 'error' ? (
                    <AlertTriangle size={14} />
                  ) : (
                    <UploadCloud size={14} />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate text-[12.5px] font-medium text-text">
                      {item.name}
                    </p>
                    <span className="mono-num shrink-0 text-[11px] text-text-subtle">
                      {item.status === 'error'
                        ? 'failed'
                        : item.status === 'done'
                          ? 'complete'
                          : `${item.progress}%`}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-text-subtle">
                    {item.status === 'uploading' && `Uploading · ${formatBytes(item.size)}`}
                    {item.status === 'processing' && 'Validating and indexing…'}
                    {item.status === 'done' && `Ready · ${formatBytes(item.size)}`}
                    {item.status === 'error' && (
                      <span className="text-[var(--danger)]">{item.error}</span>
                    )}
                  </p>
                  {(item.status === 'uploading' || item.status === 'processing') && (
                    <Progress
                      value={item.progress}
                      className="mt-2"
                      indeterminate={item.status === 'processing'}
                    />
                  )}
                </div>
                <button
                  onClick={() => dismiss(item.id)}
                  aria-label={`Dismiss ${item.name}`}
                  className="cursor-pointer rounded p-1 text-text-subtle hover:bg-surface-3 hover:text-text"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
