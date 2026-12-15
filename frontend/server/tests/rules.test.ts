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

const rules = (projectId: string) => `/api/projects/${projectId}/rules`

describe('business rules', () => {
  beforeAll(resetDatabase)
  afterAll(async () => {
    await resetDatabase()
    await prisma.$disconnect()
  })

  it('creates rules with sequential codes and lists them in order', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    const first = await request(app)
      .post(rules(project.id))
      .set(auth(token))
      .send({
        title: 'Email must be unique',
        description: 'Registration rejects an email that already exists.',
        category: 'validation',
        enforcement: 'Enforced at registration.',
      })
      .expect(201)
    expect(first.body.data.code).toBe('BR-001')
    expect(first.body.data.category).toBe('validation')
    expect(first.body.data.priority).toBe('medium')
    expect(first.body.data.status).toBe('draft')

    const second = await request(app)
      .post(rules(project.id))
      .set(auth(token))
      .send({ title: 'Only admins delete projects', category: 'authorization' })
      .expect(201)
    expect(second.body.data.code).toBe('BR-002')

    const list = await request(app).get(rules(project.id)).set(auth(token)).expect(200)
    expect(list.body.data).toHaveLength(2)
    expect(list.body.data.map((rule: { code: string }) => rule.code)).toEqual([
      'BR-001',
      'BR-002',
    ])
    expect(list.body.data[0].createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)

    const auditCount = await prisma.auditLog.count({
      where: { projectId: project.id, action: 'rule.created' },
    })
    expect(auditCount).toBe(2)
  })

  it('rejects invalid rule input with field details', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    const shortTitle = await request(app)
      .post(rules(project.id))
      .set(auth(token))
      .send({ title: 'ab' })
    expect(shortTitle.status).toBe(400)
    expect(shortTitle.body.error.code).toBe('bad_request')
    expect(shortTitle.body.error.details[0].path).toBe('title')

    const badCategory = await request(app)
      .post(rules(project.id))
      .set(auth(token))
      .send({ title: 'A valid title', category: 'nonsense' })
    expect(badCategory.status).toBe(400)
    expect(badCategory.body.error.details[0].path).toBe('category')
  })

  it('requires authentication and project ownership', async () => {
    const owner = await registerUser()
    const stranger = await registerUser()
    const project = await createProject(owner.token)

    const anon = await request(app).get(rules(project.id))
    expect(anon.status).toBe(401)

    const foreignGet = await request(app).get(rules(project.id)).set(auth(stranger.token))
    expect(foreignGet.status).toBe(403)

    const foreignPost = await request(app)
      .post(rules(project.id))
      .set(auth(stranger.token))
      .send({ title: 'Intruder rule' })
    expect(foreignPost.status).toBe(403)
  })
})
