import type { Priority, ProjectStatus, RequirementStatus } from '@/types'
import { Badge, type BadgeTone } from './Badge'

const PROJECT_STATUS: Record<ProjectStatus, { label: string; tone: BadgeTone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  active: { label: 'Active', tone: 'accent' },
  in_review: { label: 'In review', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  archived: { label: 'Archived', tone: 'neutral' },
}

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const c = PROJECT_STATUS[status] ?? { label: status, tone: 'neutral' as const }
  return <Badge tone={c.tone}>{c.label}</Badge>
}

const REQ_STATUS: Record<RequirementStatus, { label: string; tone: BadgeTone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  proposed: { label: 'Proposed', tone: 'violet' },
  confirmed: { label: 'Confirmed', tone: 'accent' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
}

export function RequirementStatusBadge({ status }: { status: RequirementStatus }) {
  const c = REQ_STATUS[status] ?? { label: status, tone: 'neutral' as const }
  return <Badge tone={c.tone}>{c.label}</Badge>
}

const PRIORITY_TONE: Record<Priority, BadgeTone> = {
  low: 'neutral',
  medium: 'accent',
  high: 'warning',
  critical: 'danger',
}

export function PriorityBadge({ value }: { value: Priority }) {
  return <Badge tone={PRIORITY_TONE[value]}>{value[0].toUpperCase() + value.slice(1)}</Badge>
}

export function SourceBadge({ source }: { source: 'manual' | 'ai' }) {
  return source === 'ai'
    ? <Badge tone="violet">AI suggestion</Badge>
    : <Badge tone="neutral">Manual</Badge>
}
