import { Crosshair, X } from 'lucide-react'
import type { SelectedFeature } from './MapCanvas'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'

interface AttributePanelProps {
  feature: SelectedFeature | null
  onClear: () => void
  onZoomTo?: () => void
}

const LABELS: Record<string, string> = {
  name: 'Name',
  code: 'Code',
  area_km2: 'Area (km²)',
  loss_share_pct: 'Loss share (%)',
  severity: 'Severity',
  length_km: 'Length (km)',
  beds: 'Beds',
  type: 'Type',
  ndvi: 'NDVI value',
  cell: 'Cell ID',
}

export function AttributePanel({ feature, onClear, onZoomTo }: AttributePanelProps) {
  if (!feature) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 px-5 py-10 text-center">
        <span className="grid h-10 w-10 place-items-center rounded-lg border border-border bg-surface-2 text-text-subtle">
          <Crosshair size={17} strokeWidth={1.7} />
        </span>
        <p className="text-[13px] font-medium text-text">No feature selected</p>
        <p className="max-w-[220px] text-[12px] leading-relaxed text-text-secondary">
          Click any feature on the map to inspect its attributes and geometry.
        </p>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-semibold text-text">
            {String(feature.properties.name ?? feature.properties.cell ?? 'Feature')}
          </p>
          <p className="mt-0.5 text-[11.5px] text-text-subtle">
            {feature.layerName} · sample layer
          </p>
        </div>
        <button
          onClick={onClear}
          aria-label="Clear selection"
          className="cursor-pointer rounded p-1 text-text-subtle hover:bg-surface-3 hover:text-text"
        >
          <X size={14} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <table className="w-full text-[12.5px]">
          <tbody>
            {Object.entries(feature.properties).map(([key, value]) => (
              <tr key={key} className="border-b border-border/70 last:border-0">
                <th className="w-[42%] px-4 py-2.5 text-left font-normal text-text-subtle">
                  {LABELS[key] ?? key}
                </th>
                <td className="mono-num px-4 py-2.5 text-text">
                  {typeof value === 'number' ? value.toLocaleString('en-US') : String(value)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="px-4 py-3.5">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-text-subtle">
            Location
          </p>
          <p className="mono-num text-[12px] text-text-secondary">
            {feature.lngLat[1].toFixed(5)}, {feature.lngLat[0].toFixed(5)}
          </p>
          <p className="mt-1 text-[11px] text-text-subtle">EPSG:4326 · WGS 84</p>
        </div>
      </div>

      <div className="flex items-center gap-2 border-t border-border px-4 py-3">
        <Button size="sm" variant="secondary" onClick={onZoomTo} className="flex-1">
          Zoom to feature
        </Button>
        <Badge tone="accent">Selected</Badge>
      </div>
    </div>
  )
}
