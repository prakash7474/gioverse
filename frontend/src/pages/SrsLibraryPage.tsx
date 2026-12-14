import { FileText, FolderOpen } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Skeleton } from '@/components/common/Spinner'
import { EmptyState, ErrorState } from '@/components/common/States'
import { useAsync } from '@/hooks/useAsync'
import { listProjects } from '@/services/api'
import { formatRelative } from '@/utils/format'

export function SrsLibraryPage() {
  const navigate = useNavigate()
  const { data, loading, error, refetch } = useAsync(() => listProjects({ includeArchived: true }), [])
  const withDocs = (data ?? []).filter((p) => p.counts.documents > 0)

  return (
    <div className="mx-auto max-w-6xl px-5 py-6">
      <h1 className="text-[19px] font-semibold tracking-tight text-text">SRS Documents</h1>
      <p className="mt-1 text-[13px] text-text-secondary">Every project with at least one generated specification. Open a project to preview, edit, regenerate, approve, and export it.</p>

      {loading && <div className="mt-5 space-y-3"><Skeleton className="h-20" /><Skeleton className="h-20" /></div>}
      {error && <div className="card mt-5"><ErrorState description={error} onRetry={refetch} /></div>}

      {!loading && !error && (withDocs.length === 0 ? (
        <div className="card mt-5">
          <EmptyState icon={FileText} title="No SRS documents yet" description="Open a project workspace and generate its first specification from the SRS tab."
            action={<Button variant="primary" size="sm" onClick={() => navigate('/projects')}>Browse projects</Button>} />
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {withDocs.map((p) => (
            <article key={p.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-[var(--accent-soft)] text-[var(--accent-text)]"><FileText size={17} /></span>
                <div className="min-w-0">
                  <h3 className="truncate text-[13.5px] font-semibold text-text">{p.name}</h3>
                  <p className="text-[11.5px] text-text-subtle">{p.counts.documents} version{p.counts.documents === 1 ? '' : 's'} · updated {formatRelative(p.updatedAt)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone="neutral">v1 … latest</Badge>
                <Button size="sm" variant="secondary" icon={<FolderOpen size={13} />} onClick={() => navigate(`/projects/${p.id}?tab=srs`)}>Open SRS</Button>
              </div>
            </article>
          ))}
        </div>
      ))}
    </div>
  )
}
