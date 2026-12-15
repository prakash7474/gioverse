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

describe('project lifecycle and collection reads', () => {
  beforeAll(resetDatabase)
  afterAll(async () => {
    await resetDatabase()
    await prisma.$disconnect()
  })

  it('restores an archived project', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    const archived = await request(app)
      .post(`/api/projects/${project.id}/archive`)
      .set(auth(token))
      .expect(200)
    expect(archived.body.data.status).toBe('archived')
    expect(archived.body.data.archivedAt).toBeTruthy()

    const hidden = await request(app).get('/api/projects').set(auth(token)).expect(200)
    expect(hidden.body.data).toHaveLength(0)

    const restored = await request(app)
      .post(`/api/projects/${project.id}/restore`)
      .set(auth(token))
      .expect(200)
    expect(restored.body.data.status).toBe('active')
    expect(restored.body.data.archivedAt).toBeNull()

    const visible = await request(app).get('/api/projects').set(auth(token)).expect(200)
    expect(visible.body.data).toHaveLength(1)

    const auditCount = await prisma.auditLog.count({
      where: { projectId: project.id, action: 'project.restored' },
    })
    expect(auditCount).toBe(1)
  })

  it('reads the discovery session before and after a run, then dismisses a suggestion', async () => {
    const { token } = await registerUser()
    const project = await createProject(token, {
      description:
        'A clinic booking app with logins, email reminders, reporting and calendar integrations.',
    })

    const empty = await request(app)
      .get(`/api/projects/${project.id}/discovery`)
      .set(auth(token))
      .expect(200)
    expect(empty.body.data).toBeNull()

    const run = await request(app)
      .post(`/api/projects/${project.id}/discovery/run`)
      .set(auth(token))
      .expect(201)
    expect(run.body.data.questions.length).toBeGreaterThan(0)
    expect(run.body.data.suggestions.length).toBeGreaterThan(0)

    const session = await request(app)
      .get(`/api/projects/${project.id}/discovery`)
      .set(auth(token))
      .expect(200)
    expect(session.body.data.id).toBe(run.body.data.id)
    expect(
      session.body.data.questions.map((entry: { id: string }) => entry.id).sort(),
    ).toEqual(run.body.data.questions.map((entry: { id: string }) => entry.id).sort())
    expect(
      session.body.data.suggestions.map((entry: { id: string }) => entry.id).sort(),
    ).toEqual(run.body.data.suggestions.map((entry: { id: string }) => entry.id).sort())

    const suggestion = run.body.data.suggestions[0]
    const dismissed = await request(app)
      .post(`/api/projects/${project.id}/discovery/suggestions/${suggestion.id}/dismiss`)
      .set(auth(token))
      .expect(200)
    expect(dismissed.body.data.status).toBe('dismissed')

    // Dismissing never materialises a requirement.
    const requirementCount = await prisma.functionalRequirement.count({
      where: { projectId: project.id },
    })
    expect(requirementCount).toBe(0)

    const refreshed = await request(app)
      .get(`/api/projects/${project.id}/discovery`)
      .set(auth(token))
      .expect(200)
    const refreshedSuggestion = refreshed.body.data.suggestions.find(
      (entry: { id: string }) => entry.id === suggestion.id,
    )
    expect(refreshedSuggestion.status).toBe('dismissed')
  })

  it('lists functional and non-functional requirements', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    await request(app)
      .post(`/api/projects/${project.id}/requirements/functional`)
      .set(auth(token))
      .send({ title: 'User can reset a password', status: 'confirmed' })
      .expect(201)
    await request(app)
      .post(`/api/projects/${project.id}/requirements/nonfunctional`)
      .set(auth(token))
      .send({ category: 'performance', title: 'Search responds quickly', target: '< 300ms' })
      .expect(201)

    const functional = await request(app)
      .get(`/api/projects/${project.id}/requirements/functional`)
      .set(auth(token))
      .expect(200)
    expect(functional.body.data).toHaveLength(1)
    expect(functional.body.data[0].code).toBe('FR-001')
    expect(functional.body.data[0].title).toBe('User can reset a password')

    const nonfunctional = await request(app)
      .get(`/api/projects/${project.id}/requirements/nonfunctional`)
      .set(auth(token))
      .expect(200)
    expect(nonfunctional.body.data).toHaveLength(1)
    expect(nonfunctional.body.data[0].code).toBe('NFR-001')
    expect(nonfunctional.body.data[0].category).toBe('performance')
  })

  it('lists project roles', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    const empty = await request(app)
      .get(`/api/projects/${project.id}/roles`)
      .set(auth(token))
      .expect(200)
    expect(empty.body.data).toEqual([])

    await request(app)
      .post(`/api/projects/${project.id}/roles`)
      .set(auth(token))
      .send({
        name: 'Auditor',
        responsibilities: 'Reviews requirements.',
        permissions: ['project.view', 'audit.view'],
        modules: ['Dashboard'],
      })
      .expect(201)

    const roles = await request(app)
      .get(`/api/projects/${project.id}/roles`)
      .set(auth(token))
      .expect(200)
    expect(roles.body.data).toHaveLength(1)
    expect(roles.body.data[0].name).toBe('Auditor')
    expect(roles.body.data[0].permissions).toEqual(['project.view', 'audit.view'])
    expect(roles.body.data[0].modules).toEqual(['Dashboard'])
  })

  it('requires authentication for the collection reads', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    const paths = [
      `/api/projects/${project.id}/discovery`,
      `/api/projects/${project.id}/requirements/functional`,
      `/api/projects/${project.id}/requirements/nonfunctional`,
      `/api/projects/${project.id}/roles`,
    ]
    for (const path of paths) {
      const response = await request(app).get(path)
      expect(response.status, path).toBe(401)
    }

    const restore = await request(app).post(`/api/projects/${project.id}/restore`)
    expect(restore.status).toBe(401)
    expect(token).toBeTruthy()
  })
})
