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

describe('project requirement workflow', () => {
  beforeAll(resetDatabase)
  afterAll(async () => {
    await resetDatabase()
    await prisma.$disconnect()
  })

  it('creates, lists and updates a project, including dashboard statistics', async () => {
    const { token } = await registerUser()
    const project = await createProject(token, { name: 'Atlas Portal' })

    const list = await request(app).get('/api/projects').set(auth(token)).expect(200)
    expect(list.body.data).toHaveLength(1)
    expect(list.body.data[0].progress).toBeGreaterThan(0)

    const updated = await request(app)
      .patch(`/api/projects/${project.id}`)
      .set(auth(token))
      .send({ status: 'active' })
      .expect(200)
    expect(updated.body.data.status).toBe('active')

    const dashboard = await request(app).get('/api/dashboard').set(auth(token)).expect(200)
    expect(dashboard.body.data.stats.totalProjects).toBe(1)
    expect(dashboard.body.data.stats.inProgress).toBe(1)

    const archived = await request(app)
      .post(`/api/projects/${project.id}/archive`)
      .set(auth(token))
      .expect(200)
    expect(archived.body.data.status).toBe('archived')

    const visible = await request(app).get('/api/projects').set(auth(token)).expect(200)
    expect(visible.body.data).toHaveLength(0)
  })

  it('blocks access to another user’s project', async () => {
    const owner = await registerUser()
    const stranger = await registerUser()
    const project = await createProject(owner.token)

    const response = await request(app)
      .get(`/api/projects/${project.id}`)
      .set(auth(stranger.token))
    expect(response.status).toBe(403)

    const requirement = await request(app)
      .get(`/api/projects/${project.id}/requirements/functional`)
      .set(auth(stranger.token))
    expect(requirement.status).toBe(403)
  })

  it('supports functional requirement CRUD with sequential codes, validation and audit entries', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    const first = await request(app)
      .post(`/api/projects/${project.id}/requirements/functional`)
      .set(auth(token))
      .send({
        title: 'User can sign in',
        description: 'Email and password authentication.',
        priority: 'high',
        acceptanceCriteria: ['Valid credentials produce a session'],
        status: 'confirmed',
      })
      .expect(201)
    expect(first.body.data.code).toBe('FR-001')
    expect(first.body.data.acceptanceCriteria).toHaveLength(1)

    const second = await request(app)
      .post(`/api/projects/${project.id}/requirements/functional`)
      .set(auth(token))
      .send({ title: 'User can sign out' })
      .expect(201)
    expect(second.body.data.code).toBe('FR-002')

    const invalid = await request(app)
      .post(`/api/projects/${project.id}/requirements/functional`)
      .set(auth(token))
      .send({ title: 'x' })
    expect(invalid.status).toBe(400)

    const blocked = await request(app)
      .post(`/api/projects/${project.id}/requirements/functional`)
      .set(auth(token))
      .send({ title: 'Blocked login attempts', status: 'approved' })
    expect(blocked.status).toBe(201)
    expect(blocked.body.data.status).toBe('approved')

    const updated = await request(app)
      .patch(`/api/projects/${project.id}/requirements/functional/${first.body.data.id}`)
      .set(auth(token))
      .send({ status: 'approved' })
      .expect(200)
    expect(updated.body.data.status).toBe('approved')

    const audit = await request(app)
      .get(`/api/projects/${project.id}/audit`)
      .set(auth(token))
      .expect(200)
    expect(
      audit.body.data.some((entry: { action: string }) => entry.action === 'requirement.status_changed'),
    ).toBe(true)

    await request(app)
      .delete(`/api/projects/${project.id}/requirements/functional/${second.body.data.id}`)
      .set(auth(token))
      .expect(204)
  })

  it('manages roles with the permission catalog', async () => {
    const { token } = await registerUser()
    const project = await createProject(token)

    const catalog = await request(app).get('/api/catalog').set(auth(token)).expect(200)
    expect(catalog.body.data.permissions).toContain('requirements.approve')

    const created = await request(app)
      .post(`/api/projects/${project.id}/roles`)
      .set(auth(token))
      .send({
        name: 'Administrator',
        permissions: ['project.view', 'srs.approve'],
        modules: ['Dashboard', 'SRS Documentation'],
      })
      .expect(201)
    expect(created.body.data.permissions).toEqual(['project.view', 'srs.approve'])

    const invalid = await request(app)
      .post(`/api/projects/${project.id}/roles`)
      .set(auth(token))
      .send({ name: 'Impostor', permissions: ['god.mode'] })
    expect(invalid.status).toBe(400)
  })

  it('runs AI discovery without inventing confirmed requirements', async () => {
    const { token } = await registerUser()
    const project = await createProject(token, {
      description:
        'A clinic booking app with logins, email reminders, reporting and calendar integrations.',
    })

    const session = await request(app)
      .post(`/api/projects/${project.id}/discovery/run`)
      .set(auth(token))
      .expect(201)
    expect(session.body.data.provider).toBe('heuristic')
    expect(session.body.data.questions.length).toBeGreaterThan(0)
    expect(session.body.data.suggestions.length).toBeGreaterThan(0)

    const question = session.body.data.questions[0]
    const answered = await request(app)
      .patch(`/api/projects/${project.id}/discovery/questions/${question.id}`)
      .set(auth(token))
      .send({ answer: 'Only scheduled appointments are in scope.' })
      .expect(200)
    expect(answered.body.data.status).toBe('answered')

    // Re-running discovery must not repeat the answered question.
    const rerun = await request(app)
      .post(`/api/projects/${project.id}/discovery/run`)
      .set(auth(token))
      .expect(201)
    expect(
      rerun.body.data.questions.some(
        (entry: { question: string }) => entry.question === question.question,
      ),
    ).toBe(false)

    const requirementCount = await prisma.functionalRequirement.count({
      where: { projectId: project.id },
    })
    expect(requirementCount).toBe(0)

    // Suggestions are not repeated across runs, so accept one from the first run.
    const feature = session.body.data.suggestions.find(
      (entry: { kind: string }) => entry.kind === 'feature',
    )
    expect(feature).toBeTruthy()
    expect(
      rerun.body.data.suggestions.some(
        (entry: { title: string }) => entry.title === feature.title,
      ),
    ).toBe(false)
    const accepted = await request(app)
      .post(`/api/projects/${project.id}/discovery/suggestions/${feature.id}/accept`)
      .set(auth(token))
      .expect(200)

    const created = await prisma.functionalRequirement.findUniqueOrThrow({
      where: { id: accepted.body.data.requirementId },
    })
    expect(created.status).toBe('proposed')
    expect(created.source).toBe('ai')
  })

  it('generates, edits, regenerates, approves and exports the SRS', async () => {
    const { token } = await registerUser()
    const project = await createProject(token, { name: 'Export Test Project' })

    await request(app)
      .post(`/api/projects/${project.id}/requirements/functional`)
      .set(auth(token))
      .send({
        title: 'Password reset',
        status: 'confirmed',
        acceptanceCriteria: ['Reset link expires after 30 minutes'],
      })
      .expect(201)

    const nonFunctional = await request(app)
      .post(`/api/projects/${project.id}/requirements/nonfunctional`)
      .set(auth(token))
      .send({
        category: 'security',
        title: 'Password hashing',
        metric: 'bcrypt cost',
        target: '>= 12',
        status: 'confirmed',
      })
      .expect(201)
    expect(nonFunctional.body.data.code).toBe('NFR-001')

    const document = await request(app)
      .post(`/api/projects/${project.id}/documents/generate`)
      .set(auth(token))
      .expect(201)

    expect(document.body.data.version).toBe(1)
    expect(document.body.data.sections).toHaveLength(16)
    const functionalSection = document.body.data.sections.find(
      (section: { key: string }) => section.key === 'functional',
    )
    expect(functionalSection.content).toContain('FR-001')
    expect(functionalSection.content).toContain('Reset link expires')

    const edited = await request(app)
      .patch(`/api/projects/${project.id}/documents/${document.body.data.id}/sections/scope`)
      .set(auth(token))
      .send({ content: 'MVP covers accounts and password reset only.' })
      .expect(200)
    const editedSection = edited.body.data.sections.find(
      (section: { key: string }) => section.key === 'scope',
    )
    expect(editedSection.content).toContain('MVP covers')
    expect(editedSection.edited).toBe(true)

    const regenerated = await request(app)
      .post(`/api/projects/${project.id}/documents/${document.body.data.id}/regenerate`)
      .set(auth(token))
      .send({ sections: ['scope'] })
      .expect(200)
    const rebuilt = regenerated.body.data.sections.find(
      (section: { key: string }) => section.key === 'scope',
    )
    expect(rebuilt.content).not.toContain('MVP covers')

    const markdown = await request(app)
      .get(
        `/api/projects/${project.id}/documents/${document.body.data.id}/export/markdown`,
      )
      .set(auth(token))
      .expect(200)
    expect(markdown.headers['content-type']).toContain('text/markdown')
    expect(markdown.text).toContain('# Software Requirements Specification')

    const pdf = await request(app)
      .get(`/api/projects/${project.id}/documents/${document.body.data.id}/export/pdf`)
      .set(auth(token))
      .expect(200)
    expect(pdf.headers['content-type']).toBe('application/pdf')
    expect(pdf.body.subarray(0, 4).toString()).toBe('%PDF')

    const approved = await request(app)
      .post(`/api/projects/${project.id}/documents/${document.body.data.id}/approve`)
      .set(auth(token))
      .expect(200)
    expect(approved.body.data.status).toBe('approved')

    const projectAfter = await request(app)
      .get(`/api/projects/${project.id}`)
      .set(auth(token))
      .expect(200)
    expect(projectAfter.body.data.status).toBe('approved')

    // Editing an approved document reopens it for review.
    const reopened = await request(app)
      .patch(`/api/projects/${project.id}/documents/${document.body.data.id}/sections/risks`)
      .set(auth(token))
      .send({ content: 'Amended risk narrative.' })
      .expect(200)
    expect(reopened.body.data.status).toBe('in_review')
  })
})
