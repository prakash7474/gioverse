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

const risks = (projectId: string) => `/api/projects/${projectId}/risks`

describe('risks and assumptions', () => {
  beforeAll(resetDatabase)
  afterAll(async () => {
    await resetDatabase()
    await prisma.$disconnect()
  })

  it('creates risks and assumptions and lists both collections', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    const risk = await request(app)
      .post(`${risks(project.id)}/risks`)
      .set(auth(token))
      .send({
        title: 'Payment gateway outage',
        description: 'Upstream provider may be unavailable at launch.',
        category: 'integration',
        severity: 'high',
        likelihood: 'medium',
        mitigation: 'Queue payments and retry with backoff.',
      })
      .expect(201)
    expect(risk.body.data.code).toBe('RISK-001')
    expect(risk.body.data.severity).toBe('high')
    expect(risk.body.data.status).toBe('open')

    const assumption = await request(app)
      .post(`${risks(project.id)}/assumptions`)
      .set(auth(token))
      .send({
        statement: 'Customers have exactly one active subscription.',
        rationale: 'Confirmed with the product owner.',
      })
      .expect(201)
    expect(assumption.body.data.status).toBe('unverified')

    const list = await request(app).get(risks(project.id)).set(auth(token)).expect(200)
    expect(list.body.data.risks).toHaveLength(1)
    expect(list.body.data.risks[0].code).toBe('RISK-001')
    expect(list.body.data.assumptions).toHaveLength(1)
    expect(list.body.data.assumptions[0].statement).toContain('one active subscription')

    const auditActions = await prisma.auditLog.findMany({
      where: { projectId: project.id },
      select: { action: true },
    })
    expect(auditActions.map((entry) => entry.action)).toEqual(
      expect.arrayContaining(['risk.created', 'assumption.created']),
    )
  })

  it('rejects invalid risk and assumption input with field details', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    const shortTitle = await request(app)
      .post(`${risks(project.id)}/risks`)
      .set(auth(token))
      .send({ title: 'ab' })
    expect(shortTitle.status).toBe(400)
    expect(shortTitle.body.error.code).toBe('bad_request')
    expect(shortTitle.body.error.details[0].path).toBe('title')

    const badSeverity = await request(app)
      .post(`${risks(project.id)}/risks`)
      .set(auth(token))
      .send({ title: 'A valid risk title', severity: 'apocalyptic' })
    expect(badSeverity.status).toBe(400)
    expect(badSeverity.body.error.details[0].path).toBe('severity')

    const shortStatement = await request(app)
      .post(`${risks(project.id)}/assumptions`)
      .set(auth(token))
      .send({ statement: 'ab' })
    expect(shortStatement.status).toBe(400)
    expect(shortStatement.body.error.details[0].path).toBe('statement')
  })

  it('requires authentication and project ownership', async () => {
    const owner = await registerUser()
    const stranger = await registerUser()
    const project = await createProject(owner.token)

    const anon = await request(app).get(risks(project.id))
    expect(anon.status).toBe(401)

    const foreignGet = await request(app).get(risks(project.id)).set(auth(stranger.token))
    expect(foreignGet.status).toBe(403)

    const foreignPost = await request(app)
      .post(`${risks(project.id)}/risks`)
      .set(auth(stranger.token))
      .send({ title: 'Intruder risk' })
    expect(foreignPost.status).toBe(403)
  })
})
