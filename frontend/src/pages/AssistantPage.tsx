import {
  Info,
  MessageSquareText,
  Sparkles,
  Trash2,
  Workflow as WorkflowIcon,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { PageBody, PageHeader } from '@/components/layout/PageHeader'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Spinner } from '@/components/common/Spinner'
import { EmptyState } from '@/components/common/States'
import { ChatComposer } from '@/components/chat/ChatComposer'
import { ChatMessageList, QueryHistory } from '@/components/chat/ChatMessageList'
import { useProjects } from '@/context/ProjectContext'
import { useAsync } from '@/hooks/useAsync'
import {
  executeWorkflow,
  getChatHistory,
  listJobs,
  sendAssistantQuery,
  suggestedQueries,
} from '@/services/assistant'
import { listDatasets } from '@/services/projects'
import type { ChatMessage, Workflow } from '@/types'

export function AssistantPage() {
  const { activeProject, projects } = useProjects()
  const projectId = activeProject?.id ?? null
  const location = useLocation()
  const navigate = useNavigate()

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [executingWorkflowId, setExecutingWorkflowId] = useState<string | null>(null)
  const [selectedDatasetIds, setSelectedDatasetIds] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  const scrollRef = useRef<HTMLDivElement>(null)
  const pendingQuery = useRef<string | null>(
    (location.state as { query?: string } | null)?.query ?? null,
  )

  const datasets = useAsync(() => listDatasets(projectId ?? undefined), [projectId])
  const jobs = useAsync(() => listJobs(), [])

  useEffect(() => {
    if (!projectId) return
    let cancelled = false
    setHistoryLoading(true)
    getChatHistory(projectId)
      .then((history) => {
        if (!cancelled) setMessages(history)
      })
      .catch(() => {
        if (!cancelled) setMessages([])
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [projectId])

  const sendMessage = useCallback(
    async (content: string) => {
      if (!projectId) return
      setBusy(true)
      setError(null)
      const userMessage: ChatMessage = {
        id: `local-${Date.now()}`,
        role: 'user',
        content,
        createdAt: new Date().toISOString(),
      }
      setMessages((prev) => [...prev, userMessage])

      try {
        const reply = await sendAssistantQuery(projectId, content, selectedDatasetIds)
        setMessages((prev) => [...prev, reply])
      } catch (e) {
        setError(
          e instanceof Error
            ? e.message
            : 'The assistant could not be reached. Check that the backend is running.',
        )
      } finally {
        setBusy(false)
      }
    },
    [projectId, selectedDatasetIds],
  )

  useEffect(() => {
    if (pendingQuery.current && projectId && !historyLoading) {
      const query = pendingQuery.current
      pendingQuery.current = null
      void sendMessage(query)
    }
  }, [projectId, historyLoading, sendMessage])

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, busy])

  const handleExecute = async (workflow: Workflow) => {
    if (!projectId) return
    setExecutingWorkflowId(workflow.id)
    try {
      const { analysisId } = await executeWorkflow(projectId, workflow)
      setMessages((prev) =>
        prev.map((message) =>
          message.workflow?.id === workflow.id
            ? { ...message, analysisId }
            : message,
        ),
      )
      navigate(`/analysis/${analysisId}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start the workflow')
    } finally {
      setExecutingWorkflowId(null)
    }
  }

  const runningJobs = (jobs.data ?? []).filter((j) => j.status === 'running')

  if (projects.length === 0) {
    return (
      <>
        <PageHeader
          title="AI GIS Assistant"
          description="Ask spatial questions in plain language and review the proposed GIS workflow before anything runs."
        />
        <PageBody>
          <EmptyState
            icon={MessageSquareText}
            title="Create a project first"
            description="The assistant works inside a project context so it can see your datasets."
            action={
              <Button variant="primary" size="sm" onClick={() => navigate('/projects')}>
                Go to projects
              </Button>
            }
          />
        </PageBody>
      </>
    )
  }

  return (
    <>
      <div className="flex h-full min-h-0 flex-col overflow-hidden">
        <PageHeader
          title="AI GIS Assistant"
          description="Describe the spatial question you want answered. The assistant proposes a step-by-step GIS workflow for your review — nothing executes until you confirm."
          actions={
            <Badge tone="accent">
              {activeProject?.name ?? 'No project'}
            </Badge>
          }
        />

        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-h-0 flex-col border-border lg:border-r">
          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8">
            <div className="mx-auto max-w-3xl space-y-6">
              {historyLoading ? (
                <div className="flex items-center justify-center gap-2.5 py-24 text-[13px] text-text-subtle">
                  <Spinner size={15} /> Loading conversation…
                </div>
              ) : messages.length === 0 ? (
                <div className="space-y-5 py-6">
                  <div className="rounded-xl border border-border bg-surface px-5 py-5">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--accent)] text-white">
                        <Sparkles size={15} />
                      </span>
                      <div>
                        <h2 className="text-[14.5px] font-semibold text-text">
                          What would you like to find on the map?
                        </h2>
                        <p className="text-[12.5px] text-text-secondary">
                          Available datasets: {datasets.data?.length ?? 0} in this project
                        </p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-wide text-text-subtle">
                      Try an example
                    </p>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {suggestedQueries.map((suggestion) => (
                        <button
                          key={suggestion.query}
                          onClick={() => void sendMessage(suggestion.query)}
                          className="cursor-pointer rounded-lg border border-border bg-surface px-3.5 py-3 text-left transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)]"
                        >
                          <span className="block text-[11px] font-semibold uppercase tracking-wide text-[var(--accent-text)]">
                            {suggestion.label}
                          </span>
                          <span className="mt-1 block text-[12.5px] leading-snug text-text-secondary">
                            {suggestion.query}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <ChatMessageList
                  messages={messages}
                  onExecuteWorkflow={handleExecute}
                  executingWorkflowId={executingWorkflowId}
                />
              )}

              {busy && (
                <div className="flex items-center gap-2.5 pl-8 text-[12.5px] text-text-subtle">
                  <Spinner size={14} />
                  Analysing your datasets and drafting a workflow…
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-[color-mix(in_srgb,var(--danger)_35%,transparent)] bg-[var(--danger-soft)] px-3.5 py-3 text-[12.5px] text-[var(--danger)]">
                  <Info size={14} className="mt-0.5 shrink-0" />
                  {error}
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-border bg-surface px-4 py-4 sm:px-8">
            <div className="mx-auto max-w-3xl">
              <ChatComposer
                datasets={datasets.data ?? []}
                selectedDatasetIds={selectedDatasetIds}
                onToggleDataset={(id) =>
                  setSelectedDatasetIds((prev) =>
                    prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id],
                  )
                }
                onSend={(content) => void sendMessage(content)}
                busy={busy}
              />
            </div>
          </div>
        </div>

        <aside className="hidden min-h-0 flex-col overflow-y-auto bg-surface lg:flex">
          <AsideSection title="Query history" description="Previous questions in this session">
            <QueryHistory items={messages} />
          </AsideSection>

          <AsideSection title="Active datasets" description="Scope the assistant can reference">
            {(datasets.data ?? []).length === 0 ? (
              <p className="text-[12.5px] text-text-subtle">
                No datasets yet — upload data in the Data Explorer.
              </p>
            ) : (
              <ul className="space-y-2">
                {(datasets.data ?? []).slice(0, 6).map((dataset) => {
                  const active =
                    selectedDatasetIds.length === 0 ||
                    selectedDatasetIds.includes(dataset.id)
                  return (
                    <li key={dataset.id} className="flex items-center gap-2">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          active ? 'bg-[var(--success)]' : 'bg-text-subtle'
                        }`}
                      />
                      <span className="min-w-0 flex-1 truncate text-[12px] text-text-secondary">
                        {dataset.name}
                      </span>
                      <span className="mono-num text-[10.5px] text-text-subtle">
                        {dataset.format.toUpperCase()}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
            <p className="mt-3 text-[11px] text-text-subtle">
              Leave all unselected to let the assistant choose automatically.
            </p>
          </AsideSection>

          <AsideSection title="Analysis status" description="Jobs currently running">
            {runningJobs.length === 0 ? (
              <div className="flex items-center gap-2 text-[12.5px] text-text-subtle">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" />
                No workflows running
              </div>
            ) : (
              <ul className="space-y-3">
                {runningJobs.map((job) => (
                  <li key={job.id} className="rounded-lg border border-border bg-surface-2 p-3">
                    <div className="flex items-center gap-2">
                      <WorkflowIcon size={13} className="text-[var(--accent)]" />
                      <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-text">
                        {job.name}
                      </span>
                      <span className="mono-num text-[11px] text-text-subtle">
                        {job.progress}%
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11.5px] text-text-subtle">{job.detail}</p>
                    {job.analysisId && (
                      <button
                        onClick={() => navigate(`/analysis/${job.analysisId}`)}
                        className="mt-2 cursor-pointer text-[12px] font-medium text-[var(--accent-text)] hover:underline"
                      >
                        View progress
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </AsideSection>

          <div className="mt-auto border-t border-border p-4">
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-center"
              icon={<Trash2 size={13} />}
              onClick={() => setMessages([])}
            >
              Clear conversation
            </Button>
          </div>
        </aside>
        </div>
      </div>
    </>
  )
}

function AsideSection({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section className="border-b border-border px-4 py-4">
      <h3 className="text-[13px] font-semibold text-text">{title}</h3>
      <p className="mt-0.5 text-[11.5px] text-text-secondary">{description}</p>
      <div className="mt-3">{children}</div>
    </section>
  )
}
