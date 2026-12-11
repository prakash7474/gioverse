import {
  Info,
  Layers,
  List as LegendIcon,
  PanelLeft,
  PanelRight,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Tabs } from '@/components/common/Tabs'
import { AttributePanel } from '@/components/maps/AttributePanel'
import { BaseMapSelector } from '@/components/maps/BaseMapSelector'
import { CoordinateReadout } from '@/components/maps/CoordinateReadout'
import { LayerPanel } from '@/components/maps/LayerPanel'
import { MapCanvas, type MapLayerVisibility, type SelectedFeature } from '@/components/maps/MapCanvas'
import { MapLegend } from '@/components/maps/MapLegend'
import { demoLayers, type DemoLayerId } from '@/data/demoLayers'
import { cn } from '@/utils/cn'

const initialLayers: MapLayerVisibility[] = demoLayers
  .slice()
  .reverse()
  .map((layer) => ({
    id: layer.id,
    visible: ['districts', 'rivers', 'hospitals', 'affected'].includes(layer.id),
    opacity: layer.id === 'ndvi' ? 0.75 : 1,
  }))

export function MapWorkspacePage() {
  const [layers, setLayers] = useState<MapLayerVisibility[]>(initialLayers)
  const [activeLayerId, setActiveLayerId] = useState<DemoLayerId | null>('districts')
  const [selected, setSelected] = useState<SelectedFeature | null>(null)
  const [bounds, setBounds] = useState<[number, number, number, number] | null>(null)
  const [baseMapId, setBaseMapId] = useState('light')
  const [cursor, setCursor] = useState<[number, number] | null>(null)
  const [zoom, setZoom] = useState(6.4)
  const [rightTab, setRightTab] = useState('attributes')
  const [leftOpen, setLeftOpen] = useState(false)
  const [rightOpen, setRightOpen] = useState(false)

  const handleFeatureSelect = (feature: SelectedFeature | null) => {
    setSelected(feature)
    if (feature) {
      setRightTab('attributes')
      setRightOpen(true)
    }
  }

  const zoomToFeature = () => {
    if (!selected) return
    const [lon, lat] = selected.lngLat
    const delta = 0.18
    setBounds([lon - delta, lat - delta, lon + delta, lat + delta])
  }

  const visibleCount = useMemo(
    () => layers.filter((l) => l.visible).length,
    [layers],
  )

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <PageHeader
        title="Map Workspace"
        description="Interactive cartography with layer control, legends and feature inspection."
        actions={
          <>
            <Badge tone="accent">{visibleCount} layers visible</Badge>
            <Button
              variant="secondary"
              size="sm"
              icon={<PanelLeft size={14} />}
              onClick={() => setLeftOpen((v) => !v)}
              className="lg:hidden"
            >
              Layers
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<PanelRight size={14} />}
              onClick={() => setRightOpen((v) => !v)}
              className="xl:hidden"
            >
              Details
            </Button>
          </>
        }
      />

      <div className="relative flex min-h-0 flex-1">
        <aside
          className={cn(
            'absolute inset-y-0 left-0 z-30 w-[300px] shrink-0 border-r border-border bg-surface shadow-[var(--shadow-lg)] transition-transform lg:static lg:z-auto lg:shadow-none',
            leftOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
          )}
        >
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-border px-4 py-2.5 lg:hidden">
              <span className="text-[13px] font-semibold">Layers</span>
              <button
                onClick={() => setLeftOpen(false)}
                aria-label="Close layers panel"
                className="cursor-pointer rounded p-1 text-text-subtle hover:bg-surface-3"
              >
                <X size={15} />
              </button>
            </div>
            <div className="min-h-0 flex-1">
              <LayerPanel
                layers={layers}
                onChange={setLayers}
                activeLayerId={activeLayerId}
                onSelectLayer={(id) => {
                  setActiveLayerId(id)
                  setLeftOpen(false)
                }}
              />
            </div>
          </div>
        </aside>

        <div className="relative min-w-0 flex-1">
          <MapCanvas
            center={[78.2, 11.1]}
            zoom={zoom}
            baseMapId={baseMapId}
            layers={layers}
            bounds={bounds}
            onFeatureSelect={handleFeatureSelect}
            onCursorMove={setCursor}
            onViewportChange={(_, nextZoom) => setZoom(nextZoom)}
          >
            <div className="absolute right-3 top-3 z-20">
              <BaseMapSelector value={baseMapId} onChange={setBaseMapId} />
            </div>

            <div className="absolute bottom-3 left-1/2 z-20 -translate-x-1/2">
              <CoordinateReadout position={cursor} zoom={zoom} />
            </div>

            <div className="absolute left-3 top-3 z-20 flex flex-wrap gap-2">
              <span className="flex items-center gap-1.5 rounded-lg border border-border bg-[var(--map-chrome)] px-2.5 py-1.5 text-[11px] text-text-secondary shadow-[var(--shadow-md)] backdrop-blur lg:hidden">
                <Layers size={12} />
                {visibleCount} visible
              </span>
            </div>

            {selected && (
              <div className="absolute right-3 top-16 z-20 hidden max-w-[260px] rounded-lg border border-border bg-[var(--map-chrome)] px-3 py-2 text-[11.5px] text-text-secondary shadow-[var(--shadow-md)] backdrop-blur xl:block">
                Selected <span className="font-medium text-text">{selected.layerName}</span> ·
                click empty space to clear
              </div>
            )}
          </MapCanvas>
        </div>

        <aside
          className={cn(
            'absolute inset-y-0 right-0 z-30 flex w-[330px] shrink-0 flex-col border-l border-border bg-surface shadow-[var(--shadow-lg)] transition-transform xl:static xl:z-auto xl:shadow-none',
            rightOpen ? 'translate-x-0' : 'translate-x-full xl:translate-x-0',
          )}
        >
          <div className="flex items-center justify-between border-b border-border px-3 xl:hidden">
            <span className="text-[13px] font-semibold">Details</span>
            <button
              onClick={() => setRightOpen(false)}
              aria-label="Close details panel"
              className="cursor-pointer rounded p-1 text-text-subtle hover:bg-surface-3"
            >
              <X size={15} />
            </button>
          </div>

          <Tabs
            items={[
              { id: 'attributes', label: 'Attributes' },
              { id: 'legend', label: 'Legend' },
            ]}
            value={rightTab}
            onChange={setRightTab}
            className="shrink-0 px-2"
          />

          <div className="min-h-0 flex-1 overflow-y-auto">
            {rightTab === 'attributes' ? (
              <AttributePanel
                feature={selected}
                onClear={() => setSelected(null)}
                onZoomTo={zoomToFeature}
              />
            ) : (
              <div className="px-4 py-4">
                <MapLegend layers={layers} />
              </div>
            )}
          </div>

          <div className="border-t border-border px-4 py-3">
            <div className="flex items-start gap-2 text-[11.5px] leading-snug text-text-subtle">
              <Info size={13} className="mt-0.5 shrink-0" />
              <span>
                All vector layers shown are sample fixtures for interface
                development, not backend results.
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="mt-2 w-full justify-center"
              icon={<LegendIcon size={13} />}
              onClick={() => setRightTab('legend')}
            >
              Show legend
            </Button>
          </div>
        </aside>
      </div>
    </div>
  )
}
