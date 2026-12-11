import type { MapLayerVisibility } from './MapCanvas'
import { demoLayers } from '@/data/demoLayers'

const severityItems = [
  { label: 'High (>15% loss)', color: '#dc2626' },
  { label: 'Moderate (8–15%)', color: '#f59e0b' },
  { label: 'Low (<8%)', color: '#facc15' },
]

const ndviStops = [
  { label: '0.2', color: '#ef4444' },
  { label: '0.45', color: '#f59e0b' },
  { label: '0.65', color: '#facc15' },
  { label: '0.9', color: '#22c55e' },
]

export function MapLegend({ layers }: { layers: MapLayerVisibility[] }) {
  const visible = new Set(layers.filter((l) => l.visible).map((l) => l.id))
  const entries = demoLayers.filter((l) => visible.has(l.id))

  if (entries.length === 0) {
    return (
      <p className="text-[12px] text-text-subtle">All layers are hidden.</p>
    )
  }

  return (
    <div className="space-y-3.5">
      {entries.map((meta) => (
        <div key={meta.id}>
          <p className="mb-1.5 text-[12px] font-medium text-text">{meta.name}</p>

          {meta.id === 'affected' && (
            <ul className="space-y-1">
              {severityItems.map((item) => (
                <li key={item.label} className="flex items-center gap-2 text-[11.5px] text-text-secondary">
                  <span
                    className="h-2.5 w-4 rounded-sm border border-black/10"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.label}
                </li>
              ))}
            </ul>
          )}

          {meta.id === 'ndvi' && (
            <div>
              <div className="flex h-2.5 overflow-hidden rounded-sm">
                {ndviStops.map((stop) => (
                  <span
                    key={stop.label}
                    className="flex-1"
                    style={{ backgroundColor: stop.color }}
                  />
                ))}
              </div>
              <div className="mt-1 flex justify-between text-[10.5px] text-text-subtle">
                {ndviStops.map((stop) => (
                  <span key={stop.label}>{stop.label}</span>
                ))}
              </div>
            </div>
          )}

          {(meta.id === 'districts' || meta.id === 'affected') && (
            <div className="flex items-center gap-2 text-[11.5px] text-text-secondary">
              <span
                className="h-2.5 w-4 rounded-sm"
                style={{
                  backgroundColor:
                    meta.id === 'affected' ? '#f59e0b' : 'rgba(47,111,237,0.4)',
                  border: `1px solid ${meta.id === 'affected' ? '#f59e0b' : '#2f6fed'}`,
                }}
              />
              {meta.id === 'affected' ? 'Affected area' : 'District polygon'}
            </div>
          )}

          {meta.id === 'rivers' && (
            <div className="flex items-center gap-2 text-[11.5px] text-text-secondary">
              <span className="h-0.5 w-5 rounded" style={{ backgroundColor: meta.color }} />
              River centreline
            </div>
          )}

          {meta.id === 'hospitals' && (
            <div className="flex items-center gap-2 text-[11.5px] text-text-secondary">
              <span
                className="h-2.5 w-2.5 rounded-full border border-white"
                style={{ backgroundColor: meta.color }}
              />
              Hospital location
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
