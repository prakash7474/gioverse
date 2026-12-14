import type { RequirementStatus } from './index'

export type DbDataType =
  | 'uuid' | 'integer' | 'bigint' | 'decimal' | 'string' | 'text' | 'boolean'
  | 'date' | 'time' | 'timestamp' | 'json' | 'enum'

export type EntityKind = 'core' | 'supporting' | 'associative' | 'value_object' | 'reference' | 'external'
export type Persistence = 'logical' | 'persisted' | 'external'
export type Cardinality = 'one-to-one' | 'one-to-many' | 'many-to-one' | 'many-to-many'
export type ReferentialBehavior = 'cascade' | 'restrict' | 'set_null' | 'no_action'
export type Optionality = 'required' | 'optional'
export type Sensitivity = 'public' | 'internal' | 'confidential' | 'pii' | 'regulated'

export interface DbEntityAttribute {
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
  sensitivity?: string
  enumValues?: string[]
  references?: { entity?: string; attribute?: string } | null
}

export interface DbEntity {
  id: string
  projectId: string
  name: string
  description: string
  businessPurpose: string
  entityType: EntityKind
  attributes: DbEntityAttribute[]
  relationships: { to: string; type: string; description: string }[]
  ownership: string
  lifecycle: string
  persistence: Persistence
  sourceRequirementIds: string[]
  diagramX: number
  diagramY: number
  status: RequirementStatus
  createdAt: string
  updatedAt: string
}

export interface DbRelationship {
  id: string
  projectId: string
  sourceEntityId: string
  targetEntityId: string
  sourceName?: string | null
  targetName?: string | null
  name: string
  cardinality: Cardinality
  sourceOptionality: Optionality
  targetOptionality: Optionality
  ownership: string
  referentialBehavior: ReferentialBehavior
  businessMeaning: string
  description: string
  uncertain: boolean
  fkColumn: string
  junctionTableName: string
  status: RequirementStatus
  createdAt: string
  updatedAt: string
}

export interface DbColumn {
  name: string
  type: string
  columnType?: string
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
  sourceAttribute?: string
  onDelete?: string
}

export interface DbIndexDef {
  name: string
  columns: string[]
  unique?: boolean
  partial?: string
  reason?: string
  suggested?: boolean
}

export interface DbTable {
  id: string
  projectId: string
  entityId: string | null
  name: string
  description: string
  kind: 'entity' | 'junction' | 'reference'
  columns: DbColumn[]
  indexes: DbIndexDef[]
  checks: { name: string; expression: string }[]
  createdAt: string
  updatedAt: string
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

export interface DbValidation {
  issues: ValidationIssue[]
  errors: number
  warnings: number
  recommendations: number
  status: 'ok' | 'blocked'
  generatedAt: string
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
}

export interface DbAnalysis {
  validation: DbValidation
  normalization: NormalizationFinding[]
  indexSuggestions: { table: string; indexes: DbIndexDef[] }[]
}

export interface DbDesignVersion {
  id: string
  projectId: string
  version: number
  title: string
  changeDescription: string
  status: 'draft' | 'in_review' | 'approved'
  sourceSrsVersion: number | null
  approvalIssues: ValidationIssue[]
  createdById: string
  approvedById: string | null
  createdAt: string
  approvedAt: string | null
  updatedAt: string
  snapshot?: { entities: DbEntity[]; relationships: DbRelationship[]; tables: DbTable[]; sourceSrsVersion: number | null }
}

export interface DesignSuggestion {
  id: string
  kind: 'entity' | 'attribute' | 'relationship' | 'index' | 'normalization' | 'constraint' | 'question'
  title: string
  rationale: string
  payload: Record<string, unknown>
  status: 'proposed' | 'accepted' | 'dismissed'
  createdAt: string
}

export interface DbOverview {
  project: { id: string; name: string; status: string }
  stats: {
    entities: number
    persistedEntities: number
    approvedEntities: number
    attributes: number
    relationships: number
    tables: number
    columns: number
    versions: number
    approvedVersions: number
    validationErrors: number
    validationWarnings: number
  }
  progress: number
  steps: { key: string; label: string; done: boolean; hint: string }[]
  validationStatus: 'ok' | 'blocked'
  latestVersions: DbDesignVersion[]
  phase1Links: Record<string, string>
}

export interface DbImportPayload {
  project: { id: string; name: string; status: string; description: string; problemStatement: string; targetAudience: string; objectives: string; constraints: string; techPreferences: string }
  ready: boolean
  gate: {
    approvedFunctionalRequirements: number
    totalFunctionalRequirements: number
    approvedNonFunctionalRequirements: number
    approvedSrsVersion: number | null
    confirmedBusinessRules: number
    openDiscoveryQuestions: number
  }
  missingInformation: string[]
  conflictingRequirements: string[]
  functionalRequirements: { id: string; code: string; title: string; description: string; module: string; role: string; priority: string; status: string; source: string }[]
  nonFunctionalRequirements: { id: string; code: string; category: string; title: string; requirement: string; metric: string; target: string; status: string }[]
  domainInventory: { id: string; name: string; status: string; persistence: string; sourceRequirementIds: string[] }[]
  businessRules: { id: string; code: string; category: string; title: string; description: string; enforcement: string; status: string }[]
  roles: { id: string; name: string }[]
  risks: { id: string; code: string; title: string; severity: string; status: string }[]
  assumptions: { id: string; statement: string; status: string }[]
  documents: { id: string; version: number; status: string }[]
  candidateEntities: { name: string; source: string; evidence: string }[]
  phase1Links: Record<string, string>
  importedCandidateEntities?: string[]
}

export interface DiagramNode {
  id: string
  name: string
  entityType: string
  persistence: string
  status: string
  tableName: string | null
  x: number
  y: number
  attributes: { name: string; detail: string }[]
  attributeCount: number
  columns: { name: string; type: string; primaryKey: boolean; foreignKey: boolean; references: { table: string; column: string } | null }[]
}

export interface DiagramEdge {
  id: string
  sourceId: string
  targetId: string
  name: string
  cardinality: Cardinality
  label: string
  referentialBehavior: string
  uncertain: boolean
  junctionTableName: string
  fkColumn: string
  status: string
  description: string
}

export interface DiagramPayload {
  level: 'conceptual' | 'logical' | 'physical'
  nodes: DiagramNode[]
  edges: DiagramEdge[]
}

export interface DbCatalog {
  dataTypes: string[]
  cardinalities: Cardinality[]
  referentialBehaviors: ReferentialBehavior[]
  optionalities: Optionality[]
  entityTypes: EntityKind[]
  persistences: Persistence[]
  statuses: RequirementStatus[]
  sensitivities: Sensitivity[]
  pgTypeMap: Record<string, string>
}
