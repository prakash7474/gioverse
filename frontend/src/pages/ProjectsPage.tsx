import { FolderKanban, Map as MapIcon, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ProjectCard } from '@/components/dashboard/ProjectCard'
import { PageBody, PageHeader } from '@/components/layout/PageHeader'
import { CreateProjectModal } from '@/components/projects/CreateProjectModal'
import { Button } from '@/components/common/Button'
import { Input } from '@/components/common/Form'
import { EmptyState, ErrorState } from '@/components/common/States'
import { LoadingRows } from '@/components/common/Spinner'
import { useProjects } from '@/context/ProjectContext'
import { Badge } from '@/components/common/Badge'

export function ProjectsPage() {
  const { projects, loading, error, refresh } = useProjects()
  const [query, setQuery] = useState('')
  const [createOpen, setCreateOpen] = useState(false)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return projects
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q),
    )
  }, [projects, query])

  return (
    <>
      <PageHeader
        title="My Projects"
        description="Every dataset, analysis, map and report belongs to a project."
        actions={
          <Button
            variant="primary"
            icon={<Plus size={15} />}
            onClick={() => setCreateOpen(true)}
          >
            Create new project
          </Button>
        }
      />

      <PageBody className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full max-w-xs">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-subtle"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter projects…"
              className="pl-8.5"
              aria-label="Filter projects"
            />
          </div>
          <Badge tone="neutral">
            {filtered.length} of {projects.length}
          </Badge>
        </div>

        {loading ? (
          <LoadingRows rows={4} />
        ) : error ? (
          <ErrorState description={error} onRetry={refresh} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title={query ? 'No matching projects' : 'No projects yet'}
            description={
              query
                ? 'Try a different search term.'
                : 'Create a project to group your datasets, analyses and reports.'
            }
            action={
              !query && (
                <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
                  Create project
                </Button>
              )
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {filtered.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        )}

        <div className="flex items-center gap-3 rounded-xl border border-border bg-surface px-5 py-4 text-[12.5px] text-text-secondary">
          <MapIcon size={15} className="shrink-0 text-text-subtle" />
          Open a project to inspect its dataset collection, review analysis
          history, and jump straight into the map workspace.
        </div>
      </PageBody>

      <CreateProjectModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </>
  )
}
