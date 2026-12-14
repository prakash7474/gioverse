import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  app,
  auth,
  createProject,
  prisma,
  registerUser,
  request,
  resetDatabase,
} from './helpers.js'

const db = (projectId: string) => `/api/projects/${projectId}/database`

async function confirmedRequirement(token: string, projectId: string) {
  const response = await request(app)
    .post(`/api/projects/${projectId}/requirements/functional`)
    .set(auth(token))
    .send({ title: 'Customer can place an order', status: 'confirmed' })
    .expect(201)
  return response.body.data as { id: string; code: string }
}

async function createEntity(
  token: string,
  projectId: string,
  overrides: Record<string, unknown> = {},
) {
  const response = await request(app)
    .post(`${db(projectId)}/entities`)
    .set(auth(token))
    .send({ name: 'Customer', persistence: 'persisted', entityType: 'core', ...overrides })
  return response
}

describe('phase 2 — database architecture', () => {
  beforeAll(resetDatabase)
  afterAll(async () => {
    await resetDatabase()
    await prisma.$disconnect()
  })

  it('gates requirement import until Phase 1 deliverables are reviewed', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    const blocked = await request(app)
      .post(`${db(project.id)}/import`)
      .set(auth(token))
    expect(blocked.status).toBe(409)
    expect(blocked.body.error.details.gate.approvedFunctionalRequirements).toBe(0)

    const payload = await request(app)
      .get(`${db(project.id)}/import`)
      .set(auth(token))
      .expect(200)
    expect(payload.body.data.ready).toBe(false)
    expect(payload.body.data.missingInformation.length).toBeGreaterThan(0)

    await confirmedRequirement(token, project.id)

    const imported = await request(app)
      .post(`${db(project.id)}/import`)
      .set(auth(token))
      .expect(201)
    expect(imported.body.data.ready).toBe(true)
    expect(imported.body.data.gate.approvedFunctionalRequirements).toBe(1)
    expect(Array.isArray(imported.body.data.candidateEntities)).toBe(true)
    expect(imported.body.data.functionalRequirements[0].code).toBe('FR-001')
  })

  it('validates entity and attribute input, and prevents duplicate names', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    const created = await createEntity(token, project.id, {
      attributes: [
        { name: 'customer_id', type: 'uuid', required: true, primaryKey: true },
        { name: 'email', type: 'string', required: true, unique: true, length: 255 },
      ],
    })
    expect(created.status).toBe(201)
    expect(created.body.data.attributes).toHaveLength(2)
    const entityId = created.body.data.id as string

    const duplicateName = await createEntity(token, project.id, {})
    expect(duplicateName.status).toBe(409)

    const duplicateAttr = await createEntity(token, project.id, {
      name: 'Account',
      attributes: [
        { name: 'code', type: 'string', required: true },
        { name: 'code', type: 'string', required: false },
      ],
    })
    expect(duplicateAttr.status).toBe(400)

    const enumWithoutValues = await createEntity(token, project.id, {
      name: 'Ticket',
      attributes: [{ name: 'state', type: 'enum', required: true }],
    })
    expect(enumWithoutValues.status).toBe(400)

    const nullablePk = await createEntity(token, project.id, {
      name: 'Card',
      attributes: [{ name: 'id', type: 'uuid', required: false, nullable: true, primaryKey: true }],
    })
    expect(nullablePk.status).toBe(400)

    const updated = await request(app)
      .patch(`${db(project.id)}/entities/${entityId}`)
      .set(auth(token))
      .send({ businessPurpose: 'Holds paying customers', status: 'confirmed' })
      .expect(200)
    expect(updated.body.data.status).toBe('confirmed')
    expect(updated.body.data.businessPurpose).toBe('Holds paying customers')
  })

  it('merges duplicate entities and keeps traceability', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    const survivor = (await createEntity(token, project.id, {
      name: 'Client',
      attributes: [{ name: 'id', type: 'uuid', required: true, primaryKey: true }],
      sourceRequirementIds: ['FR-001'],
    })).body.data
    const duplicate = (await createEntity(token, project.id, {
      name: 'Clients',
      attributes: [{ name: 'phone', type: 'string', required: false }],
      sourceRequirementIds: ['FR-002'],
    })).body.data

    const merged = await request(app)
      .post(`${db(project.id)}/entities/merge`)
      .set(auth(token))
      .send({ survivorEntityId: survivor.id, duplicateEntityId: duplicate.id })
      .expect(200)
    expect(merged.body.data.name).toBe('Client')
    expect(merged.body.data.attributes.map((a: { name: string }) => a.name)).toContain('phone')
    expect(merged.body.data.sourceRequirementIds).toEqual(
      expect.arrayContaining(['FR-001', 'FR-002']),
    )
    expect(
      await prisma.domainEntity.count({ where: { projectId: project.id } }),
    ).toBe(1)
  })

  it('creates relationships with cardinality, FK mapping and junction tables', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)
    const customer = (await createEntity(token, project.id, { name: 'Customer' })).body.data
    const order = (await createEntity(token, project.id, { name: 'Order' })).body.data

    const invalid = await request(app)
      .post(`${db(project.id)}/relationships`)
      .set(auth(token))
      .send({
        sourceEntityId: customer.id,
        targetEntityId: order.id,
        name: 'orders',
        cardinality: 'one-to-many-to-many',
      })
    expect(invalid.status).toBe(400)

    const missingTarget = await request(app)
      .post(`${db(project.id)}/relationships`)
      .set(auth(token))
      .send({
        sourceEntityId: customer.id,
        targetEntityId: 'does-not-exist',
        name: 'orders',
        cardinality: 'one-to-many',
      })
    expect(missingTarget.status).toBe(400)

    const oneToMany = await request(app)
      .post(`${db(project.id)}/relationships`)
      .set(auth(token))
      .send({
        sourceEntityId: customer.id,
        targetEntityId: order.id,
        name: 'Customer places orders',
        cardinality: 'one-to-many',
        referentialBehavior: 'cascade',
        businessMeaning: 'A customer can have many orders.',
      })
      .expect(201)
    expect(oneToMany.body.data.fkColumn).toBe('customer_id')
    expect(oneToMany.body.data.sourceName).toBe('Customer')

    const manyToMany = await request(app)
      .post(`${db(project.id)}/relationships`)
      .set(auth(token))
      .send({
        sourceEntityId: order.id,
        targetEntityId: customer.id,
        name: 'Shared accounts',
        cardinality: 'many-to-many',
      })
      .expect(201)
    expect(manyToMany.body.data.junctionTableName).toBe('customer_orders')

    const listed = await request(app)
      .get(`${db(project.id)}/relationships`)
      .set(auth(token))
      .expect(200)
    expect(listed.body.data).toHaveLength(2)

    await request(app)
      .delete(`${db(project.id)}/relationships/${manyToMany.body.data.id}`)
      .set(auth(token))
      .expect(204)
  })

  it('generates physical tables, keys, junction tables and foreign keys', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)
    const customer = (await createEntity(token, project.id, {
      name: 'Customer',
      attributes: [
        { name: 'email', type: 'string', required: true, unique: true },
        { name: 'riskScore', type: 'decimal', required: false, precision: 5, scale: 2 },
      ],
    })).body.data
    const order = (await createEntity(token, project.id, {
      name: 'Order',
      attributes: [{ name: 'placedAt', type: 'timestamp', required: true }],
    })).body.data
    await createEntity(token, project.id, {
      name: 'Availability slot',
      persistence: 'logical',
    })

    await request(app)
      .post(`${db(project.id)}/relationships`)
      .set(auth(token))
      .send({
        sourceEntityId: customer.id,
        targetEntityId: order.id,
        name: 'Customer orders',
        cardinality: 'one-to-many',
        targetOptionality: 'optional',
      })
      .expect(201)

    const generated = await request(app)
      .post(`${db(project.id)}/tables/generate`)
      .set(auth(token))
      .expect(200)

    const tables = generated.body.data.tables as { name: string; columns: { name: string; primaryKey?: boolean; references?: { table: string } }[]; kind: string }[]
    const customers = tables.find((t) => t.name === 'customers')!
    const orders = tables.find((t) => t.name === 'orders')!
    expect(customers.columns.some((c) => c.name === 'id' && c.primaryKey)).toBe(true)
    expect(customers.columns.some((c) => c.name === 'email' && c.unique)).toBe(true)
    expect(customers.columns.some((c) => c.name === 'risk_score')).toBe(true)
    expect(orders.columns.find((c) => c.name === 'customer_id')?.references?.table).toBe('customers')
    expect(orders.columns.find((c) => c.name === 'customer_id')).toBeTruthy()
    expect(generated.body.data.skipped.map((s: { entity: string }) => s.entity)).toContain('Availability slot')

    // The FK index recommended during generation is persisted on the table.
    const persisted = await request(app)
      .get(`${db(project.id)}/tables`)
      .set(auth(token))
      .expect(200)
    const ordersRow = persisted.body.data.find((t: { name: string }) => t.name === 'orders')
    const fkIndex = ordersRow.indexes.find((i: { columns: string[] }) => i.columns[0] === 'customer_id')
    expect(fkIndex).toBeTruthy()
    expect(fkIndex.reason).toContain('Foreign key')

    // Already-indexed columns are not suggested again.
    const analysis = await request(app)
      .get(`${db(project.id)}/analysis`)
      .set(auth(token))
      .expect(200)
    expect(
      analysis.body.data.indexSuggestions.some(
        (entry: { table: string; indexes: { columns: string[] }[] }) =>
          entry.table === 'orders' && entry.indexes.some((i) => i.columns[0] === 'customer_id'),
      ),
    ).toBe(false)
  })

  it('blocks approval while validation errors exist, then freezes an approved version', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)
    await createEntity(token, project.id, { name: 'Invoice', attributes: [{ name: 'amount', type: 'decimal', required: true }] })

    // Deliberately invalid table: no primary key.
    const table = await request(app)
      .post(`${db(project.id)}/tables`)
      .set(auth(token))
      .send({
        name: 'invoice_lines',
        columns: [
          { name: 'line_total', type: 'decimal', nullable: true },
          { name: 'line_total', type: 'decimal', nullable: true },
        ],
      })
    expect(table.status).toBe(400) // duplicate columns rejected at the API boundary

    const invalidTable = await request(app)
      .post(`${db(project.id)}/tables`)
      .set(auth(token))
      .send({ name: 'invoice_lines', columns: [{ name: 'line_total', type: 'decimal', nullable: true }] })
      .expect(201)

    const analysis = await request(app)
      .get(`${db(project.id)}/analysis`)
      .set(auth(token))
      .expect(200)
    expect(analysis.body.data.validation.status).toBe('blocked')
    expect(
      analysis.body.data.validation.issues.some(
        (issue: { code: string }) => issue.code === 'missing_primary_key',
      ),
    ).toBe(true)

    const first = await request(app)
      .post(`${db(project.id)}/versions`)
      .set(auth(token))
      .send({ changeDescription: 'Initial draft' })
      .expect(201)
    expect(first.body.data.version).toBe(1)
    expect(first.body.data.status).toBe('draft')

    const blocked = await request(app)
      .post(`${db(project.id)}/versions/${first.body.data.id}/approve`)
      .set(auth(token))
    expect(blocked.status).toBe(422)
    expect(blocked.body.error.details.issues.length).toBeGreaterThan(0)

    // Fix the working model, then approve a new snapshot.
    await request(app)
      .patch(`${db(project.id)}/tables/${invalidTable.body.data.id}`)
      .set(auth(token))
      .send({
        columns: [
          { name: 'id', type: 'uuid', nullable: false, primaryKey: true },
          { name: 'line_total', type: 'decimal', nullable: false },
        ],
      })
      .expect(200)

    const second = await request(app)
      .post(`${db(project.id)}/versions`)
      .set(auth(token))
      .send({ changeDescription: 'Add primary key' })
      .expect(201)
    expect(second.body.data.version).toBe(2)

    const approved = await request(app)
      .post(`${db(project.id)}/versions/${second.body.data.id}/approve`)
      .set(auth(token))
      .expect(200)
    expect(approved.body.data.status).toBe('approved')
    expect(approved.body.data.approvedAt).toBeTruthy()

    const again = await request(app)
      .post(`${db(project.id)}/versions/${second.body.data.id}/approve`)
      .set(auth(token))
    expect(again.status).toBe(409)
  })

  it('compares versions, restores a snapshot and reports the SQL migration diff', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)
    await createEntity(token, project.id, {
      name: 'Customer',
      attributes: [{ name: 'id', type: 'uuid', required: true, primaryKey: true }],
    })
    await request(app).post(`${db(project.id)}/tables/generate`).set(auth(token)).expect(200)

    const v1 = await request(app)
      .post(`${db(project.id)}/versions`)
      .set(auth(token))
      .send({ changeDescription: 'Baseline' })
      .expect(201)

    await createEntity(token, project.id, { name: 'Refund', attributes: [{ name: 'id', type: 'uuid', required: true, primaryKey: true }] })
    await request(app).post(`${db(project.id)}/tables/generate`).set(auth(token)).expect(200)
    const v2 = await request(app)
      .post(`${db(project.id)}/versions`)
      .set(auth(token))
      .send({ changeDescription: 'Add refunds' })
      .expect(201)

    const diff = await request(app)
      .get(`${db(project.id)}/versions/compare?fromId=${v1.body.data.id}&toId=${v2.body.data.id}`)
      .set(auth(token))
      .expect(200)
    expect(diff.body.data.addedEntities).toContain('Refund')
    expect(diff.body.data.tables.addedTables).toContain('refunds')

    const migration = await request(app)
      .get(`${db(project.id)}/migration?fromVersion=1&toVersion=2`)
      .set(auth(token))
      .expect(200)
    expect(migration.body.data.sql).toContain('CREATE TABLE IF NOT EXISTS "refunds"')
    expect(migration.body.data.sql).toContain('never executed')

    const restored = await request(app)
      .post(`${db(project.id)}/versions/${v1.body.data.id}/restore`)
      .set(auth(token))
      .expect(201)
    expect(restored.body.data.version).toBe(3)

    const tablesAfter = await request(app)
      .get(`${db(project.id)}/tables`)
      .set(auth(token))
      .expect(200)
    expect(tablesAfter.body.data.map((t: { name: string }) => t.name)).not.toContain('refunds')
    expect(tablesAfter.body.data.map((t: { name: string }) => t.name)).toContain('customers')
  })

  it('emits dependency-ordered PostgreSQL DDL with keys, FKs and indexes', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)
    const customer = (await createEntity(token, project.id, {
      name: 'Customer',
      attributes: [
        { name: 'id', type: 'uuid', required: true, primaryKey: true },
        { name: 'status', type: 'enum', required: true, enumValues: ['active', 'blocked'] },
      ],
    })).body.data
    const order = (await createEntity(token, project.id, {
      name: 'Order',
      attributes: [{ name: 'id', type: 'uuid', required: true, primaryKey: true }],
    })).body.data
    await request(app)
      .post(`${db(project.id)}/relationships`)
      .set(auth(token))
      .send({
        sourceEntityId: customer.id,
        targetEntityId: order.id,
        name: 'Customer orders',
        cardinality: 'one-to-many',
        referentialBehavior: 'set_null',
      })
      .expect(201)
    await request(app).post(`${db(project.id)}/tables/generate`).set(auth(token)).expect(200)

    const sql = await request(app)
      .get(`${db(project.id)}/sql`)
      .set(auth(token))
      .expect(200)
    const ddl = sql.body.data.sql as string

    expect(ddl).toContain('CREATE TABLE IF NOT EXISTS "customers"')
    expect(ddl).toContain('PRIMARY KEY ("id")')
    expect(ddl).toContain('CREATE TYPE "customer_status_enum" AS ENUM')
    expect(ddl).toContain('FOREIGN KEY ("customer_id") REFERENCES "customers" ("id") ON DELETE SET NULL')
    expect(ddl).toContain('CREATE INDEX IF NOT EXISTS')
    // Parent table must be created before the child that references it.
    expect(ddl.indexOf('CREATE TABLE IF NOT EXISTS "customers"')).toBeLessThan(
      ddl.indexOf('CREATE TABLE IF NOT EXISTS "orders"'),
    )
    expect(ddl).toContain('BEGIN;')
    expect(ddl).toContain('COMMIT;')

    const docs = await request(app)
      .get(`${db(project.id)}/docs/markdown`)
      .set(auth(token))
      .expect(200)
    expect(docs.headers['content-type']).toContain('text/markdown')
    expect(docs.text).toContain('## Table definitions')
    expect(docs.text).toContain('## Normalization analysis')
    expect(docs.text).toContain('## Assumptions and limitations')
  })

  it('analyses normalization and reports 1NF/2NF/3NF findings without changing the model', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)
    await createEntity(token, project.id, {
      name: 'Customer',
      attributes: [{ name: 'id', type: 'uuid', required: true, primaryKey: true }],
    })
    await createEntity(token, project.id, {
      name: 'Profile',
      attributes: [
        { name: 'id', type: 'uuid', required: true, primaryKey: true },
        {
          name: 'customer_id',
          type: 'uuid',
          required: true,
          foreignKey: true,
          references: { entity: 'Customer', attribute: 'id' },
        },
        { name: 'customer_name', type: 'string', required: false },
      ],
    })
    await request(app).post(`${db(project.id)}/tables/generate`).set(auth(token)).expect(200)
    await request(app)
      .post(`${db(project.id)}/tables`)
      .set(auth(token))
      .send({
        name: 'profile_preferences',
        columns: [
          { name: 'id', type: 'uuid', nullable: false, primaryKey: true },
          { name: 'settings', type: 'json', nullable: true },
        ],
      })
      .expect(201)

    const analysis = await request(app)
      .get(`${db(project.id)}/analysis`)
      .set(auth(token))
      .expect(200)

    const findings = analysis.body.data.normalization as {
      table: string
      level: string
      status: string
      suggestion?: string
    }[]
    expect(findings.some((f) => f.table === 'profile_preferences' && f.level === '1NF' && f.status === 'violation')).toBe(true)
    expect(findings.some((f) => f.table === 'profiles' && f.level === '3NF' && f.status === 'violation')).toBe(true)
    const transitive = findings.find((f) => f.table === 'profiles' && f.level === '3NF')!
    expect(transitive.suggestion).toContain('foreign key')

    // Reviewing a recommendation records the decision but never rewrites the table.
    const review = await request(app)
      .post(`${db(project.id)}/normalization/review`)
      .set(auth(token))
      .send({ table: 'profile_preferences', level: '1NF', accepted: false })
      .expect(200)
    expect(review.body.data.accepted).toBe(false)

    const tables = await request(app).get(`${db(project.id)}/tables`).set(auth(token)).expect(200)
    const prefs = tables.body.data.find((t: { name: string }) => t.name === 'profile_preferences')
    expect(prefs.columns.some((c: { name: string }) => c.name === 'settings')).toBe(true)
  })

  it('persists ER diagram positions and returns saved nodes and edges', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)
    const a = (await createEntity(token, project.id, {
      name: 'Alpha',
      attributes: [{ name: 'label', type: 'string', required: true }],
    })).body.data
    const b = (await createEntity(token, project.id, { name: 'Beta' })).body.data
    await request(app)
      .post(`${db(project.id)}/relationships`)
      .set(auth(token))
      .send({ sourceEntityId: a.id, targetEntityId: b.id, name: 'Alpha has Beta', cardinality: 'one-to-many' })
      .expect(201)

    await request(app)
      .post(`${db(project.id)}/diagram/positions`)
      .set(auth(token))
      .send({ positions: [{ entityId: a.id, x: 420, y: 180 }, { entityId: b.id, x: 90, y: 40 }] })
      .expect(200)

    const logical = await request(app)
      .get(`${db(project.id)}/diagram?level=logical`)
      .set(auth(token))
      .expect(200)
    const nodeA = logical.body.data.nodes.find((n: { name: string }) => n.name === 'Alpha')
    expect(nodeA.x).toBe(420)
    expect(nodeA.y).toBe(180)
    expect(logical.body.data.edges[0].label).toBe('1 — N')

    const conceptual = await request(app)
      .get(`${db(project.id)}/diagram?level=conceptual`)
      .set(auth(token))
      .expect(200)
    expect(conceptual.body.data.level).toBe('conceptual')
    expect(conceptual.body.data.nodes[0].attributes[0].detail).toBe('')
  })

  it('keeps AI design suggestions proposed until a human accepts them', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)
    await createEntity(token, project.id, {
      name: 'Customer',
      attributes: [{ name: 'email', type: 'string', required: true, sensitivity: 'pii' }],
    })

    const generated = await request(app)
      .post(`${db(project.id)}/suggestions/run`)
      .set(auth(token))
      .expect(201)
    const suggestions = generated.body.data as { id: string; kind: string; status: string; title: string }[]
    expect(suggestions.length).toBeGreaterThan(0)
    expect(suggestions.every((s) => s.status === 'proposed')).toBe(true)
    expect(suggestions.some((s) => s.kind === 'constraint' || s.kind === 'question')).toBe(true)

    // Nothing was auto-applied: the entity is still draft and no table exists.
    expect(await prisma.domainEntity.count({ where: { projectId: project.id, status: 'approved' } })).toBe(0)
    expect(await prisma.dbTable.count({ where: { projectId: project.id } })).toBe(0)

    const accepted = await request(app)
      .post(`${db(project.id)}/suggestions/${suggestions[0].id}/accept`)
      .set(auth(token))
      .expect(200)
    expect(accepted.body.data.suggestion.status).toBe('accepted')

    const rejected = await request(app)
      .post(`${db(project.id)}/suggestions/${suggestions[1].id}/dismiss`)
      .set(auth(token))
      .expect(200)
    expect(rejected.body.data.status).toBe('dismissed')
  })

  it('rejects invalid designs and enforces project ownership', async () => {
    const owner = await registerUser()
    const stranger = await registerUser()
    const project = await createProject(owner.token)
    await createEntity(owner.token, project.id, { name: 'Customer' })

    for (const path of ['overview', 'import', 'entities', 'relationships', 'tables', 'analysis', 'sql', 'versions', 'diagram', 'docs']) {
      const response = await request(app)
        .get(`${db(project.id)}/${path}`)
        .set(auth(stranger.token))
      expect(response.status, path).toBe(403)
    }

    const invalidFk = await request(app)
      .post(`${db(project.id)}/tables`)
      .set(auth(owner.token))
      .send({
        name: 'broken',
        columns: [
          { name: 'id', type: 'uuid', nullable: false, primaryKey: true },
          { name: 'ghost_id', type: 'uuid', nullable: true, references: { table: 'nowhere', column: 'id' } },
        ],
      })
      .expect(201)
    expect(invalidFk.body.data.name).toBe('broken')

    const analysis = await request(app)
      .get(`${db(project.id)}/analysis`)
      .set(auth(owner.token))
      .expect(200)
    expect(
      analysis.body.data.validation.issues.some(
        (issue: { code: string }) => issue.code === 'invalid_fk_reference',
      ),
    ).toBe(true)
  })

  it('reports requirement conflicts and keeps normalization decisions durable', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    await request(app)
      .post(`/api/projects/${project.id}/requirements/functional`)
      .set(auth(token))
      .send({ title: 'Place an order', module: 'Security', status: 'confirmed' })
      .expect(201)
    await request(app)
      .post(`/api/projects/${project.id}/requirements/functional`)
      .set(auth(token))
      .send({ title: 'Place an order', module: 'Security', status: 'confirmed' })
      .expect(201)
    await request(app)
      .post(`/api/projects/${project.id}/requirements/nonfunctional`)
      .set(auth(token))
      .send({ title: 'Place an order', category: 'security', status: 'confirmed' })
      .expect(201)

    const imported = await request(app).get(`${db(project.id)}/import`).set(auth(token)).expect(200)
    expect(imported.body.data.conflictingRequirements.some((c: string) => c.includes('share the same title'))).toBe(true)
    expect(imported.body.data.conflictingRequirements.some((c: string) => c.includes('across FR/NFR'))).toBe(true)

    // Normalization decision is durable (project-level) even with no draft version.
    await createEntity(token, project.id, {
      name: 'Profile',
      attributes: [
        { name: 'id', type: 'uuid', required: true, primaryKey: true },
        { name: 'settings', type: 'json', required: false },
      ],
    })
    await request(app).post(`${db(project.id)}/tables/generate`).set(auth(token)).expect(200)

    const review = await request(app)
      .post(`${db(project.id)}/normalization/review`)
      .set(auth(token))
      .send({ table: 'profiles', level: '1NF', accepted: true })
      .expect(200)
    expect(review.body.data.durable).toBe(true)
    expect(review.body.data.persistedInDraft).toBe(false)
    expect(review.body.data.normalizationAcceptance['profiles:1NF']).toBe(true)

    const analysis = await request(app).get(`${db(project.id)}/analysis`).set(auth(token)).expect(200)
    expect(analysis.body.data.normalizationAcceptance['profiles:1NF']).toBe(true)
    const finding = (analysis.body.data.normalization as { table: string; level: string; accepted?: boolean }[]).find(
      (f) => f.table === 'profiles' && f.level === '1NF',
    )
    expect(finding?.accepted).toBe(true)
  })

  it('preserves manual columns across regeneration and documents validation', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)
    const entity = (await createEntity(token, project.id, {
      name: 'Customer',
      attributes: [
        { name: 'id', type: 'uuid', required: true, primaryKey: true },
        { name: 'email', type: 'string', required: true },
      ],
    })).body.data

    await request(app).post(`${db(project.id)}/tables/generate`).set(auth(token)).expect(200)
    const tables = await request(app).get(`${db(project.id)}/tables`).set(auth(token)).expect(200)
    const customer = tables.body.data.find((t: { name: string }) => t.name === 'customers')

    await request(app)
      .patch(`${db(project.id)}/tables/${customer.id}`)
      .set(auth(token))
      .send({
        columns: [
          ...customer.columns,
          { name: 'legacy_note', type: 'text', nullable: true },
        ],
      })
      .expect(200)

    await request(app).post(`${db(project.id)}/tables/generate`).set(auth(token)).expect(200)
    const after = await request(app).get(`${db(project.id)}/tables`).set(auth(token)).expect(200)
    const regenerated = after.body.data.find((t: { name: string }) => t.name === 'customers')
    expect(regenerated.columns.some((c: { name: string }) => c.name === 'legacy_note')).toBe(true)

    // Documentation includes a validation report section.
    await request(app)
      .post(`${db(project.id)}/tables`)
      .set(auth(token))
      .send({ name: 'broken_doc', columns: [{ name: 'note', type: 'text', nullable: true }] })
      .expect(201)
    const docs = await request(app).get(`${db(project.id)}/docs/markdown`).set(auth(token)).expect(200)
    expect(docs.text).toContain('## Validation report')
    expect(docs.text).toContain('missing_primary_key')

    // Silence unused-entity guard (entity exists so generation is meaningful).
    expect(entity.name).toBe('Customer')
  })
})
