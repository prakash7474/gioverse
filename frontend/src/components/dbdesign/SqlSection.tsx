import { AlertTriangle, Copy, Download, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Select } from '@/components/common/Form'
import { Skeleton } from '@/components/common/Spinner'
import { ErrorState } from '@/components/common/States'
import { useAsync } from '@/hooks/useAsync'
import { fetchDbMigration, fetchDbSql, listDbVersions } from '@/services/api'
import { PageNote, Toolbar } from './shared'

function downloadText(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function SqlSection({ projectId }: { projectId: string }) {
  const sql = useAsync(() => fetchDbSql(projectId), [projectId])
  const versions = useAsync(() => listDbVersions(projectId), [projectId])
  const [copied, setCopied] = useState(false)
  const [fromVersion, setFromVersion] = useState('')
  const [toVersion, setToVersion] = useState('')
  const [migration, setMigration] = useState<string | null>(null)
  const [migrationError, setMigrationError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function copy() {
    if (!sql.data) return
    try {
      await navigator.clipboard.writeText(sql.data.sql)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  async function loadMigration() {
    setMigrationError(null)
    setMigration(null)
    if (!fromVersion || !toVersion || fromVersion === toVersion) {
      setMigrationError('Pick two different versions.')
      return
    }
    setBusy(true)
    try {
      const result = await fetchDbMigration(projectId, Number(fromVersion), Number(toVersion))
      setMigration(result.sql)
    } catch {
      setMigrationError('Could not build the migration preview.')
    } finally {
      setBusy(false)
    }
  }

  if (sql.loading) return <Skeleton className="h-80" />
  if (sql.error) return <div className="card"><ErrorState description={sql.error} onRetry={sql.refetch} /></div>

  return (
    <div className="space-y-4">
      <Toolbar>
        <PageNote>
          PostgreSQL DDL generated from the physical schema: enum types, tables in dependency order, then foreign keys
          (safe for circular references) and indexes. ReqForge never executes this SQL against any database.
        </PageNote>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" icon={<RefreshCw size={12} />} onClick={sql.refetch}>Regenerate</Button>
          <Button size="sm" variant="secondary" icon={<Copy size={12} />} onClick={() => void copy()}>{copied ? 'Copied' : 'Copy SQL'}</Button>
          <Button size="sm" variant="primary" icon={<Download size={12} />} onClick={() => sql.data && downloadText(sql.data.sql, 'schema.sql')}>Download .sql</Button>
        </div>
      </Toolbar>

      <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-text-subtle">
        <Badge tone="accent">{sql.data?.tables.length ?? 0} table(s)</Badge>
        <Badge tone="neutral">target: PostgreSQL</Badge>
        <span>Generated {sql.data ? new Date(sql.data.generatedAt).toLocaleString() : '—'}</span>
      </div>

      <pre className="max-h-[520px] overflow-auto rounded-md border border-border bg-surface-2 p-3.5 font-mono text-[11.5px] leading-relaxed text-text">
        {sql.data?.sql}
      </pre>

      <section className="card p-4">
        <h2 className="text-[13.5px] font-semibold text-text">Migration preview between saved versions</h2>
        <p className="mt-0.5 text-[11.5px] text-text-secondary">
          Diffs two snapshots. Destructive statements are clearly marked and never executed automatically.
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <Select className="w-40" value={fromVersion} onChange={(e) => setFromVersion(e.target.value)} aria-label="From version">
            <option value="">From version…</option>
            {(versions.data ?? []).map((v) => <option key={v.id} value={v.version}>v{v.version} · {v.status}</option>)}
          </Select>
          <Select className="w-40" value={toVersion} onChange={(e) => setToVersion(e.target.value)} aria-label="To version">
            <option value="">To version…</option>
            {(versions.data ?? []).map((v) => <option key={v.id} value={v.version}>v{v.version} · {v.status}</option>)}
          </Select>
          <Button size="sm" variant="secondary" loading={busy} onClick={() => void loadMigration()}>Build migration</Button>
          {migration && <Button size="sm" variant="ghost" icon={<Download size={12} />} onClick={() => downloadText(migration, `migration-v${fromVersion}-to-v${toVersion}.sql`)}>Download</Button>}
        </div>
        {migrationError && <p className="mt-2 rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{migrationError}</p>}
        {migration && (
          <>
            <p className="mt-3 flex items-center gap-1.5 text-[11.5px] text-[var(--warning)]">
              <AlertTriangle size={12} /> Review every statement before applying it to a real database.
            </p>
            <pre className="mt-2 max-h-72 overflow-auto rounded-md border border-border bg-surface-2 p-3 font-mono text-[11px] leading-relaxed text-text">{migration}</pre>
          </>
        )}
      </section>
    </div>
  )
}
