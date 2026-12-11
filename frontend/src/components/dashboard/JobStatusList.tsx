import { Link } from 'react-router-dom'
import type { ProcessingJob } from '@/types'
import { formatRelative } from '@/utils/format'
import { Progress } from '@/components/common/Progress'
import { StatusPill } from '@/components/common/StatusPill'
import { cn } from '@/utils/cn'

export function JobStatusList({ jobs, compact = false }: { jobs: ProcessingJob[]; compact?: boolean }) {
  if (jobs.length === 0) {
    return (
      <p className="py-6 text-center text-[12.5px] text-text-subtle">
        No processing jobs right now.
      </p>
    )
  }

  return (
    <ul className={cn('divide-y divide-[var(--border)]', compact && 'max-h-72 overflow-y-auto')}>
      {jobs.map((job) => {
        const content = (
          <div className="px-5 py-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium text-text">{job.name}</p>
                <p className="mt-0.5 truncate text-[11.5px] text-text-subtle">
                  {job.detail} · {formatRelative(job.startedAt)}
                </p>
              </div>
              <StatusPill status={job.status} />
            </div>
            {job.status !== 'completed' && (
              <div className="mt-2.5 flex items-center gap-2.5">
                <Progress
                  value={job.progress}
                  tone={job.status === 'failed' ? 'danger' : 'accent'}
                  className="flex-1"
                />
                <span className="mono-num w-9 text-right text-[11px] text-text-subtle">
                  {job.progress}%
                </span>
              </div>
            )}
          </div>
        )

        return (
          <li key={job.id}>
            {job.analysisId ? (
              <Link to={`/analysis/${job.analysisId}`} className="block hover:bg-surface-2">
                {content}
              </Link>
            ) : (
              content
            )}
          </li>
        )
      })}
    </ul>
  )
}
