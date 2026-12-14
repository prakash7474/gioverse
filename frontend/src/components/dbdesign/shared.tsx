import { Badge, type BadgeTone } from '@/components/common/Badge'
import type { Cardinality, EntityKind, NormalizationFinding, ValidationIssue } from '@/types/dbdesign'
import type { RequirementStatus } from '@/types'

const STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  proposed: { label: 'Proposed', tone: 'violet' },
  confirmed: { label: 'Confirmed', tone: 'accent' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
  in_review: { label: 'In review', tone: 'warning' },
}

export function StatusBadge({ status }: { status: RequirementStatus | string }) {
  const c = STATUS[status] ?? { label: status, tone: 'neutral' as BadgeTone }
  return <Badge tone={c.tone}>{c.label}</Badge>
}

const ENTITY_TYPE: Record<EntityKind, { label: string; tone: BadgeTone }> = {
  core: { label: 'Core', tone: 'accent' },
  supporting: { label: 'Supporting', tone: 'neutral' },
  associative: { label: 'Associative', tone: 'violet' },
  value_object: { label: 'Value object', tone: 'info' },
  reference: { label: 'Reference data', tone: 'neutral' },
  external: { label: 'External', tone: 'warning' },
}

export function EntityTypeBadge({ type }: { type: EntityKind | string }) {
  const c = ENTITY_TYPE[type as EntityKind] ?? { label: type, tone: 'neutral' as BadgeTone }
  return <Badge tone={c.tone}>{c.label}</Badge>
}

export const CARDINALITY_LABEL: Record<Cardinality, string> = {
  'one-to-one': '1 — 1',
  'one-to-many': '1 — N',
  'many-to-one': 'N — 1',
  'many-to-many': 'M — N',
}

export function CardinalityBadge({ cardinality }: { cardinality: Cardinality | string }) {
  return <Badge tone="info">{CARDINALITY_LABEL[cardinality as Cardinality] ?? cardinality}</Badge>
}

export function IssueBadge({ severity }: { severity: ValidationIssue['severity'] }) {
  const tone: BadgeTone = severity === 'error' ? 'danger' : severity === 'warning' ? 'warning' : 'neutral'
  return <Badge tone={tone}>{severity}</Badge>
}

export function FindingBadge({ finding }: { finding: NormalizationFinding }) {
  const tone: BadgeTone =
    finding.status === 'violation' ? 'danger' : finding.status === 'review' ? 'warning' : 'success'
  return <Badge tone={tone}>{finding.status}</Badge>
}

export function SensitivityDot({ value }: { value?: string }) {
  if (!value || value === 'public' || value === 'internal') return null
  const tone: BadgeTone = value === 'regulated' ? 'danger' : value === 'pii' ? 'warning' : 'violet'
  return <Badge tone={tone}>{value}</Badge>
}

export const TYPE_OPTIONS = [
  'uuid', 'integer', 'bigint', 'decimal', 'string', 'text',
  'boolean', 'date', 'time', 'timestamp', 'json', 'enum',
] as const

export function PageNote({ children }: { children: React.ReactNode }) {
  return <p className="max-w-3xl text-[12.5px] leading-relaxed text-text-secondary">{children}</p>
}

export function Toolbar({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-2">{children}</div>
}
