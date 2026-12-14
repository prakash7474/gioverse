import { ArrowRight, CheckCircle2, ClipboardList, FileCheck2, FolderKanban, HelpCircle, Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Progress } from '@/components/common/Progress'
import { Skeleton } from '@/components/common/Spinner'
import { EmptyState, ErrorState } from '@/components/common/States'
import { ProjectStatusBadge } from '@/components/common/Badges'
import { CreateProjectModal } from '@/components/projects/CreateProjectModal'
import { useAsync } from '@/hooks/useAsync'
import { fetchDashboard } from '@/services/api'
import { formatRelative } from '@/utils/format'

function StatCard({ icon: Icon, label, value, hint }: { icon: typeof FolderKanban; label: string; value: number; hint?: string }) {
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <span className="grid h-9 w-9 place-items-center rounded-md bg-[var(--accent-soft)] text-[var(--accent-text)]"><Icon size={16} /></span>
        <span className="mono-num text-2xl font-semibold text-text">{value}</span>
      </div>
      <p className="mt-3 text-[13px] font-medium text-text">{label}</p>
      {hint && <p className="mt-0.5 text-[11.5px] text-text-subtle">{hint}</p>}
    </div>
  )
}

export function DashboardPage() {
  const navigate = useNavigate()
  const [createOpen, setCreateOpen] = useState(false)
  const { data, loading, error, refetch } = useAsync(fetchDashboard)

  return (
    <div className="mx-auto max-w-6xl px-5 py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold tracking-tight text-text">Dashboard</h1>
          <p className="mt-1 text-[13px] text-text-secondary">Your requirement engineering pipeline at a glance.</p>
        </div>
        <Button variant="primary" icon={<Plus size={15} />} onClick={() => setCreateOpen(true)}>New project</Button>
      </div>

      {loading && <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>}
      {error && <div className="card mt-6"><ErrorState description={error} onRetry={refetch} /></div>}

      {data && !loading && (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={FolderKanban} label="Total projects" value={data.stats.totalProjects} hint={`${data.stats.draftProjects} draft`} />
            <StatCard icon={ClipboardList} label="In progress" value={data.stats.inProgress} hint={`${data.stats.inReview} in review`} />
            <StatCard icon={CheckCircle2} label="Completed" value={data.stats.completed} hint="Approved specifications" />
            <StatCard icon={FileCheck2} label="Pending approvals" value={data.stats.pendingApprovals} hint={`${data.stats.openQuestions} open discovery questions`} />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <section className="card p-4 lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="text-[13.5px] font-semibold text-text">Recent projects</h2>
                <button onClick={() => navigate('/projects')} className="flex cursor-pointer items-center gap-1 text-[12px] font-medium text-[var(--accent-text)] hover:underline">View all <ArrowRight size={12} /></button>
              </div>
              <div className="mt-3 space-y-1">
                {data.recentProjects.length === 0 && <EmptyState compact title="No projects yet" description="Create your first project to start discovery." action={<Button size="sm" variant="primary" icon={<Plus size={13} />} onClick={() => setCreateOpen(true)}>New project</Button>} />}
                {data.recentProjects.map((p) => (
                  <button key={p.id} onClick={() => navigate(`/projects/${p.id}`)} className="group w-full cursor-pointer rounded-md px-3 py-3 text-left transition-colors hover:bg-surface-2">
                    <div className="flex items-center justify-between gap-3">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-medium text-text group-hover:text-[var(--accent-text)]">{p.name}</span>
                        <span className="mt-0.5 block text-[11.5px] text-text-subtle">Updated {formatRelative(p.updatedAt)} · {p.counts.confirmedRequirements} confirmed requirements · <HelpCircle size={10} className="inline" /> {p.counts.openQuestions} open questions</span>
                      </span>
                      <ProjectStatusBadge status={p.status} />
                    </div>
                    <div className="mt-2 flex items-center gap-2"><Progress value={p.progress} className="flex-1" /><span className="mono-num text-[11px] text-text-subtle">{Math.round(p.progress)}%</span></div>
                  </button>
                ))}
              </div>
            </section>

            <section className="card p-4">
              <h2 className="text-[13.5px] font-semibold text-text">Recent activity</h2>
              <div className="mt-3 space-y-3">
                {data.activity.length === 0 && <p className="py-6 text-center text-[12.5px] text-text-subtle">No activity yet.</p>}
                {data.activity.slice(0, 8).map((a) => (
                  <div key={a.id} className="flex gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
                    <div className="min-w-0">
                      <p className="text-[12.5px] leading-snug text-text-secondary">{a.summary}</p>
                      <p className="mt-0.5 text-[11px] text-text-subtle">{formatRelative(a.createdAt)}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 border-t border-border pt-3">
                <Badge tone="info">{data.stats.confirmedRequirements} confirmed</Badge>{' '}
                <Badge tone="neutral">{data.stats.functionalRequirements} functional</Badge>{' '}
                <Badge tone="neutral">{data.stats.nonFunctionalRequirements} non-functional</Badge>
              </div>
            </section>
          </div>
        </>
      )}

      <CreateProjectModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  )
}
