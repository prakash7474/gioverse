import type { Prisma, Project } from '@prisma/client'
import { prisma } from '../../db.js'
import { notFound } from '../../http/errors.js'
import { audit } from '../../services/audit.js'
import { getOwnedProject } from '../../services/projectAccess.js'
import type { z } from 'zod'
import type { createProjectSchema, listProjectsQuery, updateProjectSchema } from './projects.schemas.js'

type CreateInput = z.infer<typeof createProjectSchema>
type UpdateInput = z.infer<typeof updateProjectSchema>
type ListQuery = z.infer<typeof listProjectsQuery>

type ProjectWithCounts = Project & {
  _count: {
    roles: number
    functionalRequirements: number
    nonFunctionalRequirements: number
    entities: number
    businessRules: number
    risks: number
    documents: number
    sessions: number
  }
}

export function calculateProgress(project: ProjectWithCounts, confirmedRequirements: number): number {
  const wizardComplete = [
    project.description,
    project.problemStatement,
    project.targetAudience,
    project.objectives,
  ].every((value) => value.trim().length > 0)

  let score = wizardComplete ? 15 : 5
  if (project._count.sessions > 0) score += 10
  if (project._count.roles > 0) score += 10
  if (project._count.functionalRequirements > 0) {
    score += 12
    if (confirmedRequirements > 0) {
      score += Math.round(
        (confirmedRequirements / project._count.functionalRequirements) * 8,
      )
    }
  }
  if (project._count.nonFunctionalRequirements > 0) score += 10
  if (project._count.entities > 0) score += 10
  if (project._count.businessRules > 0) score += 5
  if (project._count.risks > 0) score += 5
  if (project.status === 'approved') score += 5

  return Math.min(100, Math.max(0, score))
}

const countSelect = {
  roles: true,
  functionalRequirements: true,
  nonFunctionalRequirements: true,
  entities: true,
  businessRules: true,
  risks: true,
  documents: true,
  sessions: true,
} as const

async function serializeMany(projects: ProjectWithCounts[]) {
  const confirmed = await prisma.functionalRequirement.groupBy({
    by: ['projectId'],
    where: {
      projectId: { in: projects.map((project) => project.id) },
      status: { in: ['confirmed', 'approved'] },
    },
    _count: { _all: true },
  })
  const confirmedByProject = new Map(
    confirmed.map((row) => [row.projectId, row._count._all]),
  )

  const latestQuestions = await prisma.discoveryQuestion.groupBy({
    by: ['projectId'],
    where: {
      projectId: { in: projects.map((project) => project.id) },
      status: 'open',
    },
    _count: { _all: true },
  })
  const openQuestions = new Map(
    latestQuestions.map((row) => [row.projectId, row._count._all]),
  )

  return projects.map((project) => ({
    ...project,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
    archivedAt: project.archivedAt?.toISOString() ?? null,
    counts: {
      ...project._count,
      confirmedRequirements: confirmedByProject.get(project.id) ?? 0,
      openQuestions: openQuestions.get(project.id) ?? 0,
    },
    progress: calculateProgress(project, confirmedByProject.get(project.id) ?? 0),
  }))
}

export async function listProjects(userId: string, query: ListQuery) {
  const where: Prisma.ProjectWhereInput = { ownerId: userId }
  if (query.status) where.status = query.status
  else if (!query.includeArchived) where.status = { not: 'archived' }
  if (query.search) {
    where.OR = [
      { name: { contains: query.search } },
      { description: { contains: query.search } },
      { problemStatement: { contains: query.search } },
    ]
  }

  const projects = await prisma.project.findMany({
    where,
    include: { _count: { select: countSelect } },
    orderBy: { updatedAt: 'desc' },
  })
  return serializeMany(projects)
}

export async function getProject(userId: string, projectId: string) {
  await getOwnedProject(userId, projectId)
  const project = await prisma.project.findFirst({
    where: { id: projectId },
    include: { _count: { select: countSelect } },
  })
  if (!project) throw notFound('Project not found')

  const [serialized] = await serializeMany([project])
  return serialized
}

export async function createProject(userId: string, input: CreateInput) {
  const project = await prisma.project.create({
    data: { ...input, ownerId: userId, status: 'draft' },
    include: { _count: { select: countSelect } },
  })
  await audit({
    userId,
    projectId: project.id,
    action: 'project.created',
    entityType: 'project',
    entityId: project.id,
    summary: `Created project ${project.name}`,
  })
  const [serialized] = await serializeMany([project])
  return serialized
}

export async function updateProject(
  userId: string,
  projectId: string,
  input: UpdateInput,
) {
  const existing = await prisma.project.findFirst({
    where: { id: projectId, ownerId: userId },
  })
  if (!existing) throw notFound('Project not found')

  const project = await prisma.project.update({
    where: { id: projectId },
    data: {
      ...input,
      status: input.status === 'archived' ? existing.status : input.status,
      archivedAt: input.status === 'active' ? null : undefined,
    },
    include: { _count: { select: countSelect } },
  })

  await audit({
    userId,
    projectId,
    action: 'project.updated',
    entityType: 'project',
    entityId: projectId,
    summary: `Updated project ${project.name}`,
    metadata: { status: project.status },
  })
  const [serialized] = await serializeMany([project])
  return serialized
}

export async function archiveProject(userId: string, projectId: string, archived: boolean) {
  const existing = await prisma.project.findFirst({
    where: { id: projectId, ownerId: userId },
  })
  if (!existing) throw notFound('Project not found')

  const project = await prisma.project.update({
    where: { id: projectId },
    data: archived
      ? { status: 'archived', archivedAt: new Date() }
      : { status: 'active', archivedAt: null },
    include: { _count: { select: countSelect } },
  })

  await audit({
    userId,
    projectId,
    action: archived ? 'project.archived' : 'project.restored',
    entityType: 'project',
    entityId: projectId,
    summary: `${archived ? 'Archived' : 'Restored'} project ${project.name}`,
  })
  const [serialized] = await serializeMany([project])
  return serialized
}

export async function listAuditLog(userId: string, projectId: string) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, ownerId: userId },
  })
  if (!project) throw notFound('Project not found')

  const logs = await prisma.auditLog.findMany({
    where: { projectId },
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: { user: { select: { name: true } } },
  })
  return logs.map((log) => ({
    ...log,
    userName: log.user.name,
    createdAt: log.createdAt.toISOString(),
  }))
}
