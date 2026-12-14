import { Download, FileText } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Skeleton } from '@/components/common/Spinner'
import { ErrorState } from '@/components/common/States'
import { useAsync } from '@/hooks/useAsync'
import { downloadDbDocs, fetchDbDocs } from '@/services/api'
import { PageNote, Toolbar } from './shared'

export function DocsSection({ projectId }: { projectId: string }) {
  const { data, loading, error, refetch } = useAsync(() => fetchDbDocs(projectId), [projectId])
  const [active, setActive] = useState(0)
  const [busy, setBusy] = useState<'markdown' | 'pdf' | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  async function download(format: 'markdown' | 'pdf') {
    setBusy(format)
    setFailure(null)
    try {
      await downloadDbDocs(projectId, format)
    } catch {
      setFailure('Export failed. Try again.')
    } finally {
      setBusy(null)
    }
  }

  if (loading) return <Skeleton className="h-80" />
  if (error) return <div className="card"><ErrorState description={error} onRetry={refetch} /></div>
  if (!data) return null

  const section = data.sections[active] ?? data.sections[0]

  return (
    <div className="space-y-4">
      <Toolbar>
        <PageNote>
          Professional database documentation generated from the current model: overview, entity and table
          definitions, keys, constraints, index strategy, normalization findings, naming conventions, security and
          the full DDL.
        </PageNote>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" icon={<Download size={12} />} loading={busy === 'markdown'} onClick={() => void download('markdown')}>Markdown</Button>
          <Button size="sm" variant="primary" icon={<Download size={12} />} loading={busy === 'pdf'} onClick={() => void download('pdf')}>PDF</Button>
        </div>
      </Toolbar>

      {failure && <p className="rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{failure}</p>}

      <section className="card p-4">
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-md bg-[var(--accent-soft)] text-[var(--accent-text)]"><FileText size={16} /></span>
          <div>
            <h2 className="text-[13.5px] font-semibold text-text">{data.title}</h2>
            <p className="text-[11.5px] text-text-subtle">{data.subtitle}</p>
          </div>
        </div>
      </section>

      <div className="grid gap-3 lg:grid-cols-[240px_1fr]">
        <nav className="card max-h-[520px] overflow-y-auto p-2" aria-label="Documentation sections">
          {data.sections.map((s, index) => (
            <button
              key={s.title}
              onClick={() => setActive(index)}
              className={`block w-full cursor-pointer rounded-md px-2.5 py-1.5 text-left text-[12px] transition-colors ${
                index === active ? 'bg-[var(--accent-soft)] font-medium text-[var(--accent-text)]' : 'text-text-secondary hover:bg-surface-3 hover:text-text'
              }`}
            >
              <span className="mr-1.5 mono-num text-[10.5px] text-text-subtle">{index + 1}.</span>
              {s.title}
            </button>
          ))}
        </nav>

        <section className="card min-w-0 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[13.5px] font-semibold text-text">{section?.title}</h3>
            <Badge tone="neutral">{active + 1} / {data.sections.length}</Badge>
          </div>
          <pre className="mt-3 max-h-[460px] overflow-auto whitespace-pre-wrap break-words font-mono text-[11.5px] leading-relaxed text-text-secondary">
            {section?.content}
          </pre>
        </section>
      </div>
    </div>
  )
}
