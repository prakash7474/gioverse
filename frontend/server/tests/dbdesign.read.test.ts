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

describe('database design reads', () => {
  beforeAll(resetDatabase)
  afterAll(async () => {
    await resetDatabase()
    await prisma.$disconnect()
  })

  it('serves the static reference catalog', async () => {
    const { token } = await registerUser()

    const anon = await request(app).get('/api/projects/x/database/catalog')
    expect(anon.status).toBe(401)

    const project = await createProject(token)
    const catalog = await request(app)
      .get(`${db(project.id)}/catalog`)
      .set(auth(token))
      .expect(200)
    expect(catalog.body.data.dataTypes).toContain('uuid')
    expect(catalog.body.data.cardinalities).toContain('many-to-many')
    expect(catalog.body.data.referentialBehaviors).toContain('cascade')
    expect(catalog.body.data.entityTypes).toContain('core')
    expect(catalog.body.data.pgTypeMap.uuid).toBe('uuid')
  })

  it('reads overview, entities, versions, version detail, docs and suggestions', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    // Minimal Phase 2 model: one entity → generated tables → a saved version.
    const entity = await request(app)
      .post(`${db(project.id)}/entities`)
      .set(auth(token))
      .send({
        name: 'Customer',
        persistence: 'persisted',
        attributes: [{ name: 'id', type: 'uuid', required: true, primaryKey: true }],
      })
      .expect(201)
    await request(app).post(`${db(project.id)}/tables/generate`).set(auth(token)).expect(200)

    const version = await request(app)
      .post(`${db(project.id)}/versions`)
      .set(auth(token))
      .send({ title: 'Baseline', changeDescription: 'First snapshot' })
      .expect(201)
    const versionId = version.body.data.id as string
    expect(version.body.data.version).toBe(1)
    expect(version.body.data.status).toBe('draft')

    const overview = await request(app)
      .get(`${db(project.id)}/overview`)
      .set(auth(token))
      .expect(200)
    expect(overview.body.data.stats.entities).toBe(1)
    expect(overview.body.data.stats.tables).toBeGreaterThanOrEqual(1)
    expect(Array.isArray(overview.body.data.steps)).toBe(true)
    expect(overview.body.data.progress).toBeGreaterThanOrEqual(0)

    const entities = await request(app)
      .get(`${db(project.id)}/entities`)
      .set(auth(token))
      .expect(200)
    expect(entities.body.data).toHaveLength(1)
    expect(entities.body.data[0].id).toBe(entity.body.data.id)

    const versions = await request(app)
      .get(`${db(project.id)}/versions`)
      .set(auth(token))
      .expect(200)
    expect(versions.body.data).toHaveLength(1)
    expect(versions.body.data[0].id).toBe(versionId)

    const detail = await request(app)
      .get(`${db(project.id)}/versions/${versionId}`)
      .set(auth(token))
      .expect(200)
    expect(detail.body.data.id).toBe(versionId)
    expect(detail.body.data.snapshot).toBeTruthy()
    expect(detail.body.data.snapshot.entities).toHaveLength(1)

    const missingVersion = await request(app)
      .get(`${db(project.id)}/versions/00000000-0000-0000-0000-000000000000`)
      .set(auth(token))
    expect(missingVersion.status).toBe(404)
    expect(missingVersion.body.error.code).toBe('not_found')

    const docs = await request(app)
      .get(`${db(project.id)}/docs`)
      .set(auth(token))
      .expect(200)
    expect(docs.body.data.title).toContain(project.name)
    expect(typeof docs.body.data.markdown).toBe('string')
    expect(docs.body.data.markdown).toContain('# Database Architecture')
    expect(Array.isArray(docs.body.data.sections)).toBe(true)

    const emptySuggestions = await request(app)
      .get(`${db(project.id)}/suggestions`)
      .set(auth(token))
      .expect(200)
    expect(emptySuggestions.body.data).toEqual([])

    const ran = await request(app)
      .post(`${db(project.id)}/suggestions/run`)
      .set(auth(token))
      .expect(201)
    expect(Array.isArray(ran.body.data)).toBe(true)

    const suggestions = await request(app)
      .get(`${db(project.id)}/suggestions`)
      .set(auth(token))
      .expect(200)
    expect(suggestions.body.data).toHaveLength(ran.body.data.length)
    expect(suggestions.body.data[0].status).toBe('proposed')
  })

  it('submits a draft version for review', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    const version = await request(app)
      .post(`${db(project.id)}/versions`)
      .set(auth(token))
      .send({ changeDescription: 'Ready for review' })
      .expect(201)
    const versionId = version.body.data.id as string

    const submitted = await request(app)
      .post(`${db(project.id)}/versions/${versionId}/submit`)
      .set(auth(token))
      .expect(200)
    expect(submitted.body.data.status).toBe('in_review')

    const detail = await request(app)
      .get(`${db(project.id)}/versions/${versionId}`)
      .set(auth(token))
      .expect(200)
    expect(detail.body.data.status).toBe('in_review')

    const auditCount = await prisma.auditLog.count({
      where: { projectId: project.id, action: 'dbdesign.version_submitted' },
    })
    expect(auditCount).toBe(1)
  })

  it('streams the design documentation as a PDF', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    const pdf = await request(app)
      .get(`${db(project.id)}/docs/pdf`)
      .set(auth(token))
      .expect(200)
    expect(pdf.headers['content-type']).toBe('application/pdf')
    expect(pdf.headers['content-disposition']).toContain('database-design-')
    expect(pdf.body.subarray(0, 4).toString()).toBe('%PDF')
  })

  it('enforces ownership on the new read paths', async () => {
    const owner = await registerUser()
    const stranger = await registerUser()
    const project = await createProject(owner.token)

    // The static catalog only requires authentication, not ownership.
    const catalog = await request(app)
      .get(`${db(project.id)}/catalog`)
      .set(auth(stranger.token))
    expect(catalog.status).toBe(200)

    const foreignSuggestions = await request(app)
      .get(`${db(project.id)}/suggestions`)
      .set(auth(stranger.token))
    expect(foreignSuggestions.status).toBe(403)

    const foreignPdf = await request(app)
      .get(`${db(project.id)}/docs/pdf`)
      .set(auth(stranger.token))
    expect(foreignPdf.status).toBe(403)
  })
})
