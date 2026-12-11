import { Eye, EyeOff, GripVertical, Layers } from 'lucide-react'
import { demoLayers, type DemoLayerId } from '@/data/demoLayers'
import type { MapLayerVisibility } from './MapCanvas'
import { Badge } from '@/components/common/Badge'
import { cn } from '@/utils/cn'

interface LayerPanelProps {
  layers: MapLayerVisibility[]
  onChange: (layers: MapLayerVisibility[]) => void
  activeLayerId: DemoLayerId | null
  onSelectLayer: (id: DemoLayerId | null) => void
}

export function LayerPanel({
  layers,
  onChange,
  activeLayerId,
  onSelectLayer,
}: LayerPanelProps) {
  const toggleVisibility = (id: DemoLayerId) => {
    onChange(
      layers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l)),
    )
  }

  const setOpacity = (id: DemoLayerId, opacity: number) => {
    onChange(layers.map((l) => (l.id === id ? { ...l, opacity } : l)))
  }

  const moveUp = (index: number) => {
    if (index === 0) return
    const next = [...layers]
    ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
    onChange(next)
  }

  const moveDown = (index: number) => {
    if (index === layers.length - 1) return
    const next = [...layers]
    ;[next[index + 1], next[index]] = [next[index], next[index + 1]]
    onChange(next)
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <Layers size={15} className="text-text-secondary" />
          <h3 className="text-[13px] font-semibold text-text">Layers</h3>
        </div>
        <Badge tone="neutral">{layers.length}</Badge>
      </div>

      <ul className="min-h-0 flex-1 overflow-y-auto p-2">
        {layers.map((layer, index) => {
          const meta = demoLayers.find((d) => d.id === layer.id)
          if (!meta) return null
          const active = activeLayerId === layer.id

          return (
            <li
              key={layer.id}
              className={cn(
                'mb-1 rounded-lg border transition-colors',
                active
                  ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                  : 'border-transparent hover:border-border hover:bg-surface-2',
              )}
            >
              <div className="flex items-center gap-2 px-2 py-2">
                <button
                  onClick={() => onSelectLayer(active ? null : layer.id)}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                  aria-expanded={active}
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-sm border border-black/10"
                    style={{ backgroundColor: meta.color }}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-medium text-text">
                      {meta.name}
                    </span>
                    <span className="block text-[11px] text-text-subtle">
                      {meta.geometry} · sample
                    </span>
                  </span>
                </button>

                <button
                  onClick={() => toggleVisibility(layer.id)}
                  aria-label={layer.visible ? `Hide ${meta.name}` : `Show ${meta.name}`}
                  className={cn(
                    'cursor-pointer rounded p-1.5 transition-colors',
                    layer.visible
                      ? 'text-text-secondary hover:bg-surface-3 hover:text-text'
                      : 'text-text-subtle hover:bg-surface-3',
                  )}
                >
                  {layer.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                </button>

                <div className="flex flex-col">
                  <button
                    onClick={() => moveUp(index)}
                    disabled={index === 0}
                    aria-label="Move layer up"
                    className="cursor-pointer rounded p-0.5 text-text-subtle hover:text-text disabled:opacity-30"
                  >
                    <GripVertical size={12} className="-rotate-90" />
                  </button>
                  <button
                    onClick={() => moveDown(index)}
                    disabled={index === layers.length - 1}
                    aria-label="Move layer down"
                    className="cursor-pointer rounded p-0.5 text-text-subtle hover:text-text disabled:opacity-30"
                  >
                    <GripVertical size={12} className="rotate-90" />
                  </button>
                </div>
              </div>

              {active && (
                <div className="border-t border-border/70 px-3 py-2.5">
                  <label className="mb-1.5 flex items-center justify-between text-[11px] text-text-secondary">
                    Opacity
                    <span className="mono-num text-text-subtle">
                      {Math.round(layer.opacity * 100)}%
                    </span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(layer.opacity * 100)}
                    onChange={(e) => setOpacity(layer.id, Number(e.target.value) / 100)}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-surface-3 accent-[var(--accent)]"
                    aria-label={`${meta.name} opacity`}
                  />
                  <div className="mt-2.5 flex items-center gap-2 text-[11px] text-text-subtle">
                    <span className="rounded border border-border bg-surface px-1.5 py-px font-medium uppercase">
                      {meta.type}
                    </span>
                    <span>EPSG:4326</span>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>

      <p className="border-t border-border px-4 py-3 text-[11px] leading-relaxed text-text-subtle">
        Layers shown here are sample fixtures for interface development. Connected
        datasets from the Data Explorer appear alongside them once the backend
        map service is available.
      </p>
    </div>
  )
}
