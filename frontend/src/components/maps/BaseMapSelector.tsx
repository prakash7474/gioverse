import { Check, ChevronDown, Map as MapIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { baseMaps } from './basemaps'
import { cn } from '@/utils/cn'

interface BaseMapSelectorProps {
  value: string
  onChange: (id: string) => void
}

export function BaseMapSelector({ value, onChange }: BaseMapSelectorProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const active = baseMaps.find((b) => b.id === value) ?? baseMaps[0]

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border bg-[var(--map-chrome)] px-3 text-[12.5px] font-medium text-text shadow-[var(--shadow-md)] backdrop-blur"
      >
        <MapIcon size={14} className="text-[var(--accent)]" />
        {active.label}
        <ChevronDown size={13} className="text-text-subtle" />
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-30 w-56 rounded-lg border border-border bg-surface p-2 shadow-[var(--shadow-overlay)]">
          <p className="px-1.5 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wide text-text-subtle">
            Base map
          </p>
          <div className="grid grid-cols-2 gap-2">
            {baseMaps.map((map) => (
              <button
                key={map.id}
                onClick={() => {
                  onChange(map.id)
                  setOpen(false)
                }}
                className={cn(
                  'group cursor-pointer overflow-hidden rounded-md border text-left transition-colors',
                  map.id === value
                    ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
                    : 'border-border hover:border-border-strong',
                )}
              >
                <span className="relative block h-14 w-full overflow-hidden bg-surface-3">
                  <img
                    src={map.thumbnail}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none'
                    }}
                  />
                  {map.id === value && (
                    <span className="absolute right-1 top-1 grid h-4 w-4 place-items-center rounded-full bg-[var(--accent)] text-white">
                      <Check size={10} strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span className="block px-2 py-1.5">
                  <span className="block text-[12px] font-medium text-text">
                    {map.label}
                  </span>
                  <span className="block truncate text-[10.5px] text-text-subtle">
                    {map.description}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
