import type { Express } from 'express'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/db.js'

export const app: Express = createApp()

export async function resetDatabase() {
  await prisma.auditLog.deleteMany()
  await prisma.dbDesignVersion.deleteMany()
  await prisma.dbTable.deleteMany()
  await prisma.dbRelationship.deleteMany()
  await prisma.documentSection.deleteMany()
  await prisma.document.deleteMany()
  await prisma.suggestion.deleteMany()
  await prisma.discoveryQuestion.deleteMany()
  await prisma.discoverySession.deleteMany()
  await prisma.assumption.deleteMany()
  await prisma.risk.deleteMany()
  await prisma.businessRule.deleteMany()
  await prisma.domainEntity.deleteMany()
  await prisma.nonFunctionalRequirement.deleteMany()
  await prisma.functionalRequirement.deleteMany()
  await prisma.role.deleteMany()
  await prisma.project.deleteMany()
  await prisma.user.deleteMany()
}

let counter = 0

export async function registerUser(overrides: { name?: string; email?: string } = {}) {
  counter += 1
  const email = overrides.email ?? `user${counter}-${Date.now()}@test.dev`
  const response = await request(app)
    .post('/api/auth/register')
    .send({
      name: overrides.name ?? `Test User ${counter}`,
      email,
      password: 'Password123!',
    })
    .expect(201)
  return {
    token: response.body.data.token as string,
    user: response.body.data.user as { id: string; email: string; name: string },
    email,
  }
}

export async function createProject(token: string, overrides: Record<string, unknown> = {}) {
  const response = await request(app)
    .post('/api/projects')
    .set('Authorization', `Bearer ${token}`)
    .send({
      name: 'Test Project',
      description: 'A project used by automated tests.',
      problemStatement: 'Testing the requirement platform.',
      targetAudience: 'Engineering teams',
      objectives: 'Verify behaviour',
      expectedOutcomes: 'Reliable API',
      techPreferences: 'TypeScript',
      constraints: 'None',
      ...overrides,
    })
    .expect(201)
  return response.body.data as { id: string; name: string; status: string }
}

export function auth(token: string) {
  return { Authorization: `Bearer ${token}` }
}

export { request, prisma }
