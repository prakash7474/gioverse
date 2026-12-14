import { ArrowLeft, Database } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Progress } from '@/components/common/Progress'
import { Skeleton } from '@/components/common/Spinner'
import { ErrorState } from '@/components/common/States'
import { Tabs } from '@/components/common/Tabs'
import { ProjectStatusBadge } from '@/components/common/Badges'
import { DiscoveryTab } from '@/components/workspace/DiscoveryTab'
import { DomainTab } from '@/components/workspace/DomainTab'
import { OverviewTab } from '@/components/workspace/OverviewTab'
import { RequirementsTab } from '@/components/workspace/RequirementsTab'
import { RolesTab } from '@/components/workspace/RolesTab'
import { RulesTab, RisksTab } from '@/components/workspace/RulesRisksTab'
import { SrsTab } from '@/components/workspace/SrsTab'
import { useAsync } from '@/hooks/useAsync'
import { getProject } from '@/services/api'

const TABS = ['overview', 'discovery', 'roles', 'requirements', 'domain', 'rules', 'risks', 'srs'] as const
type TabId = (typeof TABS)[number]

export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const initial = TABS.includes(searchParams.get('tab') as TabId) ? (searchParams.get('tab') as TabId) : 'overview'
  const [tab, setTab] = useState<TabId>(initial)

  const { data: project, loading, error, refetch } = useAsync(() => (id ? getProject(id) : Promise.reject(new Error('Missing project'))), [id])

  const items = useMemo(() => {
    const c = project?.counts
    return [
      { id: 'overview', label: 'Overview' },
      { id: 'discovery', label: 'Discovery', count: c?.openQuestions ?? 0 },
      { id: 'roles', label: 'Roles', count: c?.roles ?? 0 },
      { id: 'requirements', label: 'Requirements', count: c ? c.functionalRequirements + c.nonFunctionalRequirements : 0 },
      { id: 'domain', label: 'Domain', count: c?.entities ?? 0 },
      { id: 'rules', label: 'Business Rules', count: c?.businessRules ?? 0 },
      { id: 'risks', label: 'Risks', count: c?.risks ?? 0 },
      { id: 'srs', label: 'SRS', count: c?.documents ?? 0 },
    ]
  }, [project])

  function change(next: string) {
    const t = next as TabId
    setTab(t)
    setSearchParams(t === 'overview' ? {} : { tab: t }, { replace: true })
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-5 py-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="mt-3 h-2 w-48" />
        <div className="mt-6 space-y-3"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
      </div>
    )
  }
  if (error || !project) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-10">
        <div className="card"><ErrorState title="Project not available" description={error ?? 'This project may have been deleted or you do not have access.'} onRetry={() => navigate('/projects')} /></div>
      </div>
    )
  }
  const bump = () => refetch()

  return (
    <div className="mx-auto max-w-6xl px-5 py-6">
      <button onClick={() => navigate('/projects')} className="flex cursor-pointer items-center gap-1.5 text-[12.5px] font-medium text-text-secondary hover:text-text">
        <ArrowLeft size={13} /> All projects
      </button>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-2xl">
          <div className="flex items-center gap-2.5">
            <h1 className="truncate text-[19px] font-semibold tracking-tight text-text">{project.name}</h1>
            <ProjectStatusBadge status={project.status} />
          </div>
          <p className="mt-1 line-clamp-2 text-[13px] text-text-secondary">{project.description || project.problemStatement || 'No description yet — complete the brief in Overview.'}</p>
        </div>
        <div className="w-48 shrink-0">
          <div className="flex items-center justify-between text-[11px] text-text-subtle"><span>Completion</span><span className="mono-num">{Math.round(project.progress)}%</span></div>
          <Progress value={project.progress} className="mt-1.5" />
          <button
            onClick={() => navigate(`/projects/${project.id}/database`)}
            className="mt-2 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border bg-surface px-2 py-1.5 text-[11.5px] font-medium text-text-secondary transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent-text)]"
          >
            <Database size={12} /> Phase 2 database design
          </button>
        </div>
      </div>

      <div className="mt-5 overflow-x-auto">
        <Tabs items={items} value={tab} onChange={change} />
      </div>

      <div className="mt-5">
        {tab === 'overview' && <OverviewTab project={project} onChanged={bump} />}
        {tab === 'discovery' && <DiscoveryTab projectId={project.id} onChanged={bump} />}
        {tab === 'roles' && <RolesTab projectId={project.id} onChanged={bump} />}
        {tab === 'requirements' && <RequirementsTab projectId={project.id} onChanged={bump} />}
        {tab === 'domain' && <DomainTab projectId={project.id} onChanged={bump} />}
        {tab === 'rules' && <RulesTab projectId={project.id} onChanged={bump} />}
        {tab === 'risks' && <RisksTab projectId={project.id} onChanged={bump} />}
        {tab === 'srs' && <SrsTab projectId={project.id} projectName={project.name} onChanged={bump} />}
      </div>
    </div>
  )
}
