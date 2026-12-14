import { ArrowLeft, Database, ShieldAlert, ShieldCheck } from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Badge } from '@/components/common/Badge'
import { Progress } from '@/components/common/Progress'
import { Skeleton } from '@/components/common/Spinner'
import { ErrorState } from '@/components/common/States'
import { ApprovalSection } from '@/components/dbdesign/ApprovalSection'
import { AttributesSection } from '@/components/dbdesign/AttributesSection'
import { DocsSection } from '@/components/dbdesign/DocsSection'
import { EntitiesSection } from '@/components/dbdesign/EntitiesSection'
import { ErDiagramSection } from '@/components/dbdesign/ErDiagramSection'
import { ImportSection } from '@/components/dbdesign/ImportSection'
import { IndexesSection } from '@/components/dbdesign/IndexesSection'
import { NormalizationSection } from '@/components/dbdesign/NormalizationSection'
import { OverviewSection } from '@/components/dbdesign/OverviewSection'
import { RelationshipsSection } from '@/components/dbdesign/RelationshipsSection'
import { SchemaSection } from '@/components/dbdesign/SchemaSection'
import { SqlSection } from '@/components/dbdesign/SqlSection'
import { VersionsSection } from '@/components/dbdesign/VersionsSection'
import { useAsync } from '@/hooks/useAsync'
import { fetchDbOverview } from '@/services/api'
import { cn } from '@/utils/cn'

const SECTIONS = [
  { id: 'overview', label: 'Overview', group: 'design' },
  { id: 'import', label: 'Requirement Import', group: 'design' },
  { id: 'entities', label: 'Domain Entities', group: 'design' },
  { id: 'attributes', label: 'Attribute Designer', group: 'design' },
  { id: 'relationships', label: 'Relationship Designer', group: 'design' },
  { id: 'diagram', label: 'ER Diagram', group: 'design' },
  { id: 'schema', label: 'Database Schema', group: 'physical' },
  { id: 'normalization', label: 'Normalization', group: 'physical' },
  { id: 'indexes', label: 'Indexes & Constraints', group: 'physical' },
  { id: 'sql', label: 'SQL Generator', group: 'deliver' },
  { id: 'docs', label: 'Documentation', group: 'deliver' },
  { id: 'versions', label: 'Version History', group: 'deliver' },
  { id: 'approval', label: 'Approval', group: 'deliver' },
] as const

type SectionId = (typeof SECTIONS)[number]['id']

const GROUPS: Record<string, string> = {
  design: 'Domain modeling',
  physical: 'Physical design',
  deliver: 'Deliver & govern',
}

export function DatabaseWorkspacePage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const requested = params.get('section') as SectionId | null
  const section: SectionId = SECTIONS.some((s) => s.id === requested) ? (requested as SectionId) : 'overview'

  const projectId = id ?? ''
  const { data: overview, loading, error, refetch } = useAsync(
    () => (projectId ? fetchDbOverview(projectId) : Promise.reject(new Error('Missing project'))),
    [projectId],
  )

  const change = (next: SectionId) => {
    setParams(next === 'overview' ? {} : { section: next }, { replace: true })
  }

  const grouped = useMemo(() => {
    const map = new Map<string, typeof SECTIONS[number][]>()
    for (const item of SECTIONS) {
      const list = map.get(item.group) ?? []
      list.push(item)
      map.set(item.group, list)
    }
    return [...map.entries()]
  }, [])

  const bump = () => refetch()

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-5 py-6">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="mt-3 h-2 w-56" />
        <div className="mt-6 grid gap-4 lg:grid-cols-[220px_1fr]">
          <Skeleton className="h-72" />
          <Skeleton className="h-96" />
        </div>
      </div>
    )
  }

  if (error || !overview) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-10">
        <div className="card">
          <ErrorState
            title="Database workspace unavailable"
            description={error ?? 'This project may have been deleted or you do not have access.'}
            onRetry={() => navigate('/database')}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-6">
      <button
        onClick={() => navigate('/database')}
        className="flex cursor-pointer items-center gap-1.5 text-[12.5px] font-medium text-text-secondary hover:text-text"
      >
        <ArrowLeft size={13} /> Database designs
      </button>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-md bg-[var(--accent-soft)] text-[var(--accent-text)]">
              <Database size={14} />
            </span>
            <h1 className="truncate text-[19px] font-semibold tracking-tight text-text">{overview.project.name}</h1>
            <Badge tone="violet">Phase 2</Badge>
            <Badge tone={overview.validationStatus === 'ok' ? 'success' : 'danger'}>
              {overview.validationStatus === 'ok' ? <ShieldCheck size={11} /> : <ShieldAlert size={11} />}
              {overview.validationStatus === 'ok' ? 'validated' : `${overview.stats.validationErrors} errors`}
            </Badge>
          </div>
          <p className="mt-1 text-[12.5px] text-text-secondary">
            Domain model → physical PostgreSQL schema, with validation, versioning and approval.
          </p>
        </div>
        <div className="w-52 shrink-0">
          <div className="flex items-center justify-between text-[11px] text-text-subtle">
            <span>Architecture completion</span>
            <span className="mono-num">{overview.progress}%</span>
          </div>
          <Progress value={overview.progress} className="mt-1.5" tone={overview.validationStatus === 'ok' ? 'accent' : 'warning'} />
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[228px_1fr]">
        <nav aria-label="Database architecture sections" className="lg:sticky lg:top-4 lg:self-start">
          <div className="flex gap-1 overflow-x-auto rounded-md border border-border bg-surface p-1.5 lg:flex-col lg:overflow-visible">
            {grouped.map(([group, items]) => (
              <div key={group} className="flex shrink-0 gap-1 lg:flex-col">
                <p className="hidden px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-text-subtle lg:block">
                  {GROUPS[group]}
                </p>
                {items.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => change(item.id)}
                    aria-current={section === item.id ? 'page' : undefined}
                    className={cn(
                      'whitespace-nowrap rounded-md px-2.5 py-1.5 text-left text-[12.5px] font-medium transition-colors',
                      section === item.id
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'text-text-secondary hover:bg-surface-3 hover:text-text',
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </nav>

        <div className="min-w-0">
          {section === 'overview' && <OverviewSection projectId={projectId} onChanged={bump} />}
          {section === 'import' && <ImportSection projectId={projectId} onChanged={bump} />}
          {section === 'entities' && <EntitiesSection projectId={projectId} onChanged={bump} />}
          {section === 'attributes' && <AttributesSection projectId={projectId} onChanged={bump} />}
          {section === 'relationships' && <RelationshipsSection projectId={projectId} onChanged={bump} />}
          {section === 'diagram' && <ErDiagramSection projectId={projectId} onChanged={bump} />}
          {section === 'schema' && <SchemaSection projectId={projectId} onChanged={bump} />}
          {section === 'normalization' && <NormalizationSection projectId={projectId} />}
          {section === 'indexes' && <IndexesSection projectId={projectId} onChanged={bump} />}
          {section === 'sql' && <SqlSection projectId={projectId} />}
          {section === 'docs' && <DocsSection projectId={projectId} />}
          {section === 'versions' && <VersionsSection projectId={projectId} onChanged={bump} />}
          {section === 'approval' && <ApprovalSection projectId={projectId} onChanged={bump} />}
        </div>
      </div>
    </div>
  )
}
