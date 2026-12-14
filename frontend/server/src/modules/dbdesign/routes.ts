import { Router } from 'express'
import { z } from 'zod'
import { created, noContent, ok } from '../../http/respond.js'
import { parse } from '../../http/validate.js'
import { currentUser, requireAuth } from '../../middleware/auth.js'
import { ENTITY_PERSISTENCE, REQUIREMENT_STATUSES } from '../../domain/constants.js'
import {
  applySuggestion,
  approveVersion,
  compareVersions,
  createPhase2Entity,
  createRelationship,
  createTable,
  deleteRelationship,
  deleteTable,
  dismissSuggestion,
  generateTables,
  getAnalysis,
  getDbOverview,
  getDiagram,
  getDocs,
  getImport,
  getMigration,
  getSql,
  getSuggestions,
  getVersion,
  importRequirements,
  listVersions,
  listPhase2Entities,
  mergeEntities,
  restoreVersion,
  runSuggestions,
  saveDiagramPositions,
  setNormalizationAcceptance,
  submitVersion,
  updatePhase2Entity,
  updateRelationship,
  updateTable,
  createVersion,
} from './service.js'
import { renderPdf } from '../documents/pdf.js'
import { badRequest } from '../../http/errors.js'

const pid = (req: { params: Record<string, string> }) => req.params.projectId
const uid = (req: { user?: { id: string } }) => currentUser(req as never).id

const attributeSchema = z.object({
  name: z.string().trim().min(1).max(80),
  type: z.string().trim().min(1).max(40),
  required: z.boolean().default(false),
  length: z.number().int().positive().max(65535).nullable().optional(),
  precision: z.number().int().positive().max(65).nullable().optional(),
  scale: z.number().int().min(0).max(30).nullable().optional(),
  description: z.string().max(500).optional(),
  defaultValue: z.string().max(200).optional(),
  example: z.string().max(200).optional(),
  unique: z.boolean().optional(),
  primaryKey: z.boolean().optional(),
  foreignKey: z.boolean().optional(),
  nullable: z.boolean().optional(),
  validation: z.string().max(500).optional(),
  sensitivity: z.string().max(40).optional(),
  enumValues: z.array(z.string().trim().min(1).max(60)).max(100).optional(),
  references: z
    .object({ entity: z.string().max(120).optional(), attribute: z.string().max(80).optional() })
    .nullable()
    .optional(),
})

const ENTITY_TYPES = ['core', 'supporting', 'associative', 'value_object', 'reference', 'external'] as const

const entityCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().max(2000).default(''),
  businessPurpose: z.string().max(2000).default(''),
  entityType: z.enum(ENTITY_TYPES).default('core'),
  attributes: z.array(attributeSchema).max(80).default([]),
  relationships: z
    .array(z.object({ to: z.string().max(120), type: z.string().max(40), description: z.string().max(300).default('') }))
    .max(30)
    .default([]),
  ownership: z.string().max(300).default(''),
  lifecycle: z.string().max(2000).default(''),
  persistence: z.enum(ENTITY_PERSISTENCE).default('logical'),
  sourceRequirementIds: z.array(z.string().max(40)).max(50).default([]),
  diagramX: z.number().optional(),
  diagramY: z.number().optional(),
  status: z.enum(REQUIREMENT_STATUSES).default('draft'),
})

const entityUpdateSchema = entityCreateSchema.partial()

const CARDINALITIES = ['one-to-one', 'one-to-many', 'many-to-one', 'many-to-many'] as const
const BEHAVIORS = ['cascade', 'restrict', 'set_null', 'no_action'] as const
const OPTION = ['required', 'optional'] as const

const relationshipSchema = z.object({
  sourceEntityId: z.string().min(1),
  targetEntityId: z.string().min(1),
  name: z.string().trim().min(1).max(160),
  cardinality: z.enum(CARDINALITIES),
  sourceOptionality: z.enum(OPTION).default('required'),
  targetOptionality: z.enum(OPTION).default('required'),
  ownership: z.string().max(300).default(''),
  referentialBehavior: z.enum(BEHAVIORS).default('restrict'),
  businessMeaning: z.string().max(1000).default(''),
  description: z.string().max(1000).default(''),
  uncertain: z.boolean().default(false),
  status: z.enum(REQUIREMENT_STATUSES).default('proposed'),
})

const columnSchema = z.object({
  name: z.string().trim().min(1).max(80),
  type: z.string().trim().min(1).max(60),
  columnType: z.string().max(80).optional(),
  length: z.number().int().positive().max(65535).nullable().optional(),
  precision: z.number().int().positive().max(65).nullable().optional(),
  scale: z.number().int().min(0).max(30).nullable().optional(),
  nullable: z.boolean(),
  primaryKey: z.boolean().optional(),
  unique: z.boolean().optional(),
  defaultValue: z.string().max(300).optional(),
  enumName: z.string().max(100).optional(),
  enumValues: z.array(z.string().trim().min(1).max(60)).max(100).optional(),
  references: z
    .object({ table: z.string().max(120), column: z.string().max(80), relationshipId: z.string().max(80).optional() })
    .nullable()
    .optional(),
  check: z.string().max(500).optional(),
  description: z.string().max(500).optional(),
  sensitivity: z.string().max(40).optional(),
  example: z.string().max(200).optional(),
  sourceAttribute: z.string().max(80).optional(),
  onDelete: z.string().max(40).optional(),
})

const tableCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().max(2000).default(''),
  kind: z.enum(['entity', 'junction', 'reference']).default('entity'),
  entityId: z.string().nullable().optional(),
  columns: z.array(columnSchema).min(1).max(120),
  indexes: z
    .array(
      z.object({
        name: z.string().max(120),
        columns: z.array(z.string().max(80)).min(1),
        unique: z.boolean().optional(),
        partial: z.string().max(500).optional(),
        reason: z.string().max(500).optional(),
        suggested: z.boolean().optional(),
      }),
    )
    .max(40)
    .default([]),
  checks: z.array(z.object({ name: z.string().max(120), expression: z.string().max(1000) })).max(40).default([]),
})

const tableUpdateSchema = tableCreateSchema.partial()

const mergeSchema = z.object({ survivorEntityId: z.string().min(1), duplicateEntityId: z.string().min(1) })
const positionsSchema = z.object({
  positions: z.array(z.object({ entityId: z.string().min(1), x: z.number(), y: z.number() })).min(1).max(200),
})
const versionCreateSchema = z.object({
  title: z.string().max(200).default(''),
  changeDescription: z.string().max(2000).default(''),
})
const compareQuerySchema = z.object({ fromId: z.string().min(1), toId: z.string().min(1) })
const migrationQuerySchema = z.object({ fromVersion: z.coerce.number().int().positive(), toVersion: z.coerce.number().int().positive() })
const normalizationSchema = z.object({
  table: z.string().min(1).max(120),
  level: z.string().min(1).max(40),
  accepted: z.boolean(),
})

export const dbDesignRouter = Router({ mergeParams: true })
dbDesignRouter.use(requireAuth)

dbDesignRouter.get('/catalog', (_req, res) => {
  ok(res, {
    dataTypes: ['uuid', 'integer', 'bigint', 'decimal', 'string', 'text', 'boolean', 'date', 'time', 'timestamp', 'json', 'enum'],
    cardinalities: CARDINALITIES,
    referentialBehaviors: BEHAVIORS,
    optionalities: OPTION,
    entityTypes: ENTITY_TYPES,
    persistences: ENTITY_PERSISTENCE,
    statuses: REQUIREMENT_STATUSES,
    sensitivities: ['public', 'internal', 'confidential', 'pii', 'regulated'],
    pgTypeMap: {
      uuid: 'uuid', integer: 'integer', bigint: 'bigint', decimal: 'numeric(precision,scale)',
      string: 'character varying(length)', text: 'text', boolean: 'boolean', date: 'date', time: 'time',
      timestamp: 'timestamp with time zone', json: 'jsonb', enum: 'named enum type or text',
    },
  })
})

dbDesignRouter.get('/overview', async (req, res) => {
  ok(res, await getDbOverview(uid(req), pid(req)))
})

dbDesignRouter.get('/import', async (req, res) => {
  ok(res, await getImport(uid(req), pid(req)))
})

dbDesignRouter.post('/import', async (req, res) => {
  created(res, await importRequirements(uid(req), pid(req)))
})

dbDesignRouter.get('/entities', async (req, res) => {
  ok(res, await listPhase2Entities(uid(req), pid(req)))
})

dbDesignRouter.post('/entities', async (req, res) => {
  const body = parse(entityCreateSchema, req.body)
  created(res, await createPhase2Entity(uid(req), pid(req), body))
})

dbDesignRouter.patch('/entities/:entityId', async (req, res) => {
  const body = parse(entityUpdateSchema, req.body)
  ok(res, await updatePhase2Entity(uid(req), pid(req), req.params.entityId, body))
})

dbDesignRouter.delete('/entities/:entityId', async (req, res) => {
  // Reuse Phase 1 delete semantics via direct service import below would create a cycle risk in docs; inline:
  const { prisma } = await import('../../db.js')
  const { getOwnedProject } = await import('../../services/projectAccess.js')
  const { audit } = await import('../../services/audit.js')
  const { notFound } = await import('../../http/errors.js')
  await getOwnedProject(uid(req), pid(req))
  const row = await prisma.domainEntity.findFirst({ where: { id: req.params.entityId, projectId: pid(req) } })
  if (!row) throw notFound('Entity not found')
  await prisma.domainEntity.delete({ where: { id: req.params.entityId } })
  await audit({ userId: uid(req), projectId: pid(req), action: 'entity.deleted', entityType: 'domain_entity', entityId: row.id, summary: `Removed domain entity ${row.name}` })
  noContent(res)
})

dbDesignRouter.post('/entities/merge', async (req, res) => {
  const body = parse(mergeSchema, req.body)
  ok(res, await mergeEntities(uid(req), pid(req), body.survivorEntityId, body.duplicateEntityId))
})

dbDesignRouter.get('/diagram', async (req, res) => {
  const level = typeof req.query.level === 'string' && ['conceptual', 'logical', 'physical'].includes(req.query.level) ? req.query.level : 'logical'
  ok(res, await getDiagram(uid(req), pid(req), level))
})

dbDesignRouter.post('/diagram/positions', async (req, res) => {
  const body = parse(positionsSchema, req.body)
  ok(res, await saveDiagramPositions(uid(req), pid(req), body.positions))
})

dbDesignRouter.get('/relationships', async (req, res) => {
  const { relationships } = await getOverviewRelationships(req)
  ok(res, relationships)
})

async function getOverviewRelationships(req: { user?: { id: string }; params: Record<string, string> }) {
  const { prisma } = await import('../../db.js')
  const { getOwnedProject } = await import('../../services/projectAccess.js')
  await getOwnedProject(uid(req), pid(req))
  const [rels, entities] = await Promise.all([
    prisma.dbRelationship.findMany({ where: { projectId: pid(req) }, orderBy: { createdAt: 'asc' } }),
    prisma.domainEntity.findMany({ where: { projectId: pid(req) }, select: { id: true, name: true } }),
  ])
  const names = new Map(entities.map((e) => [e.id, e.name]))
  return {
    relationships: rels.map((r) => ({
      ...r,
      sourceName: names.get(r.sourceEntityId) ?? null,
      targetName: names.get(r.targetEntityId) ?? null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    })),
  }
}

dbDesignRouter.post('/relationships', async (req, res) => {
  const body = parse(relationshipSchema, req.body)
  created(res, await createRelationship(uid(req), pid(req), body))
})

dbDesignRouter.patch('/relationships/:relationshipId', async (req, res) => {
  const body = parse(relationshipSchema.partial(), req.body)
  ok(res, await updateRelationship(uid(req), pid(req), req.params.relationshipId, body))
})

dbDesignRouter.delete('/relationships/:relationshipId', async (req, res) => {
  await deleteRelationship(uid(req), pid(req), req.params.relationshipId)
  noContent(res)
})

dbDesignRouter.post('/tables/generate', async (req, res) => {
  ok(res, await generateTables(uid(req), pid(req)))
})

dbDesignRouter.get('/tables', async (req, res) => {
  const overview = await getDbOverview(uid(req), pid(req))
  void overview
  const { prisma } = await import('../../db.js')
  const { parseRecords } = await import('../../db.js')
  const rows = await prisma.dbTable.findMany({ where: { projectId: pid(req) }, orderBy: { name: 'asc' } })
  ok(res, rows.map((r) => ({
    id: r.id, projectId: r.projectId, entityId: r.entityId, name: r.name, description: r.description, kind: r.kind,
    columns: parseRecords(r.columns), indexes: parseRecords(r.indexes), checks: parseRecords(r.checks),
    createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString(),
  })))
})

dbDesignRouter.post('/tables', async (req, res) => {
  const body = parse(tableCreateSchema, req.body)
  created(res, await createTable(uid(req), pid(req), body as never))
})

dbDesignRouter.patch('/tables/:tableId', async (req, res) => {
  const body = parse(tableUpdateSchema, req.body)
  ok(res, await updateTable(uid(req), pid(req), req.params.tableId, body as never))
})

dbDesignRouter.delete('/tables/:tableId', async (req, res) => {
  await deleteTable(uid(req), pid(req), req.params.tableId)
  noContent(res)
})

dbDesignRouter.get('/analysis', async (req, res) => {
  ok(res, await getAnalysis(uid(req), pid(req)))
})

dbDesignRouter.post('/normalization/review', async (req, res) => {
  const body = parse(normalizationSchema, req.body)
  ok(res, await setNormalizationAcceptance(uid(req), pid(req), body.table, body.level, body.accepted))
})

dbDesignRouter.get('/sql', async (req, res) => {
  ok(res, await getSql(uid(req), pid(req)))
})

dbDesignRouter.get('/migration', async (req, res) => {
  const query = parse(migrationQuerySchema, req.query, 'query')
  ok(res, await getMigration(uid(req), pid(req), query.fromVersion, query.toVersion))
})

dbDesignRouter.get('/docs/markdown', async (req, res) => {
  const docs = await getDocs(uid(req), pid(req))
  const filename = `database-design-${pid(req)}.md`
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
  res.send(docs.markdown)
})

dbDesignRouter.get('/docs/pdf', async (req, res) => {
  const docs = await getDocs(uid(req), pid(req))
  const buffer = await renderPdf(docs.title, docs.subtitle, docs.sections)
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', `attachment; filename="database-design-${pid(req)}.pdf"`)
  res.setHeader('Content-Length', String(buffer.length))
  res.send(buffer)
})

dbDesignRouter.get('/docs', async (req, res) => {
  ok(res, await getDocs(uid(req), pid(req)))
})

dbDesignRouter.get('/versions', async (req, res) => {
  ok(res, await listVersions(uid(req), pid(req)))
})

dbDesignRouter.post('/versions', async (req, res) => {
  const body = parse(versionCreateSchema, req.body ?? {})
  created(res, await createVersion(uid(req), pid(req), body))
})

dbDesignRouter.get('/versions/compare', async (req, res) => {
  const query = parse(compareQuerySchema, req.query, 'query')
  ok(res, await compareVersions(uid(req), pid(req), query.fromId, query.toId))
})

dbDesignRouter.get('/versions/:versionId', async (req, res) => {
  ok(res, await getVersion(uid(req), pid(req), req.params.versionId))
})

dbDesignRouter.post('/versions/:versionId/submit', async (req, res) => {
  ok(res, await submitVersion(uid(req), pid(req), req.params.versionId))
})

dbDesignRouter.post('/versions/:versionId/approve', async (req, res) => {
  ok(res, await approveVersion(uid(req), pid(req), req.params.versionId))
})

dbDesignRouter.post('/versions/:versionId/restore', async (req, res) => {
  created(res, await restoreVersion(uid(req), pid(req), req.params.versionId))
})

dbDesignRouter.get('/suggestions', async (req, res) => {
  ok(res, await getSuggestions(uid(req), pid(req)))
})

dbDesignRouter.post('/suggestions/run', async (req, res) => {
  created(res, await runSuggestions(uid(req), pid(req)))
})

dbDesignRouter.post('/suggestions/:suggestionId/accept', async (req, res) => {
  ok(res, await applySuggestion(uid(req), pid(req), req.params.suggestionId))
})

dbDesignRouter.post('/suggestions/:suggestionId/dismiss', async (req, res) => {
  ok(res, await dismissSuggestion(uid(req), pid(req), req.params.suggestionId))
})

export function assertBadRequest(message: string): never {
  throw badRequest(message)
}
