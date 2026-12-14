import { api, downloadFile } from './client'
import type {
  Assumption,
  AuditEntry,
  AuthUser,
  BusinessRule,
  Catalog,
  DashboardData,
  DiscoverySession,
  DomainEntity,
  DocumentVersion,
  FunctionalRequirement,
  NonFunctionalRequirement,
  Priority,
  Project,
  ProjectStatus,
  RequirementStatus,
  Risk,
  Role,
  SrsDocument,
} from '@/types'
import type {
  Cardinality,
  DbAnalysis,
  DbCatalog,
  DbColumn,
  DbDesignVersion,
  DbEntity,
  DbImportPayload,
  DbIndexDef,
  DbOverview,
  DbRelationship,
  DbTable,
  DesignSuggestion,
  DiagramPayload,
} from '@/types/dbdesign'

export interface AuthResponse { token: string; user: AuthUser }
export interface ProjectInput {
  name: string; description: string; problemStatement: string; targetAudience: string
  objectives: string; expectedOutcomes: string; techPreferences: string; constraints: string
}
export type FunctionalInput = Omit<FunctionalRequirement, 'id' | 'code' | 'createdAt' | 'updatedAt'>
export type NonFunctionalInput = Omit<NonFunctionalRequirement, 'id' | 'code' | 'createdAt' | 'updatedAt'>
export type RoleInput = Omit<Role, 'id' | 'createdAt' | 'updatedAt'>
export type EntityInput = Omit<DomainEntity, 'id' | 'createdAt' | 'updatedAt'>
export type RuleInput = Omit<BusinessRule, 'id' | 'code' | 'createdAt' | 'updatedAt'>
export type RiskInput = Omit<Risk, 'id' | 'code' | 'createdAt' | 'updatedAt'>
export type AssumptionInput = Pick<Assumption, 'statement' | 'rationale' | 'status'>

const p = (id: string) => `/projects/${id}`

// ── Auth ───────────────────────────────────────────────────────────────────
export const register = (name: string, email: string, password: string) =>
  api.post<AuthResponse>('/auth/register', { name, email, password })
export const login = (email: string, password: string) =>
  api.post<AuthResponse>('/auth/login', { email, password })
export const fetchMe = () => api.get<AuthUser>('/auth/me')
export const updateMe = (data: Partial<Pick<AuthUser, 'name' | 'email'>>) =>
  api.patch<AuthUser>('/auth/me', data)
export const changePassword = (currentPassword: string, newPassword: string) =>
  api.post<void>('/auth/change-password', { currentPassword, newPassword })

// ── Dashboard / catalog ────────────────────────────────────────────────────
export const fetchDashboard = () => api.get<DashboardData>('/dashboard')
export const fetchCatalog = () => api.get<Catalog>('/catalog')

// ── Projects ───────────────────────────────────────────────────────────────
export const listProjects = (params?: { status?: ProjectStatus; search?: string; includeArchived?: boolean }) => {
  const q = new URLSearchParams()
  if (params?.status) q.set('status', params.status)
  if (params?.search) q.set('search', params.search)
  if (params?.includeArchived) q.set('includeArchived', 'true')
  const qs = q.toString()
  return api.get<Project[]>(`/projects${qs ? `?${qs}` : ''}`)
}
export const getProject = (id: string) => api.get<Project>(p(id))
export const createProject = (data: ProjectInput) => api.post<Project>('/projects', data)
export const updateProject = (id: string, data: Partial<ProjectInput> & { status?: ProjectStatus }) =>
  api.patch<Project>(p(id), data)
export const archiveProject = (id: string) => api.post<Project>(`${p(id)}/archive`)
export const restoreProject = (id: string) => api.post<Project>(`${p(id)}/restore`)
export const fetchAuditLog = (id: string) => api.get<AuditEntry[]>(`${p(id)}/audit`)

// ── Discovery ──────────────────────────────────────────────────────────────
export const fetchDiscovery = (id: string) => api.get<DiscoverySession | null>(`${p(id)}/discovery`)
export const runDiscovery = (id: string) => api.post<DiscoverySession>(`${p(id)}/discovery/run`)
export const answerQuestion = (pid_: string, qid: string, answer: string, status?: 'answered' | 'dismissed') =>
  api.patch<unknown>(`${p(pid_)}/discovery/questions/${qid}`, { answer, status })
export const acceptSuggestion = (pid_: string, sid: string) =>
  api.post<{ requirementId: string | null }>(`${p(pid_)}/discovery/suggestions/${sid}/accept`)
export const dismissSuggestion = (pid_: string, sid: string) =>
  api.post<unknown>(`${p(pid_)}/discovery/suggestions/${sid}/dismiss`)

// ── Roles ──────────────────────────────────────────────────────────────────
export const listRoles = (id: string) => api.get<Role[]>(`${p(id)}/roles`)
export const createRole = (id: string, data: RoleInput) => api.post<Role>(`${p(id)}/roles`, data)
export const updateRole = (id: string, rid: string, data: Partial<RoleInput>) =>
  api.patch<Role>(`${p(id)}/roles/${rid}`, data)
export const deleteRole = (id: string, rid: string) => api.delete<void>(`${p(id)}/roles/${rid}`)

// ── Requirements ───────────────────────────────────────────────────────────
export const listFunctional = (id: string) => api.get<FunctionalRequirement[]>(`${p(id)}/requirements/functional`)
export const createFunctional = (id: string, data: FunctionalInput) =>
  api.post<FunctionalRequirement>(`${p(id)}/requirements/functional`, data)
export const updateFunctional = (id: string, rid: string, data: Partial<FunctionalInput>) =>
  api.patch<FunctionalRequirement>(`${p(id)}/requirements/functional/${rid}`, data)
export const deleteFunctional = (id: string, rid: string) =>
  api.delete<void>(`${p(id)}/requirements/functional/${rid}`)

export const listNonFunctional = (id: string) => api.get<NonFunctionalRequirement[]>(`${p(id)}/requirements/nonfunctional`)
export const createNonFunctional = (id: string, data: NonFunctionalInput) =>
  api.post<NonFunctionalRequirement>(`${p(id)}/requirements/nonfunctional`, data)
export const updateNonFunctional = (id: string, rid: string, data: Partial<NonFunctionalInput>) =>
  api.patch<NonFunctionalRequirement>(`${p(id)}/requirements/nonfunctional/${rid}`, data)
export const deleteNonFunctional = (id: string, rid: string) =>
  api.delete<void>(`${p(id)}/requirements/nonfunctional/${rid}`)

// ── Domain / rules / risks ─────────────────────────────────────────────────
export const listEntities = (id: string) => api.get<DomainEntity[]>(`${p(id)}/domain`)
export const createEntity = (id: string, data: EntityInput) => api.post<DomainEntity>(`${p(id)}/domain`, data)
export const updateEntity = (id: string, eid: string, data: Partial<EntityInput>) =>
  api.patch<DomainEntity>(`${p(id)}/domain/${eid}`, data)
export const deleteEntity = (id: string, eid: string) => api.delete<void>(`${p(id)}/domain/${eid}`)

export const listRules = (id: string) => api.get<BusinessRule[]>(`${p(id)}/rules`)
export const createRule = (id: string, data: RuleInput) => api.post<BusinessRule>(`${p(id)}/rules`, data)
export const updateRule = (id: string, rid: string, data: Partial<RuleInput>) =>
  api.patch<BusinessRule>(`${p(id)}/rules/${rid}`, data)
export const deleteRule = (id: string, rid: string) => api.delete<void>(`${p(id)}/rules/${rid}`)

export interface RisksPayload { risks: Risk[]; assumptions: Assumption[] }
export const fetchRisks = (id: string) => api.get<RisksPayload>(`${p(id)}/risks`)
export const createRisk = (id: string, data: RiskInput) => api.post<Risk>(`${p(id)}/risks/risks`, data)
export const updateRisk = (id: string, rid: string, data: Partial<RiskInput>) =>
  api.patch<Risk>(`${p(id)}/risks/risks/${rid}`, data)
export const deleteRisk = (id: string, rid: string) => api.delete<void>(`${p(id)}/risks/risks/${rid}`)
export const createAssumption = (id: string, data: AssumptionInput) =>
  api.post<Assumption>(`${p(id)}/risks/assumptions`, data)
export const updateAssumption = (id: string, aid: string, data: Partial<AssumptionInput>) =>
  api.patch<Assumption>(`${p(id)}/risks/assumptions/${aid}`, data)
export const deleteAssumption = (id: string, aid: string) =>
  api.delete<void>(`${p(id)}/risks/assumptions/${aid}`)

// ── Documents ──────────────────────────────────────────────────────────────
export const fetchLatestDocument = (id: string) => api.get<SrsDocument | null>(`${p(id)}/documents`)
export const listVersions = (id: string) => api.get<DocumentVersion[]>(`${p(id)}/documents/versions`)
export const getDocument = (id: string, docId: string) => api.get<SrsDocument>(`${p(id)}/documents/${docId}`)
export const generateDocument = (id: string) => api.post<SrsDocument>(`${p(id)}/documents/generate`)
export const updateSection = (id: string, docId: string, key: string, content: string) =>
  api.patch<SrsDocument>(`${p(id)}/documents/${docId}/sections/${key}`, { content })
export const regenerateSections = (id: string, docId: string, sections: string[]) =>
  api.post<SrsDocument>(`${p(id)}/documents/${docId}/regenerate`, { sections })
export const submitDocument = (id: string, docId: string) =>
  api.post<SrsDocument>(`${p(id)}/documents/${docId}/submit`)
export const approveDocument = (id: string, docId: string) =>
  api.post<SrsDocument>(`${p(id)}/documents/${docId}/approve`)

// ── Phase 2: database architecture ─────────────────────────────────────────
const db = (id: string) => `/projects/${id}/database`

export type DbEntityInput = Partial<Omit<DbEntity, 'id' | 'projectId' | 'createdAt' | 'updatedAt'>> & { name: string }
export type DbRelationshipInput = Partial<Omit<DbRelationship, 'id' | 'projectId' | 'createdAt' | 'updatedAt' | 'sourceName' | 'targetName'>> & {
  sourceEntityId: string
  targetEntityId: string
  name: string
  cardinality: Cardinality
}
export type DbTableInput = {
  name: string
  description?: string
  kind?: DbTable['kind']
  entityId?: string | null
  columns: DbColumn[]
  indexes?: DbIndexDef[]
  checks?: { name: string; expression: string }[]
}

export const fetchDbOverview = (id: string) => api.get<DbOverview>(`${db(id)}/overview`)
export const fetchDbCatalog = (id: string) => api.get<DbCatalog>(`${db(id)}/catalog`)
export const fetchRequirementImport = (id: string) => api.get<DbImportPayload>(`${db(id)}/import`)
export const runRequirementImport = (id: string) => api.post<DbImportPayload>(`${db(id)}/import`)

export const listDbEntities = (id: string) => api.get<DbEntity[]>(`${db(id)}/entities`)
export const createDbEntity = (id: string, data: DbEntityInput) => api.post<DbEntity>(`${db(id)}/entities`, data)
export const updateDbEntity = (id: string, entityId: string, data: Partial<DbEntityInput>) =>
  api.patch<DbEntity>(`${db(id)}/entities/${entityId}`, data)
export const deleteDbEntity = (id: string, entityId: string) => api.delete<void>(`${db(id)}/entities/${entityId}`)
export const mergeDbEntities = (id: string, survivorEntityId: string, duplicateEntityId: string) =>
  api.post<DbEntity>(`${db(id)}/entities/merge`, { survivorEntityId, duplicateEntityId })

export const listDbRelationships = (id: string) => api.get<DbRelationship[]>(`${db(id)}/relationships`)
export const createDbRelationship = (id: string, data: DbRelationshipInput) =>
  api.post<DbRelationship>(`${db(id)}/relationships`, data)
export const updateDbRelationship = (id: string, relationshipId: string, data: Partial<DbRelationshipInput>) =>
  api.patch<DbRelationship>(`${db(id)}/relationships/${relationshipId}`, data)
export const deleteDbRelationship = (id: string, relationshipId: string) =>
  api.delete<void>(`${db(id)}/relationships/${relationshipId}`)

export const fetchDiagram = (id: string, level: 'conceptual' | 'logical' | 'physical') =>
  api.get<DiagramPayload>(`${db(id)}/diagram?level=${level}`)
export const saveDiagramPositions = (id: string, positions: { entityId: string; x: number; y: number }[]) =>
  api.post<DbEntity[]>(`${db(id)}/diagram/positions`, { positions })

export const listDbTables = (id: string) => api.get<DbTable[]>(`${db(id)}/tables`)
export const generateDbTables = (id: string) =>
  api.post<{ tables: DbTable[]; skipped: { entity: string; reason: string }[] }>(`${db(id)}/tables/generate`)
export const createDbTable = (id: string, data: DbTableInput) => api.post<DbTable>(`${db(id)}/tables`, data)
export const updateDbTable = (id: string, tableId: string, data: Partial<DbTableInput>) =>
  api.patch<DbTable>(`${db(id)}/tables/${tableId}`, data)
export const deleteDbTable = (id: string, tableId: string) => api.delete<void>(`${db(id)}/tables/${tableId}`)

export const fetchDbAnalysis = (id: string) => api.get<DbAnalysis>(`${db(id)}/analysis`)
export const reviewNormalization = (id: string, table: string, level: string, accepted: boolean) =>
  api.post<{ table: string; level: string; accepted: boolean }>(`${db(id)}/normalization/review`, { table, level, accepted })

export const fetchDbSql = (id: string) => api.get<{ sql: string; tables: string[]; generatedAt: string }>(`${db(id)}/sql`)
export const fetchDbMigration = (id: string, fromVersion: number, toVersion: number) =>
  api.get<{ fromVersion: number; toVersion: number; sql: string }>(`${db(id)}/migration?fromVersion=${fromVersion}&toVersion=${toVersion}`)
export const fetchDbDocs = (id: string) =>
  api.get<{ title: string; subtitle: string; markdown: string; sections: { title: string; content: string }[] }>(`${db(id)}/docs`)
export const downloadDbDocs = (id: string, format: 'markdown' | 'pdf') =>
  downloadFile(`${db(id)}/docs/${format}`, format === 'pdf' ? 'database-design.pdf' : 'database-design.md', format === 'pdf' ? 'application/pdf' : 'text/markdown')

export const listDbVersions = (id: string) => api.get<DbDesignVersion[]>(`${db(id)}/versions`)
export const saveDbVersion = (id: string, title: string, changeDescription: string) =>
  api.post<DbDesignVersion>(`${db(id)}/versions`, { title, changeDescription })
export const fetchDbVersion = (id: string, versionId: string) =>
  api.get<DbDesignVersion>(`${db(id)}/versions/${versionId}`)
export const submitDbVersion = (id: string, versionId: string) =>
  api.post<DbDesignVersion>(`${db(id)}/versions/${versionId}/submit`)
export const approveDbVersion = (id: string, versionId: string) =>
  api.post<DbDesignVersion>(`${db(id)}/versions/${versionId}/approve`)
export const restoreDbVersion = (id: string, versionId: string) =>
  api.post<DbDesignVersion>(`${db(id)}/versions/${versionId}/restore`)
export const compareDbVersions = (id: string, fromId: string, toId: string) =>
  api.get<{
    addedEntities: string[]
    removedEntities: string[]
    modifiedAttributes: { entity: string; added: string[]; removed: string[]; changed: { attribute: string; from: string; to: string }[] }[]
    addedRelationships: string[]
    removedRelationships: string[]
    tables: { addedTables: string[]; removedTables: string[]; addedColumns: { table: string; column: string }[]; removedColumns: { table: string; column: string }[]; changedColumns: { table: string; column: string; from: string; to: string }[] }
  }>(`${db(id)}/versions/compare?fromId=${fromId}&toId=${toId}`)

export const fetchDbSuggestions = (id: string) => api.get<DesignSuggestion[]>(`${db(id)}/suggestions`)
export const runDbSuggestions = (id: string) => api.post<DesignSuggestion[]>(`${db(id)}/suggestions/run`)
export const acceptDbSuggestion = (id: string, suggestionId: string) =>
  api.post<{ suggestion: DesignSuggestion; appliedDetail: string }>(`${db(id)}/suggestions/${suggestionId}/accept`)
export const dismissDbSuggestion = (id: string, suggestionId: string) =>
  api.post<DesignSuggestion>(`${db(id)}/suggestions/${suggestionId}/dismiss`)

export const PRIORITIES: Priority[] = ['low', 'medium', 'high', 'critical']
export const REQ_STATUSES: RequirementStatus[] = ['draft', 'proposed', 'confirmed', 'approved', 'rejected']
