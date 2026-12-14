import { Save } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Select } from '@/components/common/Form'
import { Skeleton } from '@/components/common/Spinner'
import { EmptyState, ErrorState } from '@/components/common/States'
import { useAsync } from '@/hooks/useAsync'
import { listDbEntities, updateDbEntity } from '@/services/api'
import { ApiError } from '@/services/client'
import type { DbEntityAttribute } from '@/types/dbdesign'
import { AttributeEditor } from './AttributeEditor'
import { EntityTypeBadge, PageNote, StatusBadge, Toolbar } from './shared'

export function AttributesSection({ projectId, onChanged }: { projectId: string; onChanged: () => void }) {
  const { data, loading, error, refetch } = useAsync(() => listDbEntities(projectId), [projectId])
  const [selectedId, setSelectedId] = useState('')
  const [attributes, setAttributes] = useState<DbEntityAttribute[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const entities = data ?? []
  const selected = entities.find((e) => e.id === selectedId) ?? entities[0]

  useEffect(() => {
    if (selected) setAttributes(selected.attributes)
  }, [selected?.id, selected?.updatedAt])

  if (loading) return <Skeleton className="h-64" />
  if (error) return <div className="card"><ErrorState description={error} onRetry={refetch} /></div>

  if (entities.length === 0) {
    return (
      <div className="card">
        <EmptyState title="No entities to design" description="Add domain entities first — the attribute designer works per entity." />
      </div>
    )
  }

  async function save() {
    if (!selected) return
    setBusy(true)
    setErr(null)
    setMessage(null)
    try {
      await updateDbEntity(projectId, selected.id, {
        attributes: attributes.filter((a) => a.name.trim()),
      })
      setMessage(`Saved ${attributes.filter((a) => a.name.trim()).length} attribute(s) on ${selected.name}.`)
      refetch()
      onChanged()
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Save failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <Toolbar>
        <PageNote>
          Design attributes with types, lengths, keys, defaults, enum values and sensitivity. The physical schema
          generator maps these to PostgreSQL types; primary keys are never nullable.
        </PageNote>
        <div className="flex items-center gap-2">
          <Select
            className="w-56"
            value={selected?.id ?? ''}
            onChange={(e) => setSelectedId(e.target.value)}
            aria-label="Select entity"
          >
            {entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </Select>
          <Button variant="primary" icon={<Save size={14} />} loading={busy} onClick={() => void save()}>Save attributes</Button>
        </div>
      </Toolbar>

      {selected && (
        <section className="card p-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="text-[14px] font-semibold text-text">{selected.name}</h2>
            <EntityTypeBadge type={selected.entityType} />
            <StatusBadge status={selected.status} />
            <Badge tone="neutral">{selected.persistence}</Badge>
            <Badge tone="info">{attributes.length} attributes</Badge>
          </div>
          {selected.description && <p className="mt-1 text-[12.5px] text-text-secondary">{selected.description}</p>}

          <div className="mt-3">
            <AttributeEditor
              attributes={attributes}
              entityNames={entities.map((e) => e.name).filter((n) => n !== selected.name)}
              onChange={setAttributes}
            />
          </div>

          {message && <p className="mt-3 rounded-md bg-[var(--success-soft)] px-3 py-2 text-[12.5px] text-[var(--success)]">{message}</p>}
          {err && <p className="mt-3 rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{err}</p>}
        </section>
      )}

      <section className="card p-4">
        <h3 className="text-[13px] font-semibold text-text">Type mapping reference</h3>
        <div className="mt-2 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ['uuid', 'uuid'],
            ['string', 'character varying(length)'],
            ['text', 'text'],
            ['integer / bigint', 'integer / bigint'],
            ['decimal', 'numeric(precision, scale)'],
            ['boolean', 'boolean'],
            ['date / time', 'date / time'],
            ['timestamp', 'timestamp with time zone'],
            ['json', 'jsonb'],
            ['enum', 'named enum type (CREATE TYPE)'],
          ].map(([domain, pg]) => (
            <div key={domain} className="flex items-center justify-between gap-2 rounded-md border border-border px-2.5 py-1.5 text-[11.5px]">
              <span className="font-mono text-text-secondary">{domain}</span>
              <span className="font-mono text-text">{pg}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
