import {
  CheckCircle2,
  Cloud,
  Layers,
  Play,
  RefreshCw,
  Satellite as SatelliteIcon,
  Search,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { PageBody, PageHeader } from '@/components/layout/PageHeader'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Panel } from '@/components/common/Card'
import { Field, Input, Select } from '@/components/common/Form'
import { Progress } from '@/components/common/Progress'
import { EmptyState } from '@/components/common/States'
import { LoadingRows } from '@/components/common/Spinner'
import { MapCanvas } from '@/components/maps/MapCanvas'
import { useAsync, useInterval } from '@/hooks/useAsync'
import { runSatelliteIndex, searchScenes } from '@/services/satellite'
import { listJobs } from '@/services/assistant'
import type { SatelliteIndex, SatelliteMission, SatelliteScene } from '@/types'
import { formatDate, formatRelative } from '@/utils/format'
import { cn } from '@/utils/cn'

const REGIONS: { id: string; label: string; bbox: [number, number, number, number] }[] = [
  { id: 'tn', label: 'Tamil Nadu', bbox: [76.0, 8.08, 80.35, 13.55] },
  { id: 'chennai', label: 'Chennai metro', bbox: [80.1, 12.9, 80.42, 13.25] },
  { id: 'western-ghats', label: 'Western Ghats (TN segment)', bbox: [76.2, 9.5, 77.6, 12.4] },
  { id: 'palk-bay', label: 'Palk Bay', bbox: [78.8, 9.2, 80.2, 10.4] },
]

const MISSIONS: { id: SatelliteMission | 'any'; label: string; resolution: string }[] = [
  { id: 'any', label: 'Any mission', resolution: '' },
  { id: 'sentinel-2', label: 'Sentinel-2', resolution: '10 m' },
  { id: 'sentinel-1', label: 'Sentinel-1 (SAR)', resolution: '10 m' },
  { id: 'landsat-9', label: 'Landsat 9', resolution: '30 m' },
  { id: 'landsat-8', label: 'Landsat 8', resolution: '30 m' },
  { id: 'modis', label: 'MODIS', resolution: '500 m' },
  { id: 'planet-scope', label: 'PlanetScope', resolution: '3 m' },
]

const INDICES: { id: SatelliteIndex; label: string; formula: string; description: string }[] = [
  {
    id: 'ndvi',
    label: 'NDVI',
    formula: '(NIR − Red) / (NIR + Red)',
    description: 'Vegetation greenness and vigour',
  },
  {
    id: 'ndwi',
    label: 'NDWI',
    formula: '(Green − NIR) / (Green + NIR)',
    description: 'Open water and moisture detection',
  },
  {
    id: 'change',
    label: 'Change detection',
    formula: 'Index(t₂) − Index(t₁)',
    description: 'Difference between two acquisition dates',
  },
]

const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString().slice(0, 10)

export function SatellitePage() {
  const [regionId, setRegionId] = useState('tn')
  const [mission, setMission] = useState<SatelliteMission | 'any'>('any')
  const [fromDate, setFromDate] = useState(daysAgo(90))
  const [toDate, setToDate] = useState(daysAgo(0))
  const [maxCloud, setMaxCloud] = useState(30)
  const [searching, setSearching] = useState(false)
  const [scenes, setScenes] = useState<SatelliteScene[] | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [ranIndex, setRanIndex] = useState<SatelliteIndex | null>(null)
  const [indexError, setIndexError] = useState<string | null>(null)
  const [compare, setCompare] = useState(50)

  const region = REGIONS.find((r) => r.id === regionId) ?? REGIONS[0]
  const jobs = useAsync(() => listJobs(), [])
  const indexJobs = useMemo(
    () =>
      (jobs.data ?? []).filter(
        (job) =>
          job.name.toLowerCase().includes('ndvi') ||
          job.name.toLowerCase().includes('ndwi') ||
          job.name.toLowerCase().includes('change'),
      ),
    [jobs.data],
  )

  useInterval(() => jobs.refetch(), scenes ? 2500 : null)

  const runSearch = async () => {
    setSearching(true)
    try {
      const results = await searchScenes({
        mission,
        bbox: region.bbox,
        fromDate,
        toDate,
        maxCloud,
      })
      setScenes(results)
      setSelectedIds(results.slice(0, 2).map((s) => s.id))
    } finally {
      setSearching(false)
    }
  }

  const runIndex = async (index: SatelliteIndex) => {
    setIndexError(null)
    if (selectedIds.length === 0) {
      setIndexError('Select at least one scene before running an index.')
      return
    }
    if (index === 'change' && selectedIds.length < 2) {
      setIndexError('Change detection needs two scenes selected.')
      return
    }
    setRanIndex(index)
    try {
      await runSatelliteIndex({ sceneIds: selectedIds, index, bbox: region.bbox })
      jobs.refetch()
    } catch (e) {
      setIndexError(e instanceof Error ? e.message : 'Could not start the job')
      setRanIndex(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Satellite Analysis"
        description="Search archival imagery by region, date, mission and cloud cover — then run index computations and compare acquisitions."
        actions={<Badge tone="violet">Remote sensing</Badge>}
      />

      <PageBody className="space-y-5">
        <div className="grid gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
          <div className="space-y-5">
            <Panel title="Imagery search" description="Query the scene catalog">
              <div className="space-y-4">
                <Field label="Geographic region" htmlFor="sat-region">
                  <Select
                    id="sat-region"
                    value={regionId}
                    onChange={(e) => setRegionId(e.target.value)}
                  >
                    {REGIONS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </Select>
                </Field>

                <div>
                  <p className="mb-1.5 text-[12.5px] font-medium text-text">
                    Bounding box (EPSG:4326)
                  </p>
                  <p className="mono-num rounded-md border border-border bg-surface-2 px-3 py-2 text-[11.5px] text-text-secondary">
                    {region.bbox.map((v) => v.toFixed(2)).join(', ')}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Field label="From" htmlFor="sat-from">
                    <Input
                      id="sat-from"
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                    />
                  </Field>
                  <Field label="To" htmlFor="sat-to">
                    <Input
                      id="sat-to"
                      type="date"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                    />
                  </Field>
                </div>

                <Field label="Satellite mission" htmlFor="sat-mission">
                  <Select
                    id="sat-mission"
                    value={mission}
                    onChange={(e) => setMission(e.target.value as SatelliteMission | 'any')}
                  >
                    {MISSIONS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                        {m.resolution ? ` · ${m.resolution}` : ''}
                      </option>
                    ))}
                  </Select>
                </Field>

                <div>
                  <label
                    htmlFor="sat-cloud"
                    className="mb-1.5 flex items-baseline justify-between text-[12.5px] font-medium text-text"
                  >
                    Maximum cloud cover
                    <span className="mono-num text-text-subtle">{maxCloud}%</span>
                  </label>
                  <input
                    id="sat-cloud"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={maxCloud}
                    onChange={(e) => setMaxCloud(Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-surface-3 accent-[var(--accent)]"
                  />
                  <div className="mt-1 flex justify-between text-[10.5px] text-text-subtle">
                    <span>Clear</span>
                    <span>Any</span>
                  </div>
                </div>

                <Button
                  variant="primary"
                  className="w-full justify-center"
                  icon={<Search size={14} />}
                  loading={searching}
                  onClick={runSearch}
                >
                  Search scenes
                </Button>
              </div>
            </Panel>

            <Panel
              title="Scene results"
              description={
                scenes === null
                  ? 'Run a search to list acquisitions'
                  : `${scenes.length} scene(s) match your filters`
              }
              padded={false}
            >
              {searching ? (
                <div className="p-4">
                  <LoadingRows rows={3} />
                </div>
              ) : scenes === null ? (
                <EmptyState
                  icon={SatelliteIcon}
                  title="No search performed yet"
                  description="Set your region, date range and cloud tolerance, then search the catalog."
                  compact
                />
              ) : scenes.length === 0 ? (
                <EmptyState
                  icon={Cloud}
                  title="No scenes found"
                  description="Try widening the date range or raising the cloud cover tolerance."
                  compact
                />
              ) : (
                <ul className="max-h-[420px] divide-y divide-[var(--border)] overflow-y-auto">
                  {scenes.map((scene) => {
                    const checked = selectedIds.includes(scene.id)
                    return (
                      <li key={scene.id}>
                        <label
                          className={cn(
                            'flex cursor-pointer items-start gap-3 px-4 py-3 transition-colors hover:bg-surface-2',
                            checked && 'bg-[var(--accent-soft)]',
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedIds((prev) =>
                                prev.includes(scene.id)
                                  ? prev.filter((id) => id !== scene.id)
                                  : [...prev, scene.id],
                              )
                            }
                            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[var(--accent)]"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[12.5px] font-medium text-text">
                              {scene.title}
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-text-subtle">
                              {MISSIONS.find((m) => m.id === scene.mission)?.label} ·{' '}
                              {scene.resolutionM} m · {formatDate(scene.acquiredAt)}
                            </p>
                          </div>
                          <Badge
                            tone={scene.cloudCover <= 10 ? 'success' : scene.cloudCover <= 30 ? 'warning' : 'danger'}
                          >
                            {scene.cloudCover}% cloud
                          </Badge>
                        </label>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Panel>
          </div>

          <div className="space-y-5">
            <Panel
              title="Region preview"
              description={`${region.label} · satellite base map`}
              padded={false}
              actions={
                <Badge tone="neutral">
                  {selectedIds.length} scene(s) selected
                </Badge>
              }
            >
              <div className="h-[300px]">
                <MapCanvas
                  center={[
                    (region.bbox[0] + region.bbox[2]) / 2,
                    (region.bbox[1] + region.bbox[3]) / 2,
                  ]}
                  zoom={regionId === 'chennai' ? 9.5 : 6.5}
                  baseMapId="satellite"
                  layers={[]}
                  bounds={region.bbox}
                />
              </div>
            </Panel>

            <Panel
              title="Index computations"
              description="Jobs are dispatched to the raster processing worker"
            >
              <div className="grid gap-3 sm:grid-cols-3">
                {INDICES.map((index) => (
                  <div
                    key={index.id}
                    className="flex flex-col rounded-lg border border-border bg-surface-2 p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-semibold text-text">
                        {index.label}
                      </span>
                      {ranIndex === index.id && (
                        <RefreshCw size={13} className="animate-spin text-[var(--accent)]" />
                      )}
                    </div>
                    <p className="mono-num mt-1 text-[11px] text-text-subtle">
                      {index.formula}
                    </p>
                    <p className="mt-1.5 flex-1 text-[12px] leading-snug text-text-secondary">
                      {index.description}
                    </p>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="mt-3 w-full justify-center"
                      icon={<Play size={12} />}
                      onClick={() => void runIndex(index.id)}
                      disabled={searching}
                    >
                      Run {index.label}
                    </Button>
                  </div>
                ))}
              </div>

              {indexError && (
                <p className="mt-3 rounded-lg border border-[color-mix(in_srgb,var(--danger)_35%,transparent)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-[12.5px] text-[var(--danger)]">
                  {indexError}
                </p>
              )}

              <div className="mt-4 border-t border-border pt-4">
                <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-wide text-text-subtle">
                  Job status
                </p>
                {indexJobs.length === 0 ? (
                  <p className="text-[12.5px] text-text-subtle">
                    No index jobs yet. Results appear here once the backend
                    returns raster outputs.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {indexJobs.slice(0, 3).map((job) => (
                      <li key={job.id}>
                        <div className="flex items-center justify-between gap-3">
                          <span className="truncate text-[12.5px] text-text">
                            {job.name}
                          </span>
                          <span className="mono-num text-[11.5px] text-text-subtle">
                            {job.progress}%
                          </span>
                        </div>
                        <Progress
                          value={job.progress}
                          tone={job.status === 'completed' ? 'success' : job.status === 'failed' ? 'danger' : 'accent'}
                          className="mt-1.5"
                        />
                        <p className="mt-1 text-[11px] text-text-subtle">
                          {job.detail} · {formatRelative(job.startedAt)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Panel>

            <Panel
              title="Before / after comparison"
              description="Side-by-side acquisition comparison"
              actions={<Badge tone="warning">Awaiting imagery service</Badge>}
            >
              <div className="space-y-3">
                <div className="relative h-56 overflow-hidden rounded-lg border border-border bg-surface-3">
                  <div className="absolute inset-0 grid place-items-center px-6 text-center">
                    <div>
                      <Layers size={18} className="mx-auto mb-2 text-text-subtle" />
                      <p className="text-[12.5px] font-medium text-text">
                        Imagery pair renders here
                      </p>
                      <p className="mt-1 text-[11.5px] leading-snug text-text-subtle">
                        Once the raster service returns COG tile endpoints for the
                        two selected acquisitions, this comparison becomes active.
                      </p>
                    </div>
                  </div>
                  <div
                    className="absolute inset-y-0 left-0 border-r-2 border-[var(--accent)] bg-[var(--accent-soft)]/60"
                    style={{ width: `${compare}%` }}
                  >
                    <span className="absolute left-2 top-2 rounded bg-surface/90 px-1.5 py-0.5 text-[10.5px] font-medium text-text">
                      {fromDate}
                    </span>
                  </div>
                  <span className="absolute right-2 top-2 rounded bg-surface/90 px-1.5 py-0.5 text-[10.5px] font-medium text-text">
                    {toDate}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-[11.5px] text-text-subtle">Earlier</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={compare}
                    onChange={(e) => setCompare(Number(e.target.value))}
                    aria-label="Comparison slider"
                    className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-surface-3 accent-[var(--accent)]"
                  />
                  <span className="text-[11.5px] text-text-subtle">Later</span>
                </div>

                <div className="flex items-center gap-2 text-[11.5px] text-text-subtle">
                  <CheckCircle2 size={13} className="text-[var(--success)]" />
                  Select two scenes to define the comparison pair
                </div>
              </div>
            </Panel>
          </div>
        </div>
      </PageBody>
    </>
  )
}
