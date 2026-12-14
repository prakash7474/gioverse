import { Download, Image as ImageIcon, Link2, Maximize2, Minus, Plus, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Field, Input, Select } from '@/components/common/Form'
import { Modal } from '@/components/common/Modal'
import { Skeleton } from '@/components/common/Spinner'
import { EmptyState, ErrorState } from '@/components/common/States'
import { useAsync } from '@/hooks/useAsync'
import { createDbRelationship, fetchDiagram, saveDiagramPositions } from '@/services/api'
import type { Cardinality, DiagramEdge, DiagramNode } from '@/types/dbdesign'
import { CardinalityBadge, EntityTypeBadge, PageNote, StatusBadge, Toolbar } from './shared'

const NODE_W = 232
const HEADER_H = 32
const ROW_H = 18
const PAD_BOTTOM = 10

type Level = 'conceptual' | 'logical' | 'physical'

function nodeHeight(node: DiagramNode) {
  return HEADER_H + Math.max(1, node.attributes.length) * ROW_H + PAD_BOTTOM
}

function anchorPoint(node: DiagramNode, towardX: number, towardY: number) {
  const cx = node.x + NODE_W / 2
  const cy = node.y + nodeHeight(node) / 2
  const dx = towardX - cx
  const dy = towardY - cy
  const halfW = NODE_W / 2
  const halfH = nodeHeight(node) / 2
  const tx = dx === 0 ? Number.POSITIVE_INFINITY : halfW / Math.abs(dx)
  const ty = dy === 0 ? Number.POSITIVE_INFINITY : halfH / Math.abs(dy)
  const t = Math.min(tx, ty)
  return { x: cx + dx * t, y: cy + dy * t, cx, cy }
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function ErDiagramSection({ projectId, onChanged }: { projectId: string; onChanged: () => void }) {
  const [level, setLevel] = useState<Level>('logical')
  const { data, loading, error, refetch } = useAsync(() => fetchDiagram(projectId, level), [projectId, level])
  const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>({})
  const [view, setView] = useState({ x: 40, y: 40, k: 0.9 })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [drag, setDrag] = useState<{ id: string; px: number; py: number; nx: number; ny: number } | null>(null)
  const [pan, setPan] = useState<{ px: number; py: number; vx: number; vy: number } | null>(null)
  const [connectOpen, setConnectOpen] = useState(false)
  const [connectForm, setConnectForm] = useState<{ sourceEntityId: string; targetEntityId: string; name: string; cardinality: Cardinality }>({
    sourceEntityId: '',
    targetEntityId: '',
    name: '',
    cardinality: 'one-to-many',
  })
  const [connectErr, setConnectErr] = useState<string | null>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  const edges = data?.edges ?? []
  const nodes = useMemo<DiagramNode[]>(() => {
    const base = data?.nodes ?? []
    return base.map((node) => ({ ...node, ...(positions[node.id] ?? {}) }))
  }, [data, positions])

  const fit = useCallback(() => {
    if (nodes.length === 0) return
    const box = wrapRef.current?.getBoundingClientRect()
    const minX = Math.min(...nodes.map((n) => n.x))
    const minY = Math.min(...nodes.map((n) => n.y))
    const maxX = Math.max(...nodes.map((n) => n.x + NODE_W))
    const maxY = Math.max(...nodes.map((n) => n.y + nodeHeight(n)))
    const width = box?.width ?? 900
    const height = box?.height ?? 520
    const k = Math.min(1.1, Math.max(0.35, Math.min((width - 80) / (maxX - minX || 1), (height - 80) / (maxY - minY || 1))))
    setView({ x: 40 - minX * k, y: 40 - minY * k, k })
  }, [nodes])

  useEffect(() => {
    if (data) fit()
    // fit only when the level/data first arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  // Native wheel listener so ctrl-less zoom can preventDefault without warnings.
  useEffect(() => {
    const element = wrapRef.current
    if (!element) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const rect = element.getBoundingClientRect()
      const cx = event.clientX - rect.left
      const cy = event.clientY - rect.top
      setView((v) => {
        const next = Math.min(2.2, Math.max(0.25, v.k * (event.deltaY > 0 ? 0.92 : 1.08)))
        const wx = (cx - v.x) / v.k
        const wy = (cy - v.y) / v.k
        return { k: next, x: cx - wx * next, y: cy - wy * next }
      })
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [])

  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes])
  const selected = selectedId ? byId.get(selectedId) ?? null : null

  function toWorld(clientX: number, clientY: number) {
    const rect = wrapRef.current!.getBoundingClientRect()
    return { x: (clientX - rect.left - view.x) / view.k, y: (clientY - rect.top - view.y) / view.k }
  }

  async function persistPositions() {
    try {
      await saveDiagramPositions(projectId, nodes.map((n) => ({ entityId: n.id, x: Math.round(n.x), y: Math.round(n.y) })))
    } catch {
      /* layout persistence is best-effort; the model itself is unchanged */
    }
  }

  function exportSvg() {
    const svg = svgRef.current
    if (!svg) return
    const clone = svg.cloneNode(true) as SVGSVGElement
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    clone.setAttribute('width', '1400')
    clone.setAttribute('height', '900')
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    bg.setAttribute('width', '100%')
    bg.setAttribute('height', '100%')
    bg.setAttribute('fill', '#ffffff')
    clone.insertBefore(bg, clone.firstChild)
    downloadBlob(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }), 'er-diagram.svg')
  }

  async function exportPng() {
    const svg = svgRef.current
    if (!svg) return
    const clone = svg.cloneNode(true) as SVGSVGElement
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    clone.setAttribute('width', '1400')
    clone.setAttribute('height', '900')
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    bg.setAttribute('width', '100%')
    bg.setAttribute('height', '100%')
    bg.setAttribute('fill', '#ffffff')
    clone.insertBefore(bg, clone.firstChild)

    const source = new XMLSerializer().serializeToString(clone)
    const image = document.createElement('img')
    const url = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml;charset=utf-8' }))
    image.src = url
    await new Promise((resolve) => { image.onload = resolve })
    const canvas = document.createElement('canvas')
    canvas.width = 2800
    canvas.height = 1800
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
      canvas.toBlob((blob) => {
        if (blob) downloadBlob(blob, 'er-diagram.png')
      }, 'image/png')
    }
    URL.revokeObjectURL(url)
  }

  async function doConnect() {
    setConnectErr(null)
    try {
      await createDbRelationship(projectId, connectForm)
      setConnectOpen(false)
      setConnectForm({ sourceEntityId: '', targetEntityId: '', name: '', cardinality: 'one-to-many' })
      refetch()
      onChanged()
    } catch (e) {
      setConnectErr(e instanceof Error ? e.message : 'Could not create the relationship.')
    }
  }

  if (loading) return <Skeleton className="h-[520px]" />
  if (error) return <div className="card"><ErrorState description={error} onRetry={refetch} /></div>

  return (
    <div className="space-y-3">
      <Toolbar>
        <PageNote>
          The diagram is rendered from the saved model — drag nodes to arrange them (positions persist), scroll to
          zoom, drag the canvas to pan. Export as SVG or PNG for reviews and documentation.
        </PageNote>
        <div className="flex flex-wrap items-center gap-1.5">
          <Select className="w-36" value={level} onChange={(e) => setLevel(e.target.value as Level)} aria-label="Diagram level">
            <option value="conceptual">Conceptual</option>
            <option value="logical">Logical</option>
            <option value="physical">Physical</option>
          </Select>
          <Button size="sm" variant="secondary" icon={<Link2 size={13} />} onClick={() => setConnectOpen(true)}>Connect</Button>
          <Button size="icon" variant="secondary" aria-label="Zoom out" onClick={() => setView((v) => ({ ...v, k: Math.max(0.25, v.k * 0.9) }))}><Minus size={13} /></Button>
          <span className="mono-num w-10 text-center text-[11.5px] text-text-subtle">{Math.round(view.k * 100)}%</span>
          <Button size="icon" variant="secondary" aria-label="Zoom in" onClick={() => setView((v) => ({ ...v, k: Math.min(2.2, v.k * 1.1) }))}><Plus size={13} /></Button>
          <Button size="icon" variant="secondary" aria-label="Fit to view" onClick={fit}><Maximize2 size={13} /></Button>
          <Button size="icon" variant="ghost" aria-label="Reload diagram" onClick={refetch}><RefreshCw size={13} /></Button>
          <Button size="sm" variant="secondary" icon={<Download size={13} />} onClick={exportSvg}>SVG</Button>
          <Button size="sm" variant="secondary" icon={<ImageIcon size={13} />} onClick={() => void exportPng()}>PNG</Button>
        </div>
      </Toolbar>

      {nodes.length === 0 ? (
        <div className="card"><EmptyState title="Nothing to draw yet" description="Add domain entities and relationships, then return to this diagram." /></div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-[1fr_260px]">
          <div
            ref={wrapRef}
            className="relative h-[540px] touch-none overflow-hidden rounded-md border border-border bg-surface-2"
            style={{ backgroundImage: 'radial-gradient(circle, var(--border) 1px, transparent 1px)', backgroundSize: '22px 22px' }}
          >
            <svg
              ref={svgRef}
              className="h-full w-full select-none"
              role="img"
              aria-label={`${level} entity relationship diagram with ${nodes.length} entities`}
              onPointerDown={(e) => {
                if (e.target === svgRef.current) {
                  setPan({ px: e.clientX, py: e.clientY, vx: view.x, vy: view.y })
                  setSelectedId(null)
                }
              }}
              onPointerMove={(e) => {
                if (drag) {
                  const world = toWorld(e.clientX, e.clientY)
                  setPositions((prev) => ({ ...prev, [drag.id]: { x: world.x - drag.px, y: world.y - drag.py } }))
                } else if (pan) {
                  setView((v) => ({ ...v, x: pan.vx + (e.clientX - pan.px), y: pan.vy + (e.clientY - pan.py) }))
                }
              }}
              onPointerUp={() => {
                if (drag) void persistPositions()
                setDrag(null)
                setPan(null)
              }}
              onPointerLeave={() => {
                if (drag) void persistPositions()
                setDrag(null)
                setPan(null)
              }}
            >
              <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
                {edges.map((edge: DiagramEdge) => {
                  const source = byId.get(edge.sourceId)
                  const target = byId.get(edge.targetId)
                  if (!source || !target) return null
                  const start = anchorPoint(source, target.x + NODE_W / 2, target.y + nodeHeight(target) / 2)
                  const end = anchorPoint(target, source.x + NODE_W / 2, source.y + nodeHeight(source) / 2)
                  const mx = (start.x + end.x) / 2
                  const my = (start.y + end.y) / 2
                  return (
                    <g key={edge.id}>
                      <line
                        x1={start.x}
                        y1={start.y}
                        x2={end.x}
                        y2={end.y}
                        stroke={edge.uncertain ? 'var(--warning)' : 'var(--accent)'}
                        strokeWidth={1.6}
                        strokeDasharray={edge.uncertain ? '5 4' : undefined}
                        markerEnd="url(#arrow)"
                      />
                      <rect x={mx - 22} y={my - 9} width={44} height={18} rx={4} fill="var(--surface)" stroke="var(--border)" />
                      <text x={mx} y={my + 4} textAnchor="middle" fontSize={10.5} fill="var(--text-secondary)" fontFamily="ui-monospace, monospace">
                        {edge.label}
                      </text>
                    </g>
                  )
                })}

                {nodes.map((node) => {
                  const height = nodeHeight(node)
                  const isSelected = node.id === selectedId
                  return (
                    <g
                      key={node.id}
                      transform={`translate(${node.x},${node.y})`}
                      style={{ cursor: 'grab' }}
                      onPointerDown={(e) => {
                        e.stopPropagation()
                        const world = toWorld(e.clientX, e.clientY)
                        setDrag({ id: node.id, px: world.x - node.x, py: world.y - node.y, nx: node.x, ny: node.y })
                        setSelectedId(node.id)
                      }}
                    >
                      <rect
                        width={NODE_W}
                        height={height}
                        rx={8}
                        fill="var(--surface)"
                        stroke={isSelected ? 'var(--accent)' : 'var(--border-strong)'}
                        strokeWidth={isSelected ? 2 : 1.2}
                      />
                      <path d={`M0 8a8 8 0 0 1 8-8h${NODE_W - 16}a8 8 0 0 1 8 8v${HEADER_H - 8}H0z`} fill="var(--accent-soft)" />
                      <text x={12} y={21} fontSize={12} fontWeight={600} fill="var(--accent-text)">
                        {node.name}
                      </text>
                      {node.attributes.map((attr, index) => (
                        <g key={`${node.id}-${attr.name}-${index}`}>
                          <text
                            x={12}
                            y={HEADER_H + 14 + index * ROW_H}
                            fontSize={10.5}
                            fill="var(--text)"
                            fontFamily="ui-monospace, monospace"
                          >
                            {attr.name}
                          </text>
                          <text
                            x={NODE_W - 12}
                            y={HEADER_H + 14 + index * ROW_H}
                            fontSize={9.5}
                            textAnchor="end"
                            fill="var(--text-subtle)"
                            fontFamily="ui-monospace, monospace"
                          >
                            {attr.detail}
                          </text>
                        </g>
                      ))}
                      {node.attributes.length === 0 && (
                        <text x={12} y={HEADER_H + 14} fontSize={10} fill="var(--text-subtle)">no attributes</text>
                      )}
                    </g>
                  )
                })}
              </g>
              <defs>
                <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--accent)" />
                </marker>
              </defs>
            </svg>
          </div>

          <aside className="space-y-3">
            {selected ? (
              <div className="card p-3.5">
                <h3 className="text-[13px] font-semibold text-text">{selected.name}</h3>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  <EntityTypeBadge type={selected.entityType} />
                  <StatusBadge status={selected.status} />
                  <Badge tone="neutral">{selected.persistence}</Badge>
                </div>
                <dl className="mt-2.5 space-y-1 text-[11.5px]">
                  <div className="flex justify-between gap-2"><dt className="text-text-subtle">Table</dt><dd className="font-mono text-text">{selected.tableName ?? '—'}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-text-subtle">Attributes</dt><dd className="mono-num text-text">{selected.attributeCount}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-text-subtle">Position</dt><dd className="mono-num text-text">{Math.round(selected.x)}, {Math.round(selected.y)}</dd></div>
                </dl>
                <p className="mt-2.5 text-[11px] text-text-subtle">Drag to reposition — the layout is saved with the design.</p>
              </div>
            ) : (
              <div className="card p-3.5">
                <h3 className="text-[13px] font-semibold text-text">Diagram legend</h3>
                <ul className="mt-2 space-y-1.5 text-[11.5px] text-text-secondary">
                  <li>• Click a node to inspect it</li>
                  <li>• Drag nodes to arrange the layout</li>
                  <li>• Scroll to zoom, drag canvas to pan</li>
                  <li>• Solid lines are confirmed links; dashed amber lines need review</li>
                  <li>• Labels show cardinality (1 — N, M — N)</li>
                </ul>
              </div>
            )}

            <div className="card p-3.5">
              <h3 className="text-[13px] font-semibold text-text">Relationships</h3>
              <div className="mt-2 max-h-56 space-y-1.5 overflow-y-auto">
                {edges.length === 0 && <p className="text-[11.5px] text-text-subtle">No relationships yet.</p>}
                {edges.map((edge) => (
                  <div key={edge.id} className="rounded-md border border-border px-2 py-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11.5px] font-medium text-text">{edge.name}</span>
                      <CardinalityBadge cardinality={edge.cardinality} />
                    </div>
                    <p className="truncate text-[10.5px] text-text-subtle">
                      {byId.get(edge.sourceId)?.name} → {byId.get(edge.targetId)?.name}
                      {edge.junctionTableName ? ` · ${edge.junctionTableName}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}

      <Modal
        open={connectOpen}
        onClose={() => setConnectOpen(false)}
        title="Create relationship"
        description="Pick the two entities and their cardinality. Uncertain relationships can be flagged later."
        footer={<><Button variant="ghost" onClick={() => setConnectOpen(false)}>Cancel</Button><Button variant="primary" onClick={() => void doConnect()}>Create</Button></>}
      >
        <div className="space-y-3.5">
          <Field label="Source entity">
            <Select value={connectForm.sourceEntityId} onChange={(e) => setConnectForm({ ...connectForm, sourceEntityId: e.target.value })}>
              <option value="">Select…</option>
              {nodes.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
            </Select>
          </Field>
          <Field label="Target entity">
            <Select value={connectForm.targetEntityId} onChange={(e) => setConnectForm({ ...connectForm, targetEntityId: e.target.value })}>
              <option value="">Select…</option>
              {nodes.filter((n) => n.id !== connectForm.sourceEntityId).map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
            </Select>
          </Field>
          <Field label="Relationship name">
            <Input value={connectForm.name} onChange={(e) => setConnectForm({ ...connectForm, name: e.target.value })} placeholder="e.g. Customer places orders" />
          </Field>
          <Field label="Cardinality">
            <Select value={connectForm.cardinality} onChange={(e) => setConnectForm({ ...connectForm, cardinality: e.target.value as Cardinality })}>
              <option value="one-to-one">One to one</option>
              <option value="one-to-many">One to many</option>
              <option value="many-to-one">Many to one</option>
              <option value="many-to-many">Many to many</option>
            </Select>
          </Field>
          {connectErr && <p className="rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{connectErr}</p>}
        </div>
      </Modal>
    </div>
  )
}
