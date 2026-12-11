import { Crosshair } from 'lucide-react'

interface CoordinateReadoutProps {
  position: [number, number] | null
  zoom: number
}

export function CoordinateReadout({ position, zoom }: CoordinateReadoutProps) {
  return (
    <div className="pointer-events-none flex items-center gap-2.5 rounded-lg border border-border bg-[var(--map-chrome)] px-3 py-1.5 text-[11.5px] shadow-[var(--shadow-md)] backdrop-blur">
      <Crosshair size={12} className="text-text-subtle" />
      <span className="mono-num text-text-secondary">
        {position
          ? `${position[1].toFixed(5)}° N, ${position[0].toFixed(5)}° E`
          : '—, —'}
      </span>
      <span className="h-3 w-px bg-border" />
      <span className="mono-num text-text-subtle">z {zoom.toFixed(1)}</span>
      <span className="h-3 w-px bg-border" />
      <span className="text-text-subtle">EPSG:4326</span>
    </div>
  )
}
