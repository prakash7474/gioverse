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

const docs = (projectId: string) => `/api/projects/${projectId}/documents`

describe('document reads and submission', () => {
  beforeAll(resetDatabase)
  afterAll(async () => {
    await resetDatabase()
    await prisma.$disconnect()
  })

  it('returns null before generation, then the document, versions and detail', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    const empty = await request(app).get(docs(project.id)).set(auth(token)).expect(200)
    expect(empty.body.data).toBeNull()

    const emptyVersions = await request(app)
      .get(`${docs(project.id)}/versions`)
      .set(auth(token))
      .expect(200)
    expect(emptyVersions.body.data).toEqual([])

    const generated = await request(app)
      .post(`${docs(project.id)}/generate`)
      .set(auth(token))
      .expect(201)
    expect(generated.body.data.version).toBe(1)
    expect(generated.body.data.sections).toHaveLength(16)
    const documentId = generated.body.data.id as string

    const latest = await request(app).get(docs(project.id)).set(auth(token)).expect(200)
    expect(latest.body.data.id).toBe(documentId)
    expect(latest.body.data.status).toBe('draft')
    expect(latest.body.data.sections).toHaveLength(16)

    const versions = await request(app)
      .get(`${docs(project.id)}/versions`)
      .set(auth(token))
      .expect(200)
    expect(versions.body.data).toHaveLength(1)
    expect(versions.body.data[0]).toMatchObject({ id: documentId, version: 1, status: 'draft' })
    expect(versions.body.data[0].approvedAt).toBeNull()

    const detail = await request(app)
      .get(`${docs(project.id)}/${documentId}`)
      .set(auth(token))
      .expect(200)
    expect(detail.body.data.id).toBe(documentId)
    expect(detail.body.data.title).toContain(project.name)
    expect(detail.body.data.sections.map((section: { key: string }) => section.key)).toContain(
      'introduction',
    )

    const missing = await request(app)
      .get(`${docs(project.id)}/00000000-0000-0000-0000-000000000000`)
      .set(auth(token))
    expect(missing.status).toBe(404)
    expect(missing.body.error.code).toBe('not_found')
  })

  it('submits a generated document for review', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    const generated = await request(app)
      .post(`${docs(project.id)}/generate`)
      .set(auth(token))
      .expect(201)
    const documentId = generated.body.data.id as string

    const submitted = await request(app)
      .post(`${docs(project.id)}/${documentId}/submit`)
      .set(auth(token))
      .expect(200)
    expect(submitted.body.data.status).toBe('in_review')

    const projectAfter = await request(app)
      .get(`/api/projects/${project.id}`)
      .set(auth(token))
      .expect(200)
    expect(projectAfter.body.data.status).toBe('in_review')

    const auditCount = await prisma.auditLog.count({
      where: { projectId: project.id, action: 'srs.submitted' },
    })
    expect(auditCount).toBe(1)
  })

  it('requires authentication and project ownership', async () => {
    const owner = await registerUser()
    const stranger = await registerUser()
    const project = await createProject(owner.token)
    const generated = await request(app)
      .post(`${docs(project.id)}/generate`)
      .set(auth(owner.token))
      .expect(201)
    const documentId = generated.body.data.id as string

    const anon = await request(app).get(docs(project.id))
    expect(anon.status).toBe(401)

    const foreignGet = await request(app)
      .get(`${docs(project.id)}/${documentId}`)
      .set(auth(stranger.token))
    expect(foreignGet.status).toBe(403)

    const foreignSubmit = await request(app)
      .post(`${docs(project.id)}/${documentId}/submit`)
      .set(auth(stranger.token))
    expect(foreignSubmit.status).toBe(403)
  })
})
