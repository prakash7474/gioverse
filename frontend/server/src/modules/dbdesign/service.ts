import type { DbDesignVersion, DbRelationship, DbTable, DomainEntity, Project } from '@prisma/client'
import { createWithCodeRetry, isUniqueViolation, parseList, parseRecords, prisma } from '../../db.js'
import { badRequest, conflict, notFound, unprocessable } from '../../http/errors.js'
import { audit } from '../../services/audit.js'
import { getOwnedProject } from '../../services/projectAccess.js'
import {
  analyzeNormalization,
  junctionNameFor,
  singularSnake,
  suggestIndexes,
  tableNameFor,
  toSnake,
  validateDesign,
  type EntityLike,
  type RelationshipLike,
  type TableLike,
} from './analysis.js'
import { diffTables, generateSql, migrationSql, onDeleteForBehavior, schemaDocumentationSections } from './sql.js'
import type {
  DbColumn,
  DbIndexDef,
  DesignSuggestion,
  EntityAttributeFull,
  ValidationIssue,
} from './types.js'
import { randomUUID } from 'node:crypto'

const uid = () => randomUUID()

// ── Serializers ────────────────────────────────────────────────────────────

export function serializeEntityFull(entity: DomainEntity) {
  return {
    id: entity.id,
    projectId: entity.projectId,
    name: entity.name,
    description: entity.description,
    businessPurpose: entity.businessPurpose,
    entityType: entity.entityType,
    attributes: parseRecords<EntityAttributeFull>(entity.attributes),
    relationships: parseRecords<{ to: string; type: string; description: string }>(entity.relationships),
    ownership: entity.ownership,
    lifecycle: entity.lifecycle,
    persistence: entity.persistence,
    sourceRequirementIds: parseList(entity.sourceRequirementIds),
    diagramX: entity.diagramX,
    diagramY: entity.diagramY,
    status: entity.status,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  }
}

export function serializeRelationship(row: DbRelationship, nameById?: Map<string, string>) {
  return {
    ...row,
    sourceName: nameById?.get(row.sourceEntityId) ?? null,
    targetName: nameById?.get(row.targetEntityId) ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export function serializeTable(row: DbTable) {
  return {
    id: row.id,
    projectId: row.projectId,
    entityId: row.entityId,
    name: row.name,
    description: row.description,
    kind: row.kind,
    columns: parseRecords<DbColumn>(row.columns),
    indexes: parseRecords<DbIndexDef>(row.indexes),
    checks: parseRecords<{ name: string; expression: string }>(row.checks),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

function serializeVersion(row: DbDesignVersion, withSnapshot = false) {
  const base = {
    id: row.id,
    projectId: row.projectId,
    version: row.version,
    title: row.title,
    changeDescription: row.changeDescription,
    status: row.status,
    sourceSrsVersion: row.sourceSrsVersion,
    approvalIssues: parseRecords<ValidationIssue>(row.approvalIssues),
    createdById: row.createdById,
    approvedById: row.approvedById,
    createdAt: row.createdAt.toISOString(),
    approvedAt: row.approvedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
  }
  return withSnapshot
    ? { ...base, snapshot: parseSnapshot(row.snapshot) }
    : base
}

// ── Snapshot types ─────────────────────────────────────────────────────────

interface Snapshot {
  entities: ReturnType<typeof serializeEntityFull>[]
  relationships: ReturnType<typeof serializeRelationship>[]
  tables: ReturnType<typeof serializeTable>[]
  sourceSrsVersion: number | null
  normalizationAcceptance?: Record<string, boolean>
}

function parseSnapshot(raw: string): Snapshot {
  try {
    const parsed = JSON.parse(raw) as Snapshot
    return {
      entities: Array.isArray(parsed.entities) ? parsed.entities : [],
      relationships: Array.isArray(parsed.relationships) ? parsed.relationships : [],
      tables: Array.isArray(parsed.tables) ? parsed.tables : [],
      sourceSrsVersion: parsed.sourceSrsVersion ?? null,
      normalizationAcceptance: parsed.normalizationAcceptance ?? {},
    }
  } catch {
    return { entities: [], relationships: [], tables: [], sourceSrsVersion: null }
  }
}

// ── Helpers ────────────────────────────────────────────────────────────────

async function designData(projectId: string) {
  const [entities, relationships, tables] = await Promise.all([
    prisma.domainEntity.findMany({ where: { projectId }, orderBy: { name: 'asc' } }),
    prisma.dbRelationship.findMany({ where: { projectId }, orderBy: { createdAt: 'asc' } }),
    prisma.dbTable.findMany({ where: { projectId }, orderBy: { name: 'asc' } }),
  ])
  const nameById = new Map(entities.map((e) => [e.id, e.name]))
  return {
    entities: entities.map(serializeEntityFull),
    relationships: relationships.map((r) => serializeRelationship(r, nameById)),
    tables: tables.map(serializeTable),
    rawEntities: entities,
    rawRelationships: relationships,
    rawTables: tables,
    nameById,
  }
}

function asEntityLike(e: ReturnType<typeof serializeEntityFull>): EntityLike {
  return { id: e.id, name: e.name, persistence: e.persistence, entityType: e.entityType, status: e.status, attributes: e.attributes }
}
function asTableLike(t: ReturnType<typeof serializeTable>): TableLike {
  return { id: t.id, name: t.name, entityId: t.entityId, kind: t.kind, columns: t.columns, indexes: t.indexes, checks: t.checks }
}
function asRelationshipLike(r: ReturnType<typeof serializeRelationship>): RelationshipLike {
  return { id: r.id, sourceEntityId: r.sourceEntityId, targetEntityId: r.targetEntityId, name: r.name, cardinality: r.cardinality, referentialBehavior: r.referentialBehavior, uncertain: r.uncertain, junctionTableName: r.junctionTableName, status: r.status }
}

async function latestApprovedSrs(projectId: string) {
  const doc = await prisma.document.findFirst({
    where: { projectId, status: 'approved' },
    orderBy: { version: 'desc' },
    select: { version: true },
  })
  return doc?.version ?? null
}

function suggestionAttributes(name: string): EntityAttributeFull[] {
  return [
    { name: 'id', type: 'uuid', required: true, primaryKey: true, nullable: false, unique: true, description: 'Surrogate primary key' },
    { name: 'created_at', type: 'timestamp', required: true, nullable: false, defaultValue: 'now()' },
    { name: 'updated_at', type: 'timestamp', required: true, nullable: false, defaultValue: 'now()' },
  ].filter((a) => a.name !== name)
}

function currentSuggestions(project: Project): DesignSuggestion[] {
  if (!project.designSuggestion) return []
  try {
    const parsed = JSON.parse(project.designSuggestion)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

async function saveSuggestions(projectId: string, suggestions: DesignSuggestion[]) {
  await prisma.project.update({ where: { id: projectId }, data: { designSuggestion: JSON.stringify(suggestions) } })
}

function parseAcceptance(project: Pick<Project, 'normalizationAcceptance'>): Record<string, boolean> {
  if (!project.normalizationAcceptance) return {}
  try {
    const parsed = JSON.parse(project.normalizationAcceptance) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: Record<string, boolean> = {}
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'boolean') out[k] = v
    }
    return out
  } catch {
    return {}
  }
}

async function latestNormalizationAcceptance(projectId: string): Promise<Record<string, boolean>> {
  const latest = await prisma.dbDesignVersion.findFirst({
    where: { projectId },
    orderBy: { version: 'desc' },
    select: { snapshot: true },
  })
  if (!latest) return {}
  return parseSnapshot(latest.snapshot).normalizationAcceptance ?? {}
}

// ── Module 1: Requirement import ───────────────────────────────────────────

const REVIEWED_FR = ['confirmed', 'approved'] as const

export async function getImport(userId: string, projectId: string) {
  const project = await getOwnedProject(userId, projectId)
  const [frs, nfrs, entities, rules, roles, risks, assumptions, documents, openQuestions] = await Promise.all([
    prisma.functionalRequirement.findMany({ where: { projectId }, orderBy: { code: 'asc' } }),
    prisma.nonFunctionalRequirement.findMany({ where: { projectId }, orderBy: { code: 'asc' } }),
    prisma.domainEntity.findMany({ where: { projectId }, orderBy: { name: 'asc' }, select: { id: true, name: true, status: true, persistence: true, sourceRequirementIds: true } }),
    prisma.businessRule.findMany({ where: { projectId }, orderBy: { code: 'asc' } }),
    prisma.role.findMany({ where: { projectId }, orderBy: { name: 'asc' } }),
    prisma.risk.findMany({ where: { projectId, status: { in: ['open', 'mitigated'] } }, orderBy: { code: 'asc' } }),
    prisma.assumption.findMany({ where: { projectId }, orderBy: { createdAt: 'asc' } }),
    prisma.document.findMany({ where: { projectId }, orderBy: { version: 'desc' }, select: { id: true, version: true, status: true } }),
    prisma.discoveryQuestion.count({ where: { projectId, status: 'open' } }),
  ])

  const approvedFrs = frs.filter((f) => (REVIEWED_FR as readonly string[]).includes(f.status))
  const approvedNfrs = nfrs.filter((n) => (REVIEWED_FR as readonly string[]).includes(n.status))
  const approvedSrs = documents.find((d) => d.status === 'approved') ?? null

  const missing: string[] = []
  const conflicts: string[] = []
  if (approvedFrs.length === 0) missing.push('No confirmed/approved functional requirements — confirm Phase 1 requirements before importing.')
  if (!approvedSrs) missing.push('No approved SRS version found — generate and approve the SRS in Phase 1 for a stable baseline.')
  if (entities.length === 0) missing.push('No Phase 1 domain entities yet — they seed entity candidates below.')
  if (openQuestions > 0) missing.push(`${openQuestions} open discovery question(s) may hide missing data rules; review them in Phase 1 Discovery.`)
  if (rules.filter((r) => r.status === 'confirmed' || r.status === 'approved').length === 0) missing.push('No confirmed business rules — integrity/validation constraints will be incomplete.')
  {
    for (const dup of frs) {
      if (dup.status !== 'confirmed' && dup.status !== 'approved') continue
      for (const other of frs) {
        if (other.id === dup.id || !(other.status === 'confirmed' || other.status === 'approved')) continue
        if (dup.id < other.id && other.title.trim().toLowerCase() === dup.title.trim().toLowerCase()) {
          conflicts.push(`Requirements ${dup.code} and ${other.code} share the same title ("${dup.title}") — reconcile in Phase 1 before relying on it for the schema.`)
        }
      }
    }
    const frByKey = new Map<string, (typeof frs)[number]>()
    for (const f of frs) {
      if (f.status !== 'confirmed' && f.status !== 'approved') continue
      frByKey.set(`${f.module.trim().toLowerCase()}|${f.title.trim().toLowerCase()}`, f)
    }
    for (const nfr of nfrs.filter((n) => n.status === 'confirmed' || n.status === 'approved')) {
      const fr = frByKey.get(`${nfr.category.trim().toLowerCase()}|${nfr.title.trim().toLowerCase()}`)
      if (fr) conflicts.push(`${nfr.code} ("${nfr.title}") duplicates ${fr.code} ("${fr.title}") across FR/NFR (same title, module/category) — confirm whether it is a constraint or a separate requirement.`)
    }
  }

  const ready = approvedFrs.length > 0 || approvedSrs !== null

  // Candidate entities: explicit Phase 1 entities + noun-ish titles from FRs not yet entities.
  const existingNames = new Set(entities.map((e) => e.name.toLowerCase()))
  const candidates: { name: string; source: string; evidence: string }[] = []
  for (const e of entities) {
    candidates.push({ name: e.name, source: 'Phase 1 domain inventory', evidence: `Entity "${e.name}" already modelled in Phase 1 (${e.status}/${e.persistence}).` })
  }
  // Only nouns that recur across approved requirements become entities: a single
  // passing mention is weak evidence and produces noise. Verbs, adjectives and
  // sentence-filler words are filtered out, and plurals of existing entities are
  // folded into the entity that already exists.
  const STOP = new Set([
    'system', 'user', 'app', 'application', 'records', 'record', 'data', 'access', 'ability', 'screen', 'page',
    'button', 'flow', 'process', 'request', 'requests', 'feature', 'features', 'information', 'detail', 'details',
    'support', 'the', 'and', 'for', 'with', 'from', 'into', 'after', 'before', 'every', 'each', 'all', 'new', 'not',
    'are', 'can', 'must', 'should', 'will', 'may', 'only', 'any', 'their', 'this', 'that', 'these', 'those',
  ])
  const VERBS = new Set([
    'book', 'books', 'search', 'searches', 'reschedule', 'cancel', 'manage', 'send', 'sends', 'create', 'view',
    'update', 'delete', 'export', 'add', 'edit', 'remove', 'approve', 'submit', 'list', 'find', 'define', 'block',
    'define', 'compare', 'generate', 'review', 'receive', 'confirm', 'verify', 'track', 'show', 'allow', 'prevent',
  ])
  const mentions = new Map<string, { count: number; codes: Set<string> }>()
  for (const fr of approvedFrs) {
    const tokens = `${fr.title} ${fr.description}`.match(/\b[A-Z][a-zA-Z]{2,}\b/g) ?? []
    const seenInFr = new Set<string>()
    for (const token of tokens) {
      const lower = token.toLowerCase()
      if (STOP.has(lower) || VERBS.has(lower) || seenInFr.has(lower)) continue
      seenInFr.add(lower)
      const entry = mentions.get(token) ?? { count: 0, codes: new Set<string>() }
      entry.count += 1
      entry.codes.add(fr.code)
      mentions.set(token, entry)
    }
  }
  const existingLower = new Set([...existingNames, ...[...existingNames].map((n) => n.replace(/s$/, ''))])
  const ranked = [...mentions.entries()]
    .filter(([name, entry]) => entry.count >= 2 && !existingLower.has(name.toLowerCase()))
    .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]))
  for (const [name, entry] of ranked.slice(0, 12)) {
    const codes = [...entry.codes]
    candidates.push({
      name,
      source: codes[0],
      evidence: `Named in ${codes.join(', ')} (${entry.count} approved requirement${entry.count === 1 ? '' : 's'}).`,
    })
  }

  // Module names describe a coherent part of the domain and make good supporting-entity candidates.
  const modules = new Map<string, Set<string>>()
  for (const fr of approvedFrs) {
    const module = fr.module.trim()
    if (!module || existingLower.has(module.toLowerCase())) continue
    const set = modules.get(module) ?? new Set<string>()
    set.add(fr.code)
    modules.set(module, set)
  }
  for (const [module, codes] of modules) {
    if (candidates.some((c) => c.name.toLowerCase() === module.toLowerCase())) continue
    if (candidates.length >= 40) break
    candidates.push({
      name: module,
      source: [...codes][0],
      evidence: `Phase 1 module grouping for ${[...codes].join(', ')} — consider whether it is an entity or just a UI area.`,
    })
  }

  return {
    project: {
      id: project.id, name: project.name, status: project.status, description: project.description,
      problemStatement: project.problemStatement, targetAudience: project.targetAudience,
      objectives: project.objectives, constraints: project.constraints, techPreferences: project.techPreferences,
    },
    ready,
    gate: {
      approvedFunctionalRequirements: approvedFrs.length,
      totalFunctionalRequirements: frs.length,
      approvedNonFunctionalRequirements: approvedNfrs.length,
      approvedSrsVersion: approvedSrs?.version ?? null,
      confirmedBusinessRules: rules.filter((r) => ['confirmed', 'approved'].includes(r.status)).length,
      openDiscoveryQuestions: openQuestions,
    },
    missingInformation: missing,
    conflictingRequirements: conflicts,
    functionalRequirements: frs.map((f) => ({ id: f.id, code: f.code, title: f.title, description: f.description, module: f.module, role: f.role, priority: f.priority, status: f.status, source: f.source })),
    nonFunctionalRequirements: nfrs.map((n) => ({ id: n.id, code: n.code, category: n.category, title: n.title, requirement: n.requirement, metric: n.metric, target: n.target, status: n.status })),
    domainInventory: entities.map((e) => ({ id: e.id, name: e.name, status: e.status, persistence: e.persistence, sourceRequirementIds: parseList(e.sourceRequirementIds) })),
    businessRules: rules.map((r) => ({ id: r.id, code: r.code, category: r.category, title: r.title, description: r.description, enforcement: r.enforcement, status: r.status })),
    roles: roles.map((r) => ({ id: r.id, name: r.name })),
    risks: risks.map((r) => ({ id: r.id, code: r.code, title: r.title, severity: r.severity, status: r.status })),
    assumptions: assumptions.map((a) => ({ id: a.id, statement: a.statement, status: a.status })),
    documents: documents.map((d) => ({ id: d.id, version: d.version, status: d.status })),
    candidateEntities: candidates.slice(0, 40),
    phase1Links: {
      requirements: `/projects/${project.id}?tab=requirements`,
      domain: `/projects/${project.id}?tab=domain`,
      rules: `/projects/${project.id}?tab=rules`,
      discovery: `/projects/${project.id}?tab=discovery`,
      srs: `/projects/${project.id}?tab=srs`,
    },
  }
}

export async function importRequirements(userId: string, projectId: string) {
  await getOwnedProject(userId, projectId)
  const payload = await getImport(userId, projectId)
  if (!payload.ready) {
    throw conflict(
      'Phase 1 deliverables are not ready for import: confirm or approve at least one functional requirement, or approve an SRS version, then retry.',
      { gate: payload.gate, missingInformation: payload.missingInformation },
    )
  }

  // Non-destructive: create missing candidate entities only when none exist for that name.
  const existing = await prisma.domainEntity.findMany({ where: { projectId }, select: { name: true } })
  const existingNames = new Set(existing.map((e) => e.name.toLowerCase()))
  const created: string[] = []
  for (const candidate of payload.candidateEntities) {
    if (existingNames.has(candidate.name.toLowerCase())) continue
    if (candidate.source === 'Phase 1 domain inventory') continue // already exists by definition
    await createWithCodeRetry(async () => {
      const row = await prisma.domainEntity.create({
        data: {
          projectId,
          name: candidate.name.slice(0, 120),
          description: candidate.evidence,
          businessPurpose: `Candidate suggested during Phase 2 import from ${candidate.source}; review before approving.`,
          entityType: 'core',
          attributes: JSON.stringify(suggestionAttributes(candidate.name)),
          relationships: '[]',
          persistence: 'logical',
          status: 'proposed',
          sourceRequirementIds: JSON.stringify(candidate.source.startsWith('FR-') || candidate.source.startsWith('NFR-') ? [candidate.source] : []),
        },
      })
      created.push(row.name)
      return row
    }).catch(() => undefined) // duplicate-name race or length: skip silently for import candidates
  }

  await audit({ userId, projectId, action: 'dbdesign.imported', entityType: 'project', entityId: projectId, summary: `Imported Phase 1 requirements into Phase 2${created.length ? `; created ${created.length} candidate entit${created.length === 1 ? 'y' : 'ies'}` : ''}` })
  const refreshed = await getImport(userId, projectId)
  return { ...refreshed, importedCandidateEntities: created }
}

// ── Module 2/3: Entities & attributes (extends Phase 1 domain service) ────

export interface EntityPatch {
  name?: string
  description?: string
  businessPurpose?: string
  entityType?: string
  attributes?: EntityAttributeFull[]
  relationships?: { to: string; type: string; description: string }[]
  ownership?: string
  lifecycle?: string
  persistence?: string
  status?: string
  sourceRequirementIds?: string[]
  diagramX?: number
  diagramY?: number
}

function validateAttributes(attributes: EntityAttributeFull[] | undefined, entityName: string) {
  if (!attributes) return
  const seen = new Set<string>()
  for (const attr of attributes) {
    const key = attr.name.trim().toLowerCase()
    if (!key) throw badRequest(`Entity "${entityName}" has an attribute without a name.`)
    if (seen.has(key)) throw badRequest(`Entity "${entityName}" has a duplicate attribute "${attr.name}".`)
    seen.add(key)
    if (attr.type?.toLowerCase() === 'enum' && !(attr.enumValues && attr.enumValues.length > 0)) {
      throw badRequest(`Attribute "${attr.name}" is type enum and needs at least one enum value.`)
    }
    if (attr.primaryKey && attr.nullable) {
      throw badRequest(`Primary key attribute "${attr.name}" cannot be nullable.`)
    }
  }
}

export async function listPhase2Entities(userId: string, projectId: string) {
  await getOwnedProject(userId, projectId)
  const rows = await prisma.domainEntity.findMany({ where: { projectId }, orderBy: { name: 'asc' } })
  return rows.map(serializeEntityFull)
}

export async function createPhase2Entity(userId: string, projectId: string, input: Required<Pick<EntityPatch, 'name'>> & EntityPatch) {
  await getOwnedProject(userId, projectId)
  validateAttributes(input.attributes, input.name)
  const nameTaken = await prisma.domainEntity.findFirst({ where: { projectId, name: input.name } })
  if (nameTaken) throw conflict(`An entity named "${input.name}" already exists in this project.`)
  try {
    const row = await prisma.domainEntity.create({
      data: {
        projectId,
        name: input.name,
        description: input.description ?? '',
        businessPurpose: input.businessPurpose ?? '',
        entityType: input.entityType ?? 'core',
        attributes: JSON.stringify(input.attributes ?? []),
        relationships: JSON.stringify(input.relationships ?? []),
        ownership: input.ownership ?? '',
        lifecycle: input.lifecycle ?? '',
        persistence: input.persistence ?? 'logical',
        sourceRequirementIds: JSON.stringify(input.sourceRequirementIds ?? []),
        diagramX: input.diagramX ?? 0,
        diagramY: input.diagramY ?? 0,
        status: input.status ?? 'draft',
      },
    })
    await audit({ userId, projectId, action: 'entity.created', entityType: 'domain_entity', entityId: row.id, summary: `Added domain entity ${row.name}` })
    return serializeEntityFull(row)
  } catch (error) {
    if (isUniqueViolation(error)) throw conflict(`An entity named "${input.name}" already exists in this project.`)
    throw error
  }
}

export async function updatePhase2Entity(userId: string, projectId: string, entityId: string, input: EntityPatch) {
  await getOwnedProject(userId, projectId)
  const existing = await prisma.domainEntity.findFirst({ where: { id: entityId, projectId } })
  if (!existing) throw notFound('Entity not found')
  validateAttributes(input.attributes, input.name ?? existing.name)

  if (input.name && input.name !== existing.name) {
    const clash = await prisma.domainEntity.findFirst({ where: { projectId, name: input.name, NOT: { id: entityId } } })
    if (clash) throw conflict(`An entity named "${input.name}" already exists in this project.`)
  }

  const data: Record<string, unknown> = {}
  if (input.name !== undefined) data.name = input.name
  if (input.description !== undefined) data.description = input.description
  if (input.businessPurpose !== undefined) data.businessPurpose = input.businessPurpose
  if (input.entityType !== undefined) data.entityType = input.entityType
  if (input.attributes !== undefined) data.attributes = JSON.stringify(input.attributes)
  if (input.relationships !== undefined) data.relationships = JSON.stringify(input.relationships)
  if (input.ownership !== undefined) data.ownership = input.ownership
  if (input.lifecycle !== undefined) data.lifecycle = input.lifecycle
  if (input.persistence !== undefined) data.persistence = input.persistence
  if (input.status !== undefined) data.status = input.status
  if (input.sourceRequirementIds !== undefined) data.sourceRequirementIds = JSON.stringify(input.sourceRequirementIds)
  if (input.diagramX !== undefined) data.diagramX = input.diagramX
  if (input.diagramY !== undefined) data.diagramY = input.diagramY

  try {
    const row = await prisma.domainEntity.update({ where: { id: entityId }, data })
    await audit({ userId, projectId, action: 'entity.updated', entityType: 'domain_entity', entityId: row.id, summary: `Updated domain entity ${row.name}` })
    return serializeEntityFull(row)
  } catch (error) {
    if (isUniqueViolation(error)) throw conflict('Another entity with that name already exists.')
    throw error
  }
}

export async function mergeEntities(userId: string, projectId: string, survivorId: string, duplicateId: string) {
  await getOwnedProject(userId, projectId)
  if (survivorId === duplicateId) throw badRequest('Pick two different entities to merge.')
  const [survivor, duplicate] = await Promise.all([
    prisma.domainEntity.findFirst({ where: { id: survivorId, projectId } }),
    prisma.domainEntity.findFirst({ where: { id: duplicateId, projectId } }),
  ])
  if (!survivor) throw notFound('Survivor entity not found')
  if (!duplicate) throw notFound('Duplicate entity not found')

  const survivorAttrs = parseRecords<EntityAttributeFull>(survivor.attributes)
  const known = new Set(survivorAttrs.map((a) => a.name.toLowerCase()))
  const merged = [
    ...survivorAttrs,
    ...parseRecords<EntityAttributeFull>(duplicate.attributes).filter((a) => !known.has(a.name.toLowerCase())),
  ]
  const trace = Array.from(new Set([
    ...parseList(survivor.sourceRequirementIds),
    ...parseList(duplicate.sourceRequirementIds),
  ]))

  const updated = await prisma.$transaction(async (tx) => {
    await tx.dbRelationship.updateMany({
      where: { projectId, targetEntityId: duplicateId },
      data: { targetEntityId: survivorId },
    })
    await tx.dbRelationship.deleteMany({ where: { projectId, sourceEntityId: duplicateId } })
    await tx.dbTable.updateMany({ where: { projectId, entityId: duplicateId }, data: { entityId: survivorId } })
    const row = await tx.domainEntity.update({
      where: { id: survivorId },
      data: {
        attributes: JSON.stringify(merged),
        sourceRequirementIds: JSON.stringify(trace),
        description: survivor.description || duplicate.description,
        lifecycle: survivor.lifecycle || duplicate.lifecycle,
      },
    })
    await tx.domainEntity.delete({ where: { id: duplicateId } })
    return row
  })
  await audit({ userId, projectId, action: 'entity.merged', entityType: 'domain_entity', entityId: survivorId, summary: `Merged "${duplicate.name}" into "${survivor.name}"` })
  return serializeEntityFull(updated)
}

export async function saveDiagramPositions(
  userId: string,
  projectId: string,
  positions: { entityId: string; x: number; y: number }[],
) {
  await getOwnedProject(userId, projectId)
  await prisma.$transaction(
    positions.map((p) =>
      prisma.domainEntity.updateMany({
        where: { id: p.entityId, projectId },
        data: { diagramX: p.x, diagramY: p.y },
      }),
    ),
  )
  const { entities } = await designData(projectId)
  return entities
}

// ── Module 4: Relationships ────────────────────────────────────────────────

export interface RelationshipInput {
  sourceEntityId: string
  targetEntityId: string
  name: string
  cardinality: string
  sourceOptionality?: string
  targetOptionality?: string
  ownership?: string
  referentialBehavior?: string
  businessMeaning?: string
  description?: string
  uncertain?: boolean
  status?: string
}

function fkColumnFor(rel: { cardinality: string; sourceName: string; targetName: string; name: string }): { fkColumn: string; junctionTableName: string } {
  if (rel.cardinality === 'many-to-many') {
    return { fkColumn: '', junctionTableName: junctionNameFor(rel.sourceName, rel.targetName) }
  }
  if (rel.cardinality === 'one-to-one') {
    return { fkColumn: `${singularSnake(rel.targetName)}_id`, junctionTableName: '' }
  }
  if (rel.cardinality === 'many-to-one') {
    return { fkColumn: `${singularSnake(rel.targetName)}_id`, junctionTableName: '' }
  }
  // one-to-many: FK lives on the target ("many") side
  return { fkColumn: `${singularSnake(rel.sourceName)}_id`, junctionTableName: '' }
}

async function assertRelationshipEntities(projectId: string, input: RelationshipInput) {
  const [source, target] = await Promise.all([
    prisma.domainEntity.findFirst({ where: { id: input.sourceEntityId, projectId } }),
    prisma.domainEntity.findFirst({ where: { id: input.targetEntityId, projectId } }),
  ])
  if (!source) throw badRequest('Source entity does not exist in this project.')
  if (!target) throw badRequest('Target entity does not exist in this project.')
  return { source, target }
}

export async function createRelationship(userId: string, projectId: string, input: RelationshipInput) {
  await getOwnedProject(userId, projectId)
  const { source, target } = await assertRelationshipEntities(projectId, input)
  const computed = fkColumnFor({ cardinality: input.cardinality, sourceName: source.name, targetName: target.name, name: input.name })
  const row = await prisma.dbRelationship.create({
    data: {
      projectId,
      sourceEntityId: input.sourceEntityId,
      targetEntityId: input.targetEntityId,
      name: input.name,
      cardinality: input.cardinality,
      sourceOptionality: input.sourceOptionality ?? 'required',
      targetOptionality: input.targetOptionality ?? 'required',
      ownership: input.ownership ?? '',
      referentialBehavior: input.referentialBehavior ?? 'restrict',
      businessMeaning: input.businessMeaning ?? '',
      description: input.description ?? `${source.name} ${input.cardinality.replace('-to-', ' to ')} ${target.name}: ${input.businessMeaning || input.name}`,
      uncertain: input.uncertain ?? false,
      fkColumn: computed.fkColumn,
      junctionTableName: computed.junctionTableName,
      status: input.status ?? 'proposed',
    },
  })
  await audit({ userId, projectId, action: 'dbdesign.relationship_created', entityType: 'db_relationship', entityId: row.id, summary: `Added relationship ${row.name} (${row.cardinality})` })
  return serializeRelationship(row, new Map([[source.id, source.name], [target.id, target.name]]))
}

export async function updateRelationship(userId: string, projectId: string, relationshipId: string, input: Partial<RelationshipInput>) {
  await getOwnedProject(userId, projectId)
  const existing = await prisma.dbRelationship.findFirst({ where: { id: relationshipId, projectId } })
  if (!existing) throw notFound('Relationship not found')
  const merged: RelationshipInput = {
    sourceEntityId: input.sourceEntityId ?? existing.sourceEntityId,
    targetEntityId: input.targetEntityId ?? existing.targetEntityId,
    name: input.name ?? existing.name,
    cardinality: input.cardinality ?? existing.cardinality,
    sourceOptionality: input.sourceOptionality,
    targetOptionality: input.targetOptionality,
    ownership: input.ownership,
    referentialBehavior: input.referentialBehavior,
    businessMeaning: input.businessMeaning,
    description: input.description,
    uncertain: input.uncertain,
    status: input.status,
  }
  const { source, target } = await assertRelationshipEntities(projectId, merged)
  const computed = fkColumnFor({ cardinality: merged.cardinality, sourceName: source.name, targetName: target.name, name: merged.name })
  const row = await prisma.dbRelationship.update({
    where: { id: relationshipId },
    data: {
      sourceEntityId: merged.sourceEntityId,
      targetEntityId: merged.targetEntityId,
      name: merged.name,
      cardinality: merged.cardinality,
      sourceOptionality: merged.sourceOptionality ?? existing.sourceOptionality,
      targetOptionality: merged.targetOptionality ?? existing.targetOptionality,
      ownership: merged.ownership ?? existing.ownership,
      referentialBehavior: merged.referentialBehavior ?? existing.referentialBehavior,
      businessMeaning: merged.businessMeaning ?? existing.businessMeaning,
      description: merged.description ?? existing.description,
      uncertain: merged.uncertain ?? existing.uncertain,
      fkColumn: computed.fkColumn,
      junctionTableName: computed.junctionTableName,
      status: merged.status ?? existing.status,
    },
  })
  await audit({ userId, projectId, action: 'dbdesign.relationship_updated', entityType: 'db_relationship', entityId: row.id, summary: `Updated relationship ${row.name}` })
  return serializeRelationship(row, new Map([[source.id, source.name], [target.id, target.name]]))
}

export async function deleteRelationship(userId: string, projectId: string, relationshipId: string) {
  await getOwnedProject(userId, projectId)
  const existing = await prisma.dbRelationship.findFirst({ where: { id: relationshipId, projectId } })
  if (!existing) throw notFound('Relationship not found')
  await prisma.dbRelationship.delete({ where: { id: relationshipId } })
  await audit({ userId, projectId, action: 'dbdesign.relationship_deleted', entityType: 'db_relationship', entityId: relationshipId, summary: `Removed relationship ${existing.name}` })
}

// ── Module 6: Physical schema generation ───────────────────────────────────

const NON_TABLE_TYPES = ['value_object', 'external']

function columnForAttribute(attr: EntityAttributeFull, entityName: string): DbColumn {
  const type = (attr.type || 'string').toLowerCase()
  return {
    name: toSnake(attr.name),
    type,
    length: attr.length ?? null,
    precision: attr.precision ?? null,
    scale: attr.scale ?? null,
    nullable: attr.primaryKey ? false : attr.nullable ?? !attr.required,
    primaryKey: !!attr.primaryKey,
    unique: !!attr.unique,
    defaultValue: attr.defaultValue ?? '',
    enumValues: type === 'enum' ? attr.enumValues : undefined,
    enumName: type === 'enum' ? `${toSnake(entityName)}_${toSnake(attr.name)}_enum` : undefined,
    references: attr.foreignKey && attr.references?.entity
      ? { table: tableNameFor(attr.references.entity), column: attr.references.attribute ?? 'id' }
      : null,
    description: attr.description ?? '',
    sensitivity: attr.sensitivity ?? 'internal',
    example: attr.example ?? '',
    sourceAttribute: attr.name,
  }
}

function autoColumns(entityName: string): DbColumn[] {
  return [
    { name: 'id', type: 'uuid', nullable: false, primaryKey: true, unique: true, defaultValue: 'gen_random_uuid()', description: 'Surrogate primary key', sensitivity: 'internal', sourceAttribute: 'id' },
    { name: 'created_at', type: 'timestamp', nullable: false, defaultValue: 'now()', sourceAttribute: 'created_at' },
    { name: 'updated_at', type: 'timestamp', nullable: false, defaultValue: 'now()', sourceAttribute: 'updated_at' },
  ].filter((c) => c.name !== toSnake(entityName))
}

export async function generateTables(userId: string, projectId: string) {
  await getOwnedProject(userId, projectId)
  const data = await designData(projectId)
  const tableByName = new Map(data.tables.map((t) => [t.name, t]))

  const upsertTable = async (input: {
    name: string
    entityId?: string | null
    description?: string
    kind: string
    columns: DbColumn[]
  }) => {
    const existing = tableByName.get(input.name)
    if (existing) {
      const generatedNames = new Set(input.columns.map((c) => c.name.toLowerCase()))
      const manualExtras = (existing.columns ?? []).filter(
        (c) => !c.sourceAttribute && !c.references && !generatedNames.has(c.name.toLowerCase()),
      )
      const mergedColumns = manualExtras.length ? [...input.columns, ...manualExtras] : input.columns
      const row = await prisma.dbTable.update({
        where: { id: existing.id },
        data: {
          entityId: input.entityId ?? existing.entityId,
          description: input.description ?? existing.description,
          kind: input.kind,
          columns: JSON.stringify(mergedColumns),
        },
      })
      tableByName.set(row.name, serializeTable(row))
      return serializeTable(row)
    }
    const row = await createWithCodeRetry(async () =>
      prisma.dbTable.create({
        data: {
          projectId,
          entityId: input.entityId ?? null,
          name: input.name,
          description: input.description ?? '',
          kind: input.kind,
          columns: JSON.stringify(input.columns),
          indexes: '[]',
          checks: '[]',
        },
      }),
    )
    const serialized = serializeTable(row)
    tableByName.set(serialized.name, serialized)
    return serialized
  }

  const createdTables: ReturnType<typeof serializeTable>[] = []
  const skipped: { entity: string; reason: string }[] = []

  for (const entity of data.entities) {
    if (NON_TABLE_TYPES.includes(entity.entityType) && entity.persistence !== 'persisted') {
      skipped.push({ entity: entity.name, reason: `${entity.entityType} entities are not persisted as tables by default` })
      continue
    }
    if (entity.persistence === 'logical' && entity.entityType !== 'associative') {
      skipped.push({ entity: entity.name, reason: 'logical-only entity (not marked persisted)' })
      continue
    }
    if (entity.persistence === 'external') {
      skipped.push({ entity: entity.name, reason: 'external-system entity' })
      continue
    }
    if (entity.status === 'rejected') {
      skipped.push({ entity: entity.name, reason: 'rejected entity' })
      continue
    }

      const attrs = entity.attributes.filter((a) => a.name.trim())
    let columns: DbColumn[] = attrs.map((a) => columnForAttribute(a, entity.name))
    const hasPk = columns.some((c) => c.primaryKey)
    if (!hasPk) {
      columns = [...autoColumns(entity.name).filter((c) => c.name === 'id'), ...columns]
    }
    for (const auto of autoColumns(entity.name)) {
      if (auto.name === 'id') continue
      if (!columns.some((c) => c.name === auto.name)) columns.push(auto)
    }
    const table = await upsertTable({
      name: tableNameFor(entity.name),
      entityId: entity.id,
      description: entity.description || entity.businessPurpose,
      kind: entity.entityType === 'reference' ? 'reference' : 'entity',
      columns,
    })
    createdTables.push(table)
  }

  // Refresh FK columns + junction tables from relationships (confirmed+ not rejected)
  const fresh = await designData(projectId)
  const entityById = new Map(fresh.entities.map((e) => [e.id, e]))
  const freshByName = new Map(fresh.tables.map((t) => [t.name, t]))

  for (const rel of fresh.relationships) {
    if (rel.status === 'rejected') continue
    const source = entityById.get(rel.sourceEntityId)
    const target = entityById.get(rel.targetEntityId)
    if (!source || !target) continue
    const sourceTable = freshByName.get(tableNameFor(source.name))
    const targetTable = freshByName.get(tableNameFor(target.name))
    const behavior = rel.referentialBehavior

    if (rel.cardinality === 'many-to-many') {
      const junctionName = rel.junctionTableName || junctionNameFor(source.name, target.name)
      const fkCol = (refEntityName: string): DbColumn => ({
        name: `${singularSnake(refEntityName)}_id`,
        type: 'uuid',
        nullable: false,
        primaryKey: true,
        references: { table: tableNameFor(refEntityName), column: 'id', relationshipId: rel.id },
        onDelete: behavior,
      } as DbColumn)
      const columns = [fkCol(source.name), fkCol(target.name)]
      const existingJunction = freshByName.get(junctionName)
      if (existingJunction) {
        await prisma.dbTable.update({ where: { id: existingJunction.id }, data: { columns: JSON.stringify(columns), kind: 'junction' } })
      } else {
        await prisma.dbTable.create({
          data: {
            projectId,
            entityId: null,
            name: junctionName,
            description: `Junction table for "${rel.name}" (${source.name} ↔ ${target.name})`,
            kind: 'junction',
            columns: JSON.stringify(columns),
            indexes: '[]',
            checks: '[]',
          },
        }).catch(() => undefined)
      }
      continue
    }

    // FK host: one-to-many → target; many-to-one / one-to-one → source (one-to-one host gets UNIQUE)
    const host = rel.cardinality === 'one-to-many' ? targetTable : sourceTable
    const refTable = rel.cardinality === 'one-to-many' ? sourceTable : targetTable
    const refEntity = rel.cardinality === 'one-to-many' ? source : target
    if (!host || !refTable) continue
    const fkName = rel.fkColumn || `${singularSnake(refEntity.name)}_id`
    const optional = rel.cardinality === 'one-to-many' ? rel.targetOptionality : rel.sourceOptionality
    const columns = (host.columns ?? []) as DbColumn[]
    if (!columns.some((c) => c.name === fkName)) {
      const fkColumn: DbColumn = {
        name: fkName,
        type: 'uuid',
        nullable: optional === 'optional',
        unique: rel.cardinality === 'one-to-one',
        references: { table: refTable.name, column: 'id', relationshipId: rel.id },
        onDelete: behavior,
      } as DbColumn
      columns.push(fkColumn)
      await prisma.dbTable.update({ where: { id: host.id }, data: { columns: JSON.stringify(columns) } })
      host.columns = columns
    }
  }

  // Suggested indexes for FK columns not already indexed
  const after = await designData(projectId)
  for (const suggestion of suggestIndexes(after.tables.map(asTableLike))) {
    const table = after.tables.find((t) => t.name === suggestion.table)
    if (!table) continue
    const existing = table.indexes ?? []
    const merged = [...existing]
    for (const idx of suggestion.indexes) {
      if (!merged.some((i) => i.columns.join(',') === idx.columns.join(','))) merged.push(idx)
    }
    if (merged.length !== existing.length) {
      await prisma.dbTable.update({ where: { id: table.id }, data: { indexes: JSON.stringify(merged) } })
    }
  }

  await audit({ userId, projectId, action: 'dbdesign.tables_generated', entityType: 'db_table', summary: `Generated ${createdTables.length} physical table(s) from domain entities` })
  const refreshed = await designData(projectId)
  return { tables: refreshed.tables, skipped }
}

export interface TableInput {
  name: string
  description?: string
  kind?: string
  entityId?: string | null
  columns: DbColumn[]
  indexes?: DbIndexDef[]
  checks?: { name: string; expression: string }[]
}

function validateTableInput(input: TableInput) {
  const seen = new Set<string>()
  for (const col of input.columns) {
    const key = col.name.trim().toLowerCase()
    if (!key) throw badRequest('Every column needs a name.')
    if (seen.has(key)) throw badRequest(`Duplicate column "${col.name}" in table "${input.name}".`)
    seen.add(key)
    if (col.type?.toLowerCase() === 'enum' && !(col.enumValues?.length) && !col.enumName) {
      throw badRequest(`Column "${col.name}" is type enum and needs enum values or a named enum type.`)
    }
    if (col.primaryKey && col.nullable) throw badRequest(`Primary key column "${col.name}" cannot be nullable.`)
  }
}

export async function createTable(userId: string, projectId: string, input: TableInput) {
  await getOwnedProject(userId, projectId)
  validateTableInput(input)
  const clash = await prisma.dbTable.findFirst({ where: { projectId, name: input.name } })
  if (clash) throw conflict(`A table named "${input.name}" already exists.`)
  try {
    const row = await prisma.dbTable.create({
      data: {
        projectId,
        entityId: input.entityId ?? null,
        name: input.name,
        description: input.description ?? '',
        kind: input.kind ?? 'entity',
        columns: JSON.stringify(input.columns),
        indexes: JSON.stringify(input.indexes ?? []),
        checks: JSON.stringify(input.checks ?? []),
      },
    })
    await audit({ userId, projectId, action: 'dbdesign.table_created', entityType: 'db_table', entityId: row.id, summary: `Created table ${row.name}` })
    return serializeTable(row)
  } catch (error) {
    if (isUniqueViolation(error)) throw conflict(`A table named "${input.name}" already exists.`)
    throw error
  }
}

export async function updateTable(userId: string, projectId: string, tableId: string, input: Partial<TableInput>) {
  await getOwnedProject(userId, projectId)
  const existing = await prisma.dbTable.findFirst({ where: { id: tableId, projectId } })
  if (!existing) throw notFound('Table not found')
  if (input.columns) validateTableInput({ name: input.name ?? existing.name, columns: input.columns })
  if (input.name && input.name !== existing.name) {
    const clash = await prisma.dbTable.findFirst({ where: { projectId, name: input.name, NOT: { id: tableId } } })
    if (clash) throw conflict(`A table named "${input.name}" already exists.`)
  }
  const data: Record<string, unknown> = {}
  if (input.name !== undefined) data.name = input.name
  if (input.description !== undefined) data.description = input.description
  if (input.kind !== undefined) data.kind = input.kind
  if (input.entityId !== undefined) data.entityId = input.entityId
  if (input.columns !== undefined) data.columns = JSON.stringify(input.columns)
  if (input.indexes !== undefined) data.indexes = JSON.stringify(input.indexes)
  if (input.checks !== undefined) data.checks = JSON.stringify(input.checks)
  try {
    const row = await prisma.dbTable.update({ where: { id: tableId }, data })
    await audit({ userId, projectId, action: 'dbdesign.table_updated', entityType: 'db_table', entityId: row.id, summary: `Updated table ${row.name}` })
    return serializeTable(row)
  } catch (error) {
    if (isUniqueViolation(error)) throw conflict('Another table with that name already exists.')
    throw error
  }
}

export async function deleteTable(userId: string, projectId: string, tableId: string) {
  await getOwnedProject(userId, projectId)
  const existing = await prisma.dbTable.findFirst({ where: { id: tableId, projectId } })
  if (!existing) throw notFound('Table not found')
  await prisma.dbTable.delete({ where: { id: tableId } })
  await audit({ userId, projectId, action: 'dbdesign.table_deleted', entityType: 'db_table', entityId: tableId, summary: `Deleted table ${existing.name}` })
}

// ── Modules 7/8/9: Validation, normalization, indexes ──────────────────────

export async function getAnalysis(userId: string, projectId: string) {
  await getOwnedProject(userId, projectId)
  const data = await designData(projectId)
  const entityLikes = data.entities.map(asEntityLike)
  const tableLikes = data.tables.map(asTableLike)
  const relLikes = data.relationships.map(asRelationshipLike)
  const project = await getOwnedProject(userId, projectId)
  const issues = validateDesign(entityLikes, relLikes, tableLikes)
  const normalization = analyzeNormalization(entityLikes, tableLikes)
  const acceptance: Record<string, boolean> = {
    ...(await latestNormalizationAcceptance(projectId)),
    ...parseAcceptance(project),
  }
  const normalizationWithDecisions = normalization.map((n) => ({
    ...n,
    accepted: acceptance[`${n.table}:${n.level}`],
  }))
  const indexSuggestions = suggestIndexes(tableLikes)
  const errors = issues.filter((i) => i.severity === 'error').length
  return {
    validation: {
      issues,
      errors,
      warnings: issues.filter((i) => i.severity === 'warning').length,
      recommendations: issues.filter((i) => i.severity === 'recommendation').length,
      status: errors > 0 ? 'blocked' : 'ok',
      generatedAt: new Date().toISOString(),
    },
    normalization: normalizationWithDecisions,
    normalizationAcceptance: acceptance,
    indexSuggestions,
  }
}

// Accept/reject normalization recommendations: durable store is Project.normalizationAcceptance
// (a JSON map keyed by "<table>:<level>"). When a draft version exists we also mirror into its
// snapshot so a saved draft carries the decisions; getAnalysis merges both sources.
export async function setNormalizationAcceptance(
  userId: string,
  projectId: string,
  table: string,
  level: string,
  accepted: boolean,
) {
  const project = await getOwnedProject(userId, projectId)
  const key = `${table}:${level}`
  const acceptance = { ...parseAcceptance(project), [key]: accepted }
  await prisma.project.update({
    where: { id: projectId },
    data: { normalizationAcceptance: JSON.stringify(acceptance) },
  })
  const draft = await prisma.dbDesignVersion.findFirst({
    where: { projectId, status: 'draft' },
    orderBy: { version: 'desc' },
  })
  let persistedInDraft = false
  if (draft) {
    const snap = parseSnapshot(draft.snapshot)
    snap.normalizationAcceptance = { ...(snap.normalizationAcceptance ?? {}), [key]: accepted }
    await prisma.dbDesignVersion.update({ where: { id: draft.id }, data: { snapshot: JSON.stringify(snap) } })
    persistedInDraft = true
  }
  await audit({ userId, projectId, action: 'dbdesign.normalization_reviewed', entityType: 'db_table', summary: `Normalization ${level} for ${table} marked ${accepted ? 'accepted' : 'rejected'}` })
  return { table, level, accepted, persistedInDraft, durable: true as const, normalizationAcceptance: acceptance }
}

// ── Module 10/11: SQL + documentation ──────────────────────────────────────

export async function getSql(userId: string, projectId: string) {
  await getOwnedProject(userId, projectId)
  const data = await designData(projectId)
  const tables = data.tables.map(asTableLike)
  return {
    sql: generateSql(tables),
    tables: tables.map((t) => t.name),
    generatedAt: new Date().toISOString(),
  }
}

export async function getMigration(userId: string, projectId: string, fromVersion: number, toVersion: number) {
  await getOwnedProject(userId, projectId)
  const [from, to] = await Promise.all([
    prisma.dbDesignVersion.findFirst({ where: { projectId, version: fromVersion } }),
    prisma.dbDesignVersion.findFirst({ where: { projectId, version: toVersion } }),
  ])
  if (!from) throw notFound(`Source version v${fromVersion} not found`)
  if (!to) throw notFound(`Target version v${toVersion} not found`)
  const fromTables = parseSnapshot(from.snapshot).tables.map((t) => ({ name: t.name, columns: t.columns, indexes: t.indexes, checks: t.checks, entityId: t.entityId, kind: t.kind }))
  const toTables = parseSnapshot(to.snapshot).tables.map((t) => ({ name: t.name, columns: t.columns, indexes: t.indexes, checks: t.checks, entityId: t.entityId, kind: t.kind }))
  return {
    fromVersion,
    toVersion,
    sql: migrationSql(fromTables as TableLike[], toTables as TableLike[]),
    diff: diffTables(fromTables as TableLike[], toTables as TableLike[]),
  }
}

export async function getDocs(userId: string, projectId: string) {
  const project = await getOwnedProject(userId, projectId)
  const data = await designData(projectId)
  const sections = schemaDocumentationSections(
    project.name,
    data.tables.map(asTableLike),
    data.entities.map((e) => ({ name: e.name, description: e.description })),
    data.relationships.map((r) => ({ name: r.name, cardinality: r.cardinality, sourceName: r.sourceName ?? undefined, targetName: r.targetName ?? undefined })),
  )
  const issues = validateDesign(data.entities.map(asEntityLike), data.relationships.map(asRelationshipLike), data.tables.map(asTableLike))
  const normalization = analyzeNormalization(data.entities.map(asEntityLike), data.tables.map(asTableLike))

  const validationContent = issues.length
    ? issues.map((i) => {
        const where = i.table ? ` [${i.table}${i.attribute ? `.${i.attribute}` : ''}]` : i.entity ? ` [${i.entity}]` : ''
        const sug = i.suggestion ? `\n  Suggestion: ${i.suggestion}` : ''
        return `- **[${i.severity}] ${i.code}**${where} — ${i.message}${sug}`
      }).join('\n')
    : '_No validation issues found._'

  const withAnalysis = [
    ...sections.slice(0, 11),
    {
      title: 'Normalization analysis',
      content: normalization.length
        ? normalization.map((n) => `- **${n.table} · ${n.level} (${n.status})** — ${n.explanation}${n.suggestion ? `\n  Suggestion: ${n.suggestion}` : ''}`).join('\n')
        : '_No tables to analyze._',
    },
    ...sections.slice(12),
    { title: 'Validation report', content: validationContent },
  ]
  const markdown = `# Database Architecture — ${project.name}\n\n${withAnalysis.map((s) => `## ${s.title}\n\n${s.content}`).join('\n\n')}\n`
  return {
    title: `Database Architecture — ${project.name}`,
    subtitle: `${data.tables.length} table(s) · ${data.entities.length} entit${data.entities.length === 1 ? 'y' : 'ies'} · ${data.relationships.length} relationship(s)`,
    markdown,
    sections: withAnalysis,
  }
}

// ── Module 12: Versions, approval, restore, compare ────────────────────────

async function buildSnapshot(projectId: string): Promise<Snapshot> {
  const data = await designData(projectId)
  const sourceSrsVersion = await latestApprovedSrs(projectId)
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { normalizationAcceptance: true },
  })
  const durable = project ? parseAcceptance(project) : {}
  const latest = await latestNormalizationAcceptance(projectId)
  return {
    entities: data.entities,
    relationships: data.relationships,
    tables: data.tables,
    sourceSrsVersion,
    normalizationAcceptance: { ...latest, ...durable },
  }
}

export async function createVersion(
  userId: string,
  projectId: string,
  input: { title?: string; changeDescription?: string },
) {
  await getOwnedProject(userId, projectId)
  const snapshot = await buildSnapshot(projectId)
  const row = await createWithCodeRetry(async () => {
    const latest = await prisma.dbDesignVersion.findFirst({ where: { projectId }, orderBy: { version: 'desc' }, select: { version: true } })
    return prisma.dbDesignVersion.create({
      data: {
        projectId,
        version: (latest?.version ?? 0) + 1,
        title: input.title ?? '',
        changeDescription: input.changeDescription ?? '',
        status: 'draft',
        snapshot: JSON.stringify(snapshot),
        sourceSrsVersion: snapshot.sourceSrsVersion,
        createdById: userId,
      },
    })
  })
  await audit({ userId, projectId, action: 'dbdesign.version_created', entityType: 'db_design_version', entityId: row.id, summary: `Saved database design v${row.version}` })
  return serializeVersion(row)
}

export async function listVersions(userId: string, projectId: string) {
  await getOwnedProject(userId, projectId)
  const rows = await prisma.dbDesignVersion.findMany({ where: { projectId }, orderBy: { version: 'desc' } })
  return rows.map((r) => serializeVersion(r))
}

export async function getVersion(userId: string, projectId: string, versionId: string) {
  await getOwnedProject(userId, projectId)
  const row = await prisma.dbDesignVersion.findFirst({ where: { id: versionId, projectId } })
  if (!row) throw notFound('Version not found')
  return serializeVersion(row, true)
}

export async function submitVersion(userId: string, projectId: string, versionId: string) {
  await getOwnedProject(userId, projectId)
  const row = await prisma.dbDesignVersion.findFirst({ where: { id: versionId, projectId } })
  if (!row) throw notFound('Version not found')
  if (row.status === 'approved') throw conflict('Approved versions are immutable — save a new version to make changes.')
  const updated = await prisma.dbDesignVersion.update({ where: { id: versionId }, data: { status: 'in_review' } })
  await audit({ userId, projectId, action: 'dbdesign.version_submitted', entityType: 'db_design_version', entityId: versionId, summary: `Submitted database design v${row.version} for approval` })
  return serializeVersion(updated)
}

export async function approveVersion(userId: string, projectId: string, versionId: string) {
  await getOwnedProject(userId, projectId)
  const row = await prisma.dbDesignVersion.findFirst({ where: { id: versionId, projectId } })
  if (!row) throw notFound('Version not found')
  if (row.status === 'approved') throw conflict('This version is already approved.')
  const snap = parseSnapshot(row.snapshot)
  const issues = validateDesign(snap.entities.map(asEntityLike), snap.relationships.map(asRelationshipLike), snap.tables.map(asTableLike))
  const errors = issues.filter((i) => i.severity === 'error')
  if (errors.length > 0) {
    throw unprocessable(
      `Cannot approve database design v${row.version}: ${errors.length} blocking validation error(s). Fix them in the working model, save a new version, and approve that instead.`,
      { issues: errors },
    )
  }
  const updated = await prisma.dbDesignVersion.update({
    where: { id: versionId },
    data: { status: 'approved', approvedById: userId, approvedAt: new Date(), approvalIssues: JSON.stringify(issues) },
  })
  await audit({ userId, projectId, action: 'dbdesign.version_approved', entityType: 'db_design_version', entityId: versionId, summary: `Approved database design v${row.version} (frozen snapshot)` })
  return serializeVersion(updated)
}

export async function restoreVersion(userId: string, projectId: string, versionId: string) {
  await getOwnedProject(userId, projectId)
  const row = await prisma.dbDesignVersion.findFirst({ where: { id: versionId, projectId } })
  if (!row) throw notFound('Version not found')
  const snap = parseSnapshot(row.snapshot)

  const restored = await prisma.$transaction(async (tx) => {
    await tx.dbRelationship.deleteMany({ where: { projectId } })
    await tx.dbTable.deleteMany({ where: { projectId } })
    await tx.domainEntity.deleteMany({ where: { projectId } })

    // Entities first (relationships/tables reference by id strings only, no FK in schema)
    for (const e of snap.entities) {
      await tx.domainEntity.create({
        data: {
          id: e.id,
          projectId,
          name: e.name,
          description: e.description ?? '',
          businessPurpose: e.businessPurpose ?? '',
          entityType: e.entityType ?? 'core',
          attributes: JSON.stringify(e.attributes ?? []),
          relationships: JSON.stringify(e.relationships ?? []),
          ownership: e.ownership ?? '',
          lifecycle: e.lifecycle ?? '',
          persistence: e.persistence ?? 'logical',
          sourceRequirementIds: JSON.stringify(e.sourceRequirementIds ?? []),
          diagramX: e.diagramX ?? 0,
          diagramY: e.diagramY ?? 0,
          status: e.status ?? 'draft',
        },
      })
    }
    for (const r of snap.relationships) {
      await tx.dbRelationship.create({
        data: {
          id: r.id,
          projectId,
          sourceEntityId: r.sourceEntityId,
          targetEntityId: r.targetEntityId,
          name: r.name,
          cardinality: r.cardinality,
          sourceOptionality: r.sourceOptionality ?? 'required',
          targetOptionality: r.targetOptionality ?? 'required',
          ownership: r.ownership ?? '',
          referentialBehavior: r.referentialBehavior ?? 'restrict',
          businessMeaning: r.businessMeaning ?? '',
          description: r.description ?? '',
          uncertain: r.uncertain ?? false,
          fkColumn: r.fkColumn ?? '',
          junctionTableName: r.junctionTableName ?? '',
          status: r.status ?? 'proposed',
        },
      })
    }
    for (const t of snap.tables) {
      await tx.dbTable.create({
        data: {
          id: t.id,
          projectId,
          entityId: t.entityId ?? null,
          name: t.name,
          description: t.description ?? '',
          kind: t.kind ?? 'entity',
          columns: JSON.stringify(t.columns ?? []),
          indexes: JSON.stringify(t.indexes ?? []),
          checks: JSON.stringify((t as { checks?: unknown }).checks ?? []),
        },
      })
    }
    return tx.dbDesignVersion.create({
      data: {
        projectId,
        version: (await tx.dbDesignVersion.aggregate({ where: { projectId }, _max: { version: true } }))._max.version! + 1,
        title: `Restored from v${row.version}`,
        changeDescription: `Restored working model from approved snapshot v${row.version}; editing this new draft does not modify v${row.version}.`,
        status: 'draft',
        snapshot: JSON.stringify({ ...snap, normalizationAcceptance: snap.normalizationAcceptance ?? {} }),
        sourceSrsVersion: snap.sourceSrsVersion,
        createdById: userId,
      },
    })
  })
  await audit({ userId, projectId, action: 'dbdesign.version_restored', entityType: 'db_design_version', entityId: restored.id, summary: `Restored database design v${row.version} into a new draft v${restored.version}` })
  return serializeVersion(restored, true)
}

export interface VersionDiff {
  addedEntities: string[]
  removedEntities: string[]
  modifiedAttributes: { entity: string; added: string[]; removed: string[]; changed: { attribute: string; from: string; to: string }[] }[]
  addedRelationships: string[]
  removedRelationships: string[]
  tables: ReturnType<typeof diffTables>
}

export async function compareVersions(userId: string, projectId: string, fromId: string, toId: string): Promise<VersionDiff> {
  await getOwnedProject(userId, projectId)
  const [from, to] = await Promise.all([
    prisma.dbDesignVersion.findFirst({ where: { id: fromId, projectId } }),
    prisma.dbDesignVersion.findFirst({ where: { id: toId, projectId } }),
  ])
  if (!from) throw notFound('Source version not found')
  if (!to) throw notFound('Target version not found')
  const a = parseSnapshot(from.snapshot)
  const b = parseSnapshot(to.snapshot)

  const aEntities = new Map(a.entities.map((e) => [e.name, e]))
  const bEntities = new Map(b.entities.map((e) => [e.name, e]))
  const addedEntities = b.entities.filter((e) => !aEntities.has(e.name)).map((e) => e.name)
  const removedEntities = a.entities.filter((e) => !bEntities.has(e.name)).map((e) => e.name)
  const modifiedAttributes: VersionDiff['modifiedAttributes'] = []
  for (const be of b.entities) {
    const ae = aEntities.get(be.name)
    if (!ae) continue
    const aAttrs = new Map((ae.attributes ?? []).map((x) => [toSnake(x.name), x]))
    const bAttrs = new Map((be.attributes ?? []).map((x) => [toSnake(x.name), x]))
    const added = [...bAttrs.keys()].filter((k) => !aAttrs.has(k))
    const removed = [...aAttrs.keys()].filter((k) => !bAttrs.has(k))
    const changed: { attribute: string; from: string; to: string }[] = []
    for (const [key, bAttr] of bAttrs) {
      const aAttr = aAttrs.get(key)
      if (!aAttr) continue
      const fromType = `${aAttr.type}${aAttr.primaryKey ? ' PK' : ''}${aAttr.required ? ' required' : ''}`
      const toType = `${bAttr.type}${bAttr.primaryKey ? ' PK' : ''}${bAttr.required ? ' required' : ''}`
      if (fromType !== toType) changed.push({ attribute: bAttr.name, from: fromType, to: toType })
    }
    if (added.length || removed.length || changed.length) modifiedAttributes.push({ entity: be.name, added, removed, changed })
  }

  const relKey = (r: (typeof a.relationships)[number]) => `${r.sourceEntityId}->${r.targetEntityId}:${r.cardinality}:${r.name}`
  const aRels = new Map(a.relationships.map((r) => [relKey(r), r]))
  const bRels = new Map(b.relationships.map((r) => [relKey(r), r]))
  const nameOf = (snap: Snapshot, id: string) => snap.entities.find((e) => e.id === id)?.name ?? id
  const formatRel = (snap: Snapshot, r: (typeof a.relationships)[number]) => `${nameOf(snap, r.sourceEntityId)} ${r.cardinality} ${nameOf(snap, r.targetEntityId)} (${r.name})`
  const addedRelationships = b.relationships.filter((r) => !aRels.has(relKey(r))).map((r) => formatRel(b, r))
  const removedRelationships = a.relationships.filter((r) => !bRels.has(relKey(r))).map((r) => formatRel(a, r))

  return {
    addedEntities,
    removedEntities,
    modifiedAttributes,
    addedRelationships,
    removedRelationships,
    tables: diffTables(a.tables.map(asTableLike), b.tables.map(asTableLike)),
  }
}

// ── Module 15: AI-assisted architect (heuristic, suggestions only) ─────────

function heuristicSuggestions(
  entities: ReturnType<typeof serializeEntityFull>[],
  relationships: ReturnType<typeof serializeRelationship>[],
  tables: ReturnType<typeof serializeTable>[],
): Omit<DesignSuggestion, 'status' | 'createdAt'>[] {
  const out: Omit<DesignSuggestion, 'status' | 'createdAt'>[] = []
  const push = (kind: DesignSuggestion['kind'], title: string, rationale: string, payload: Record<string, unknown>) =>
    out.push({ id: uid(), kind, title, rationale, payload })

  const entityLikes = entities.map(asEntityLike)
  const tableLikes = tables.map(asTableLike)
  const normalization = analyzeNormalization(entityLikes, tableLikes)
  for (const finding of normalization.filter((f) => f.status === 'violation')) {
    push('normalization', `${finding.table}: review ${finding.level}`, `${finding.issue ?? finding.explanation} Suggestion: ${finding.suggestion ?? '—'} Impact: ${finding.impact ?? '—'}`, { table: finding.table, level: finding.level, suggestion: finding.suggestion })
  }

  for (const per of suggestIndexes(tableLikes)) {
    for (const idx of per.indexes) {
      push('index', `Index ${idx.name} on ${per.table}`, idx.reason ?? 'Foreign key / lookup support.', { table: per.table, index: idx })
    }
  }

  const tableByEntity = new Map(tables.filter((t) => t.entityId).map((t) => [t.entityId!, t]))
  for (const entity of entities) {
    if (entity.entityType === 'core' && entity.persistence === 'persisted' && !tableByEntity.has(entity.id)) {
      push('entity', `Generate table for "${entity.name}"`, `"${entity.name}" is a persisted core entity without a physical table yet.`, { entityId: entity.id, action: 'generate-table' })
    }
    const sensitive = entity.attributes.filter((a) => ['pii', 'regulated', 'confidential'].includes(String(a.sensitivity ?? '')))
    for (const attr of sensitive) {
      push('constraint', `Protect sensitive attribute ${entity.name}.${attr.name}`, `Attribute is classified "${attr.sensitivity}"; consider encryption at rest, restricted grants, and excluding it from logs/exports.`, { entityId: entity.id, attribute: attr.name, sensitivity: attr.sensitivity })
    }
    if (entity.attributes.length === 0 && entity.persistence === 'persisted') {
      push('question', `Clarify attributes for "${entity.name}"`, 'This persisted entity has no attributes, so no useful table can be generated yet.', { entityId: entity.id, action: 'clarify-attributes' })
    }
    if (!entity.sourceRequirementIds?.length) {
      push('question', `Trace "${entity.name}" to Phase 1 requirements`, 'No source FR/NFR codes are linked, so the design decision behind this entity is not traceable.', { entityId: entity.id, action: 'link-requirements' })
    }
  }

  for (const rel of relationships) {
    if (rel.uncertain) {
      push('question', `Confirm relationship "${rel.name}"`, `Marked uncertain: ${rel.sourceName ?? ''} ${rel.cardinality} ${rel.targetName ?? ''}. Confirm cardinality/optionality against Phase 1 before approving.`, { relationshipId: rel.id, action: 'confirm-relationship' })
    }
    if (rel.cardinality === 'many-to-many' && !tables.some((t) => t.kind === 'junction' && t.name === rel.junctionTableName)) {
      push('constraint', `Junction table for "${rel.name}"`, 'Many-to-many relationships need a junction table with a composite key (see Database Schema → Generate tables).', { relationshipId: rel.id, action: 'generate-junction' })
    }
  }

  // Candidate entities from requirement titles handled at import; here nouns in descriptions
  return out.slice(0, 30)
}

export async function getSuggestions(userId: string, projectId: string) {
  const project = await getOwnedProject(userId, projectId)
  return currentSuggestions(project)
}

export async function runSuggestions(userId: string, projectId: string) {
  const project = await getOwnedProject(userId, projectId)
  const data = await designData(projectId)
  const existing = currentSuggestions(project).filter((s) => s.status === 'proposed')
  const existingTitles = new Set(existing.map((s) => s.title))
  const fresh = heuristicSuggestions(data.entities, data.relationships, data.tables)
    .filter((s) => !existingTitles.has(s.title))
    .map((s) => ({ ...s, status: 'proposed' as const, createdAt: new Date().toISOString() }))
  const all = [...existing, ...fresh]
  await saveSuggestions(projectId, all)
  await audit({ userId, projectId, action: 'dbdesign.suggestions_generated', entityType: 'project', entityId: projectId, summary: `Generated ${fresh.length} new Phase 2 design suggestion(s) (proposed only)` })
  return all
}

export async function applySuggestion(userId: string, projectId: string, suggestionId: string) {
  const project = await getOwnedProject(userId, projectId)
  const suggestions = currentSuggestions(project)
  const target = suggestions.find((s) => s.id === suggestionId)
  if (!target) throw notFound('Suggestion not found')
  if (target.status !== 'proposed') throw conflict(`Suggestion is already ${target.status}.`)

  const action = String(target.payload.action ?? '')
  let appliedDetail = 'Marked reviewed; no automatic model change was made.'
  if (action === 'generate-table' && typeof target.payload.entityId === 'string') {
    await generateTables(userId, projectId)
    appliedDetail = 'Generated physical tables from approved domain entities.'
  } else if (action === 'generate-junction') {
    await generateTables(userId, projectId)
    appliedDetail = 'Generated junction table for the many-to-many relationship.'
  } else if (action === 'generate-tables') {
    await generateTables(userId, projectId)
    appliedDetail = 'Generated physical tables.'
  }
  // Index/constraint/normalization/question suggestions are advisory: accepting records the decision, model edits stay manual.
  target.status = 'accepted'
  await saveSuggestions(projectId, suggestions)
  await audit({ userId, projectId, action: 'dbdesign.suggestion_accepted', entityType: 'project', entityId: projectId, summary: `Accepted suggestion “${target.title}” — ${appliedDetail}` })
  return { suggestion: target, appliedDetail }
}

export async function dismissSuggestion(userId: string, projectId: string, suggestionId: string) {
  const project = await getOwnedProject(userId, projectId)
  const suggestions = currentSuggestions(project)
  const target = suggestions.find((s) => s.id === suggestionId)
  if (!target) throw notFound('Suggestion not found')
  target.status = 'dismissed'
  await saveSuggestions(projectId, suggestions)
  await audit({ userId, projectId, action: 'dbdesign.suggestion_dismissed', entityType: 'project', entityId: projectId, summary: `Dismissed suggestion “${target.title}”` })
  return target
}

// ── Overview ───────────────────────────────────────────────────────────────

export async function getDbOverview(userId: string, projectId: string) {
  const project = await getOwnedProject(userId, projectId)
  const data = await designData(projectId)
  const analysis = await getAnalysis(userId, projectId)
  const versions = await prisma.dbDesignVersion.findMany({ where: { projectId }, orderBy: { version: 'desc' }, take: 5 })

  const reviewed = ['confirmed', 'approved']
  const approvedEntities = data.entities.filter((e) => reviewed.includes(e.status)).length
  const withPk = data.tables.filter((t) => t.columns.some((c) => c.primaryKey)).length
  const steps = [
    { key: 'import', label: 'Import approved Phase 1 requirements', done: data.entities.length > 0, hint: data.entities.length ? `${data.entities.length} entit${data.entities.length === 1 ? 'y' : 'ies'} available` : 'Run Requirement Import' },
    { key: 'entities', label: 'Review & approve domain entities', done: approvedEntities > 0, hint: `${approvedEntities}/${data.entities.length} confirmed or approved` },
    { key: 'attributes', label: 'Define attributes', done: data.entities.some((e) => e.attributes.length > 0), hint: `${data.entities.reduce((n, e) => n + e.attributes.length, 0)} attribute(s)` },
    { key: 'relationships', label: 'Define relationships & cardinality', done: data.relationships.length > 0, hint: `${data.relationships.length} relationship(s)` },
    { key: 'diagram', label: 'ER diagram', done: data.entities.length > 0, hint: 'Rendered live from the saved model' },
    { key: 'tables', label: 'Generate physical tables', done: data.tables.length > 0, hint: `${data.tables.length} table(s), ${withPk} with primary key` },
    { key: 'validation', label: 'Validate design', done: analysis.validation.errors === 0 && data.tables.length > 0, hint: `${analysis.validation.errors} error(s), ${analysis.validation.warnings} warning(s)` },
    { key: 'sql', label: 'Generate PostgreSQL SQL', done: data.tables.length > 0, hint: data.tables.length ? 'DDL available in SQL Generator' : 'Generate tables first' },
    { key: 'versions', label: 'Save a design version', done: versions.length > 0, hint: versions.length ? `Latest v${versions[0].version} (${versions[0].status})` : 'No versions yet' },
    { key: 'approval', label: 'Approve & freeze a version', done: versions.some((v) => v.status === 'approved'), hint: versions.some((v) => v.status === 'approved') ? 'An approved immutable snapshot exists' : 'Approve from Version History / Approval' },
  ]
  const doneCount = steps.filter((s) => s.done).length

  return {
    project: { id: project.id, name: project.name, status: project.status },
    stats: {
      entities: data.entities.length,
      persistedEntities: data.entities.filter((e) => e.persistence === 'persisted').length,
      approvedEntities,
      attributes: data.entities.reduce((n, e) => n + e.attributes.length, 0),
      relationships: data.relationships.length,
      tables: data.tables.length,
      columns: data.tables.reduce((n, t) => n + t.columns.length, 0),
      versions: versions.length,
      approvedVersions: (await prisma.dbDesignVersion.count({ where: { projectId, status: 'approved' } })),
      validationErrors: analysis.validation.errors,
      validationWarnings: analysis.validation.warnings,
    },
    progress: Math.round((doneCount / steps.length) * 100),
    steps,
    validationStatus: analysis.validation.status,
    latestVersions: versions.map((v) => serializeVersion(v)),
    phase1Links: {
      requirements: `/projects/${project.id}?tab=requirements`,
      domain: `/projects/${project.id}?tab=domain`,
      srs: `/projects/${project.id}?tab=srs`,
    },
  }
}

export async function getDiagram(userId: string, projectId: string, level: string) {
  await getOwnedProject(userId, projectId)
  const data = await designData(projectId)
  const tableByEntity = new Map(data.tables.filter((t) => t.entityId).map((t) => [t.entityId!, t]))

  const nodes = data.entities.map((e, i) => {
    const x = e.diagramX || 80 + (i % 4) * 320
    const y = e.diagramY || 60 + Math.floor(i / 4) * 300
    const table = tableByEntity.get(e.id)
    const attrs =
      level === 'physical' && table
        ? table.columns.map((c) => ({
            name: c.name,
            detail: `${c.type}${c.primaryKey ? ' PK' : ''}${c.references ? ' FK' : ''}`,
          }))
        : level === 'conceptual'
          ? e.attributes.slice(0, 6).map((a) => ({ name: a.name, detail: '' }))
          : e.attributes.map((a) => ({
              name: a.name,
              detail: `${a.type}${a.primaryKey ? ' PK' : ''}${a.foreignKey ? ' FK' : ''}${a.unique ? ' UQ' : ''}`,
            }))
    return {
      id: e.id,
      name: e.name,
      entityType: e.entityType,
      persistence: e.persistence,
      status: e.status,
      tableName: table?.name ?? null,
      x,
      y,
      attributes: attrs,
      attributeCount: e.attributes.length,
      columns: table ? table.columns.map((c) => ({ name: c.name, type: c.type, primaryKey: !!c.primaryKey, foreignKey: !!c.references, references: c.references ?? null })) : [],
    }
  })

  const edges = data.relationships.map((r) => ({
    id: r.id,
    sourceId: r.sourceEntityId,
    targetId: r.targetEntityId,
    name: r.name,
    cardinality: r.cardinality,
    label: cardinalityShort(r.cardinality),
    referentialBehavior: r.referentialBehavior,
    uncertain: r.uncertain,
    junctionTableName: r.junctionTableName,
    fkColumn: r.fkColumn,
    status: r.status,
    description: r.description,
  }))

  return { level, nodes, edges }
}

export function cardinalityShort(cardinality: string): string {
  switch (cardinality) {
    case 'one-to-one': return '1 — 1'
    case 'one-to-many': return '1 — N'
    case 'many-to-one': return 'N — 1'
    case 'many-to-many': return 'M — N'
    default: return cardinality
  }
}

export { onDeleteForBehavior }
