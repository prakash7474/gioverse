import { Archive, ArchiveRestore, FolderOpen, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/common/Button'
import { Input, Select } from '@/components/common/Form'
import { Progress } from '@/components/common/Progress'
import { Skeleton } from '@/components/common/Spinner'
import { EmptyState, ErrorState } from '@/components/common/States'
import { ProjectStatusBadge } from '@/components/common/Badges'
import { CreateProjectModal } from '@/components/projects/CreateProjectModal'
import { useAsync } from '@/hooks/useAsync'
import { archiveProject, listProjects, restoreProject } from '@/services/api'
import type { ProjectStatus } from '@/types'
import { formatRelative } from '@/utils/format'

export function ProjectsPage() {
  const navigate = useNavigate()
  const [createOpen, setCreateOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'all' | ProjectStatus>('all')
  const [showArchived, setShowArchived] = useState(true)
  const { data, loading, error, refetch } = useAsync(() => listProjects({ includeArchived: true }), [])

  const projects = useMemo(() => {
    if (!data) return []
    return data.filter((p) =>
      (status === 'all' || p.status === status) &&
      (showArchived || p.status !== 'archived') &&
      p.name.toLowerCase().includes(query.trim().toLowerCase()),
    )
  }, [data, status, showArchived, query])

  async function toggleArchive(id: string, archived: boolean) {
    try { archived ? await restoreProject(id) : await archiveProject(id); refetch() }
    catch { /* surfaced on refetch list; keep simple */ }
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold tracking-tight text-text">My Projects</h1>
          <p className="mt-1 text-[13px] text-text-secondary">All your requirement projects, from brief to approved specification.</p>
        </div>
        <Button variant="primary" icon={<Plus size={15} />} onClick={() => setCreateOpen(true)}>New project</Button>
      </div>

      <div className="card mt-5 flex flex-wrap items-center gap-2.5 p-3">
        <div className="relative min-w-56 flex-1">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-text-subtle" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects…" className="pl-8" />
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="w-44">
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="active">Active</option>
          <option value="in_review">In review</option>
          <option value="approved">Approved</option>
          <option value="archived">Archived</option>
        </Select>
        <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-text-secondary">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} className="h-3.5 w-3.5 accent-[var(--accent)]" />
          Show archived
        </label>
      </div>

      {loading && <div className="mt-4 space-y-3"><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>}
      {error && <div className="card mt-4"><ErrorState description={error} onRetry={refetch} /></div>}

      {!loading && !error && projects.length === 0 && (
        <div className="card mt-4">
          <EmptyState title="No projects found" description={data?.length ? 'Try adjusting your search or filters.' : 'Create your first project and run AI discovery to turn your brief into structured requirements.'}
            action={<Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={() => setCreateOpen(true)}>New project</Button>} />
        </div>
      )}

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {projects.map((p) => (
          <article key={p.id} className="card group p-4 transition-colors hover:border-border-strong">
            <div className="flex items-start justify-between gap-3">
              <button onClick={() => navigate(`/projects/${p.id}`)} className="min-w-0 cursor-pointer flex-1 text-left">
                <h3 className="truncate text-[14px] font-semibold text-text group-hover:text-[var(--accent-text)]">{p.name}</h3>
                <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-text-secondary">{p.description || p.problemStatement || 'No description yet.'}</p>
              </button>
              <ProjectStatusBadge status={p.status} />
            </div>
            <div className="mt-3 flex items-center gap-2">
              <Progress value={p.progress} className="flex-1" />
              <span className="mono-num text-[11px] text-text-subtle">{Math.round(p.progress)}%</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-text-subtle">
              <span>{p.counts.confirmedRequirements} confirmed</span>
              <span>{p.counts.functionalRequirements} FR</span>
              <span>{p.counts.nonFunctionalRequirements} NFR</span>
              <span>{p.counts.openQuestions} open questions</span>
              <span>· {formatRelative(p.updatedAt)}</span>
            </div>
            <div className="mt-3.5 flex items-center gap-2 border-t border-border pt-3">
              <Button size="sm" variant="secondary" icon={<FolderOpen size={13} />} onClick={() => navigate(`/projects/${p.id}`)}>Open workspace</Button>
              <Button size="sm" variant="ghost" icon={p.status === 'archived' ? <ArchiveRestore size={13} /> : <Archive size={13} />} onClick={() => void toggleArchive(p.id, p.status === 'archived')}>
                {p.status === 'archived' ? 'Restore' : 'Archive'}
              </Button>
            </div>
          </article>
        ))}
      </div>

      <CreateProjectModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  )
}
