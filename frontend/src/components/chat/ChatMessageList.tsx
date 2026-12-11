import { ArrowUpRight, Info, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { ChatMessage, Workflow } from '@/types'
import { formatDateTime } from '@/utils/format'
import { Badge } from '@/components/common/Badge'
import { WorkflowPreview } from './WorkflowPreview'

interface ChatMessageListProps {
  messages: ChatMessage[]
  onExecuteWorkflow: (workflow: Workflow) => void
  executingWorkflowId: string | null
}

export function ChatMessageList({
  messages,
  onExecuteWorkflow,
  executingWorkflowId,
}: ChatMessageListProps) {
  if (messages.length === 0) return null

  return (
    <div className="space-y-6">
      {messages.map((message) =>
        message.role === 'user' ? (
          <div key={message.id} className="flex justify-end">
            <div className="max-w-[640px] rounded-xl rounded-br-sm border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-3">
              <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-text">
                {message.content}
              </p>
              <p className="mt-1.5 text-right text-[10.5px] text-text-subtle">
                {formatDateTime(message.createdAt)}
              </p>
            </div>
          </div>
        ) : (
          <div key={message.id} className="max-w-[820px]">
            <div className="mb-1.5 flex items-center gap-2">
              <span className="grid h-6 w-6 place-items-center rounded-md bg-[var(--accent)] text-white">
                <Sparkles size={12} />
              </span>
              <span className="text-[12.5px] font-semibold text-text">Gioverse</span>
              <span className="text-[11px] text-text-subtle">
                {formatDateTime(message.createdAt)}
              </span>
            </div>

            <div className="ml-8">
              <div className="rounded-xl rounded-tl-sm border border-border bg-surface px-4 py-3.5">
                <p className="text-[13.5px] leading-relaxed text-text">
                  {message.content}
                </p>

                {message.disclaimer && (
                  <p className="mt-3 flex items-start gap-1.5 rounded-md border border-border bg-surface-2 px-2.5 py-2 text-[11.5px] leading-snug text-text-secondary">
                    <Info size={12} className="mt-0.5 shrink-0 text-text-subtle" />
                    {message.disclaimer}
                  </p>
                )}

                {message.analysisId && (
                  <Link
                    to={`/analysis/${message.analysisId}`}
                    className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--accent-text)] hover:underline"
                  >
                    View analysis progress and results
                    <ArrowUpRight size={13} />
                  </Link>
                )}
              </div>

              {message.workflow && (
                <div className="mt-3">
                  <WorkflowPreview
                    workflow={message.workflow}
                    executing={executingWorkflowId === message.workflow.id}
                    onExecute={onExecuteWorkflow}
                  />
                </div>
              )}
            </div>
          </div>
        ),
      )}
    </div>
  )
}

export function QueryHistory({ items }: { items: ChatMessage[] }) {
  const queries = items.filter((m) => m.role === 'user')
  if (queries.length === 0) return null

  return (
    <div>
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-text-subtle">
        Recent queries
      </p>
      <ul className="space-y-1.5">
        {queries.slice(-5).reverse().map((query) => (
          <li
            key={query.id}
            className="line-clamp-2 rounded-md border border-border bg-surface-2 px-2.5 py-2 text-[11.5px] leading-snug text-text-secondary"
          >
            {query.content}
          </li>
        ))}
      </ul>
      <Badge tone="neutral" className="mt-3">
        {queries.length} total
      </Badge>
    </div>
  )
}
