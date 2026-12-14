export type ID = string

export type ThemeMode = 'light' | 'dark'

export interface AuthUser {
  id: ID
  name: string
  email: string
  createdAt?: string
}

export type ProjectStatus = 'draft' | 'active' | 'in_review' | 'approved' | 'archived'

export type RequirementStatus = 'draft' | 'proposed' | 'confirmed' | 'approved' | 'rejected'

export type Priority = 'low' | 'medium' | 'high' | 'critical'

export interface ProjectCounts {
  roles: number
  functionalRequirements: number
  nonFunctionalRequirements: number
  entities: number
  businessRules: number
  risks: number
  documents: number
  sessions: number
  confirmedRequirements: number
  openQuestions: number
}

export interface Project {
  id: ID
  ownerId: ID
  name: string
  description: string
  problemStatement: string
  targetAudience: string
  objectives: string
  expectedOutcomes: string
  techPreferences: string
  constraints: string
  status: ProjectStatus
  createdAt: string
  updatedAt: string
  archivedAt: string | null
  counts: ProjectCounts
  progress: number
}

export interface Role {
  id: ID
  name: string
  responsibilities: string
  permissions: string[]
  modules: string[]
  restrictions: string
  createdAt: string
  updatedAt: string
}

export interface FunctionalRequirement {
  id: ID
  code: string
  title: string
  description: string
  module: string
  role: string
  priority: Priority
  acceptanceCriteria: string[]
  dependencies: string
  status: RequirementStatus
  source: 'manual' | 'ai'
  createdAt: string
  updatedAt: string
}

export type NfrCategory =
  | 'security'
  | 'performance'
  | 'scalability'
  | 'availability'
  | 'reliability'
  | 'maintainability'
  | 'usability'
  | 'accessibility'
  | 'observability'

export interface NonFunctionalRequirement {
  id: ID
  code: string
  category: NfrCategory
  title: string
  requirement: string
  metric: string
  target: string
  acceptanceCriteria: string
  priority: Priority
  status: RequirementStatus
  createdAt: string
  updatedAt: string
}

export interface EntityAttribute {
  name: string
  type: string
  required: boolean
}

export interface EntityRelationship {
  to: string
  type: string
  description: string
}

export type EntityPersistence = 'logical' | 'persisted' | 'external'

export interface DomainEntity {
  id: ID
  name: string
  description: string
  attributes: EntityAttribute[]
  relationships: EntityRelationship[]
  ownership: string
  lifecycle: string
  persistence: EntityPersistence
  status: RequirementStatus
  createdAt: string
  updatedAt: string
}

export type RuleCategory =
  | 'validation'
  | 'authorization'
  | 'data'
  | 'workflow'
  | 'state'
  | 'exception'
  | 'integrity'

export interface BusinessRule {
  id: ID
  code: string
  category: RuleCategory
  title: string
  description: string
  enforcement: string
  priority: Priority
  status: RequirementStatus
  createdAt: string
  updatedAt: string
}

export type RiskCategory = 'technical' | 'business' | 'dependency' | 'integration'

export interface Risk {
  id: ID
  code: string
  category: RiskCategory
  title: string
  description: string
  severity: Priority
  likelihood: Priority
  mitigation: string
  owner: string
  status: 'open' | 'mitigated' | 'accepted' | 'closed'
  createdAt: string
  updatedAt: string
}

export interface Assumption {
  id: ID
  statement: string
  rationale: string
  status: 'unverified' | 'verified' | 'invalidated'
  createdAt: string
  updatedAt: string
}

export interface DiscoveryQuestion {
  id: ID
  category: string
  question: string
  rationale: string
  answer: string
  status: 'open' | 'answered' | 'dismissed'
  createdAt: string
  answeredAt: string | null
}

export type SuggestionKind = 'feature' | 'risk' | 'assumption' | 'ambiguity'

export interface Suggestion {
  id: ID
  kind: SuggestionKind
  title: string
  description: string
  rationale: string
  status: 'proposed' | 'accepted' | 'dismissed'
  createdAt: string
}

export interface DiscoverySession {
  id: ID
  projectId: ID
  status: 'active' | 'completed'
  provider: string
  summary: string
  createdAt: string
  completedAt: string | null
  questions: DiscoveryQuestion[]
  suggestions: Suggestion[]
}

export interface DocumentSection {
  id: ID
  key: string
  title: string
  content: string
  order: number
  edited: boolean
}

export type DocumentStatus = 'draft' | 'in_review' | 'approved'

export interface SrsDocument {
  id: ID
  projectId: ID
  version: number
  title: string
  status: DocumentStatus
  generatedAt: string
  updatedAt: string
  approvedAt: string | null
  approvedBy: string | null
  sections: DocumentSection[]
}

export interface DocumentVersion {
  id: ID
  version: number
  status: DocumentStatus
  generatedAt: string
  approvedAt: string | null
}

export interface AuditEntry {
  id: ID
  action: string
  entityType: string
  entityId: string
  summary: string
  createdAt: string
  userName: string
}

export interface DashboardActivity {
  id: ID
  action: string
  summary: string
  projectId: ID | null
  createdAt: string
}

export interface DashboardData {
  stats: {
    totalProjects: number
    inProgress: number
    completed: number
    pendingApprovals: number
    draftProjects: number
    inReview: number
    openQuestions: number
    functionalRequirements: number
    confirmedRequirements: number
    nonFunctionalRequirements: number
  }
  recentProjects: Project[]
  activity: DashboardActivity[]
}

export interface Catalog {
  permissions: string[]
  modules: string[]
}
