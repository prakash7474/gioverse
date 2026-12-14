import type { FunctionalRequirement, NonFunctionalRequirement } from '@prisma/client'
import { createWithCodeRetry, parseList, prisma } from '../../db.js'
import { notFound } from '../../http/errors.js'
import { getOwnedProject } from '../../services/projectAccess.js'
import { audit } from '../../services/audit.js'
import type {
  FunctionalRequirementInput,
  NonFunctionalRequirementInput,
} from './requirements.schemas.js'

export function serializeFunctionalRequirement(requirement: FunctionalRequirement) {
  return {
    ...requirement,
    acceptanceCriteria: parseList(requirement.acceptanceCriteria),
    createdAt: requirement.createdAt.toISOString(),
    updatedAt: requirement.updatedAt.toISOString(),
  }
}

export function serializeNonFunctionalRequirement(requirement: NonFunctionalRequirement) {
  return {
    ...requirement,
    createdAt: requirement.createdAt.toISOString(),
    updatedAt: requirement.updatedAt.toISOString(),
  }
}

function nextCode(prefix: string, existing: string[]): string {
  const highest = existing.reduce((max, code) => {
    const match = code.match(/(\d+)$/)
    return match ? Math.max(max, Number(match[1])) : max
  }, 0)
  return `${prefix}-${String(highest + 1).padStart(3, '0')}`
}

export async function listFunctionalRequirements(userId: string, projectId: string) {
  await getOwnedProject(userId, projectId)
  const rows = await prisma.functionalRequirement.findMany({
    where: { projectId },
    orderBy: { code: 'asc' },
  })
  return rows.map(serializeFunctionalRequirement)
}

export async function createFunctionalRequirement(
  userId: string,
  projectId: string,
  input: FunctionalRequirementInput,
) {
  await getOwnedProject(userId, projectId)
  const requirement = await createWithCodeRetry(async () => {
    const existing = await prisma.functionalRequirement.findMany({
      where: { projectId },
      select: { code: true },
    })
    return prisma.functionalRequirement.create({
      data: {
        projectId,
        code: nextCode('FR', existing.map((row) => row.code)),
        title: input.title,
        description: input.description,
        module: input.module,
        role: input.role,
        priority: input.priority,
        acceptanceCriteria: JSON.stringify(input.acceptanceCriteria),
        dependencies: input.dependencies,
        status: input.status,
        source: input.source ?? 'manual',
      },
    })
  })
  await audit({
    userId,
    projectId,
    action: 'requirement.created',
    entityType: 'functional_requirement',
    entityId: requirement.id,
    summary: `Created ${requirement.code} — ${requirement.title}`,
  })
  return serializeFunctionalRequirement(requirement)
}

export async function updateFunctionalRequirement(
  userId: string,
  projectId: string,
  requirementId: string,
  input: Partial<FunctionalRequirementInput>,
) {
  await getOwnedProject(userId, projectId)
  const before = await prisma.functionalRequirement.findFirst({
    where: { id: requirementId, projectId },
  })
  if (!before) throw notFound('Requirement not found')

  const requirement = await prisma.functionalRequirement.update({
    where: { id: requirementId },
    data: {
      ...input,
      acceptanceCriteria:
        input.acceptanceCriteria === undefined
          ? undefined
          : JSON.stringify(input.acceptanceCriteria),
      source: input.source,
    },
  })

  await audit({
    userId,
    projectId,
    action: before.status !== requirement.status ? 'requirement.status_changed' : 'requirement.updated',
    entityType: 'functional_requirement',
    entityId: requirement.id,
    summary: `Updated ${requirement.code} — ${requirement.title}`,
    metadata: { from: before.status, to: requirement.status },
  })
  return serializeFunctionalRequirement(requirement)
}

export async function deleteFunctionalRequirement(
  userId: string,
  projectId: string,
  requirementId: string,
) {
  await getOwnedProject(userId, projectId)
  const requirement = await prisma.functionalRequirement.findFirst({
    where: { id: requirementId, projectId },
  })
  if (!requirement) throw notFound('Requirement not found')
  await prisma.functionalRequirement.delete({ where: { id: requirementId } })
  await audit({
    userId,
    projectId,
    action: 'requirement.deleted',
    entityType: 'functional_requirement',
    entityId: requirementId,
    summary: `Deleted ${requirement.code} — ${requirement.title}`,
  })
}

export async function listNonFunctionalRequirements(userId: string, projectId: string) {
  await getOwnedProject(userId, projectId)
  const rows = await prisma.nonFunctionalRequirement.findMany({
    where: { projectId },
    orderBy: [{ category: 'asc' }, { code: 'asc' }],
  })
  return rows.map(serializeNonFunctionalRequirement)
}

export async function createNonFunctionalRequirement(
  userId: string,
  projectId: string,
  input: NonFunctionalRequirementInput,
) {
  await getOwnedProject(userId, projectId)
  const requirement = await createWithCodeRetry(async () => {
    const existing = await prisma.nonFunctionalRequirement.findMany({
      where: { projectId },
      select: { code: true },
    })
    return prisma.nonFunctionalRequirement.create({
      data: {
        projectId,
        code: nextCode('NFR', existing.map((row) => row.code)),
        ...input,
      },
    })
  })
  await audit({
    userId,
    projectId,
    action: 'nfr.created',
    entityType: 'non_functional_requirement',
    entityId: requirement.id,
    summary: `Created ${requirement.code} — ${requirement.title}`,
  })
  return serializeNonFunctionalRequirement(requirement)
}

export async function updateNonFunctionalRequirement(
  userId: string,
  projectId: string,
  requirementId: string,
  input: Partial<NonFunctionalRequirementInput>,
) {
  await getOwnedProject(userId, projectId)
  const before = await prisma.nonFunctionalRequirement.findFirst({
    where: { id: requirementId, projectId },
  })
  if (!before) throw notFound('Requirement not found')
  const requirement = await prisma.nonFunctionalRequirement.update({
    where: { id: requirementId },
    data: input,
  })
  await audit({
    userId,
    projectId,
    action: 'nfr.updated',
    entityType: 'non_functional_requirement',
    entityId: requirement.id,
    summary: `Updated ${requirement.code} — ${requirement.title}`,
  })
  return serializeNonFunctionalRequirement(requirement)
}

export async function deleteNonFunctionalRequirement(
  userId: string,
  projectId: string,
  requirementId: string,
) {
  await getOwnedProject(userId, projectId)
  const requirement = await prisma.nonFunctionalRequirement.findFirst({
    where: { id: requirementId, projectId },
  })
  if (!requirement) throw notFound('Requirement not found')
  await prisma.nonFunctionalRequirement.delete({ where: { id: requirementId } })
  await audit({
    userId,
    projectId,
    action: 'nfr.deleted',
    entityType: 'non_functional_requirement',
    entityId: requirementId,
    summary: `Deleted ${requirement.code}`,
  })
}
