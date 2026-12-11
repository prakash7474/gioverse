import { ArrowUpRight, Database, FileText, Map as MapIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Project } from '@/types'
import { formatRelative } from '@/utils/format'
import { Badge } from '@/components/common/Badge'

export function ProjectCard({ project }: { project: Project }) {
  return (
    <Link
      to={`/projects/${project.id}`}
      className="group flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-[var(--shadow-sm)] transition-all hover:-translate-y-0.5 hover:border-border-strong hover:shadow-[var(--shadow-md)]"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)]">
          <MapIcon size={16} strokeWidth={1.9} />
        </span>
        <Badge tone={project.status === 'active' ? 'success' : 'neutral'}>
          {project.status === 'active' ? 'Active' : 'Archived'}
        </Badge>
      </div>

      <div className="min-w-0">
        <h3 className="flex items-center gap-1 truncate text-[13.5px] font-semibold text-text group-hover:text-[var(--accent-text)]">
          <span className="truncate">{project.name}</span>
          <ArrowUpRight
            size={13}
            className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
          />
        </h3>
        <p className="mt-1 line-clamp-2 h-8 text-[12px] leading-relaxed text-text-secondary">
          {project.description}
        </p>
      </div>

      <div className="mt-auto flex items-center gap-3.5 border-t border-border pt-3 text-[11.5px] text-text-subtle">
        <span className="flex items-center gap-1.5">
          <Database size={12} /> {project.datasetCount}
        </span>
        <span className="flex items-center gap-1.5">
          <FileText size={12} /> {project.analysisCount}
        </span>
        <span className="ml-auto">{formatRelative(project.updatedAt)}</span>
      </div>
    </Link>
  )
}
