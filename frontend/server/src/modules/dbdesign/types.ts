/**
 * Shared Phase 2 types. Attributes, columns and indexes are stored as JSON
 * text on the Prisma rows (portable across SQLite/PostgreSQL), so these
 * interfaces are the single source of truth for their shape.
 */

export type DataType =
  | 'uuid' | 'integer' | 'bigint' | 'decimal' | 'string' | 'text' | 'boolean'
  | 'date' | 'time' | 'timestamp' | 'json' | 'enum'

export type Sensitivity = 'public' | 'internal' | 'confidential' | 'pii' | 'regulated'

export interface EntityAttributeFull {
  name: string
  type: string
  required: boolean
  length?: number | null
  precision?: number | null
  scale?: number | null
  description?: string
  defaultValue?: string
  example?: string
  unique?: boolean
  primaryKey?: boolean
  foreignKey?: boolean
  nullable?: boolean
  validation?: string
  sensitivity?: Sensitivity | string
  enumValues?: string[]
  /** FK target when foreignKey is set: { entityId|entityName, attribute } */
  references?: { entity?: string; attribute?: string } | null
}

export interface DbColumn {
  name: string
  type: string // domain type (uuid, string, enum, ...) or raw pg type when columnType set
  columnType?: string // explicit PostgreSQL type override
  length?: number | null
  precision?: number | null
  scale?: number | null
  nullable: boolean
  primaryKey?: boolean
  unique?: boolean
  defaultValue?: string
  enumName?: string
  enumValues?: string[]
  references?: { table: string; column: string; relationshipId?: string } | null
  check?: string
  description?: string
  sensitivity?: string
  example?: string
  /** Legacy Phase 1 attribute name this column was generated from (traceability). */
  sourceAttribute?: string
}

export interface DbIndexDef {
  name: string
  columns: string[]
  unique?: boolean
  partial?: string
  reason?: string
  suggested?: boolean
}

export interface DbCheckDef {
  name: string
  expression: string
}

export type IssueSeverity = 'error' | 'warning' | 'recommendation'

export interface ValidationIssue {
  severity: IssueSeverity
  code: string
  message: string
  entity?: string
  table?: string
  attribute?: string
  suggestion?: string
}

export interface NormalizationFinding {
  entity: string
  table: string
  level: '1NF' | '2NF' | '3NF' | 'BCNF' | 'over-normalization' | 'denormalization'
  status: 'pass' | 'violation' | 'review'
  explanation: string
  issue?: string
  suggestion?: string
  impact?: string
  accepted?: boolean
}

export interface DesignSuggestion {
  id: string
  kind: 'entity' | 'attribute' | 'relationship' | 'index' | 'normalization' | 'constraint' | 'question'
  title: string
  rationale: string
  /** Structured payload applied on accept; never applied automatically. */
  payload: Record<string, unknown>
  status: 'proposed' | 'accepted' | 'dismissed'
  createdAt: string
}

export const DOMAIN_TYPES: DataType[] = [
  'uuid', 'integer', 'bigint', 'decimal', 'string', 'text', 'boolean',
  'date', 'time', 'timestamp', 'json', 'enum',
]

/** Domain type → PostgreSQL type (length/precision applied by the SQL emitter). */
export const PG_TYPE_MAP: Record<string, string> = {
  uuid: 'uuid',
  integer: 'integer',
  bigint: 'bigint',
  decimal: 'numeric',
  numeric: 'numeric',
  string: 'character varying',
  varchar: 'character varying',
  text: 'text',
  boolean: 'boolean',
  date: 'date',
  time: 'time',
  datetime: 'timestamp with time zone',
  timestamp: 'timestamp with time zone',
  timestamptz: 'timestamp with time zone',
  json: 'jsonb',
  jsonb: 'jsonb',
  identifier: 'uuid',
  enum: 'text', // enum columns use a CREATE TYPE unless enumName is set
  serial: 'serial',
  bigserial: 'bigserial',
}

export function pgTypeFor(col: DbColumn): string {
  if (col.columnType) return col.columnType
  const base = PG_TYPE_MAP[(col.type || 'string').toLowerCase()] ?? 'character varying'
  if (base === 'character varying') return `character varying(${col.length ?? 255})`
  if (base === 'numeric') {
    if (col.precision != null) return col.scale != null ? `numeric(${col.precision},${col.scale})` : `numeric(${col.precision})`
    return 'numeric'
  }
  if (col.enumName) return `"${col.enumName}"`
  return base
}
