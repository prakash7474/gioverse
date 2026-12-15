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

const domain = (projectId: string) => `/api/projects/${projectId}/domain`

describe('domain model', () => {
  beforeAll(resetDatabase)
  afterAll(async () => {
    await resetDatabase()
    await prisma.$disconnect()
  })

  it('creates a domain entity with defaults and lists it', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    const created = await request(app)
      .post(domain(project.id))
      .set(auth(token))
      .send({
        name: 'Customer',
        description: 'A person who buys things.',
        attributes: [
          { name: 'email', type: 'string', required: true },
          { name: 'tier', type: 'string', required: false },
        ],
        relationships: [{ to: 'Order', type: 'one-to-many', description: 'places' }],
      })
      .expect(201)
    expect(created.body.data.name).toBe('Customer')
    expect(created.body.data.persistence).toBe('logical')
    expect(created.body.data.status).toBe('draft')
    expect(created.body.data.attributes).toHaveLength(2)
    expect(created.body.data.attributes[0]).toMatchObject({ name: 'email', required: true })
    expect(created.body.data.relationships[0]).toMatchObject({ to: 'Order', type: 'one-to-many' })

    const list = await request(app).get(domain(project.id)).set(auth(token)).expect(200)
    expect(list.body.data).toHaveLength(1)
    expect(list.body.data[0].id).toBe(created.body.data.id)
    expect(list.body.data[0].attributes).toHaveLength(2)

    const auditCount = await prisma.auditLog.count({
      where: { projectId: project.id, action: 'entity.created' },
    })
    expect(auditCount).toBe(1)
  })

  it('rejects invalid entity input with field details', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    const response = await request(app)
      .post(domain(project.id))
      .set(auth(token))
      .send({ name: 'x' })
    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('bad_request')
    expect(response.body.error.details.length).toBeGreaterThan(0)
    expect(response.body.error.details[0].path).toBe('name')
  })

  it('requires authentication and project ownership', async () => {
    const owner = await registerUser()
    const stranger = await registerUser()
    const project = await createProject(owner.token)

    const anon = await request(app).get(domain(project.id))
    expect(anon.status).toBe(401)

    const foreignGet = await request(app)
      .get(domain(project.id))
      .set(auth(stranger.token))
    expect(foreignGet.status).toBe(403)

    const foreignPost = await request(app)
      .post(domain(project.id))
      .set(auth(stranger.token))
      .send({ name: 'Intruder' })
    expect(foreignPost.status).toBe(403)
  })
})
