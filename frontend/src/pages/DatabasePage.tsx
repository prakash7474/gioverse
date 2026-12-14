import { ArrowRight, Database, Table2 } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Skeleton } from '@/components/common/Spinner'
import { EmptyState, ErrorState } from '@/components/common/States'
import { ProjectStatusBadge } from '@/components/common/Badges'
import { useAsync } from '@/hooks/useAsync'
import { listProjects } from '@/services/api'
import { formatRelative } from '@/utils/format'

export function DatabasePage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const section = params.get('section')
  const { data, loading, error, refetch } = useAsync(() => listProjects({ includeArchived: false }), [])

  return (
    <div className="mx-auto max-w-6xl px-5 py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-md bg-[var(--accent-soft)] text-[var(--accent-text)]">
              <Database size={14} />
            </span>
            <h1 className="text-[19px] font-semibold tracking-tight text-text">Database Architecture</h1>
            <Badge tone="violet">Phase 2</Badge>
          </div>
          <p className="mt-1 max-w-2xl text-[13px] text-text-secondary">
            Turn approved requirements into domain entities, relationships, an interactive ER diagram, a validated
            PostgreSQL schema and versioned, approved design documentation.
          </p>
        </div>
      </div>

      {loading && <div className="mt-6 space-y-3"><Skeleton className="h-20" /><Skeleton className="h-20" /><Skeleton className="h-20" /></div>}
      {error && <div className="card mt-6"><ErrorState description={error} onRetry={refetch} /></div>}

      {!loading && !error && (data ?? []).length === 0 && (
        <div className="card mt-6">
          <EmptyState
            icon={Database}
            title="No projects yet"
            description="Create a project and capture its Phase 1 requirements first — the database architecture is derived from them."
            action={<Button variant="primary" size="sm" onClick={() => navigate('/projects')}>Go to projects</Button>}
          />
        </div>
      )}

      {!loading && !error && (data ?? []).length > 0 && (
        <div className="mt-6 space-y-3">
          {(data ?? []).map((project) => (
            <article key={project.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-surface-3 text-text-secondary">
                  <Table2 size={17} />
                </span>
                <div className="min-w-0">
                  <h3 className="truncate text-[13.5px] font-semibold text-text">{project.name}</h3>
                  <p className="text-[11.5px] text-text-subtle">
                    {project.counts.entities} entities · {project.counts.confirmedRequirements} confirmed requirements · updated {formatRelative(project.updatedAt)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <ProjectStatusBadge status={project.status} />
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<ArrowRight size={13} />}
                  onClick={() => navigate(section ? `/projects/${project.id}/database?section=${section}` : `/projects/${project.id}/database`)}
                >
                  Open design
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
