import type { DomainEntity } from '@prisma/client'
import { parseRecords, prisma } from '../../db.js'
import { notFound } from '../../http/errors.js'
import { audit } from '../../services/audit.js'
import { getOwnedProject } from '../../services/projectAccess.js'

export interface EntityAttribute {
  name: string
  type: string
  required: boolean
}

export interface EntityRelationship {
  to: string
  type: string
  description: string
}

export interface DomainEntityInput {
  name: string
  description: string
  attributes: EntityAttribute[]
  relationships: EntityRelationship[]
  ownership: string
  lifecycle: string
  persistence: string
  status: string
}

export function serializeEntity(entity: DomainEntity) {
  return {
    ...entity,
    attributes: parseRecords<EntityAttribute>(entity.attributes),
    relationships: parseRecords<EntityRelationship>(entity.relationships),
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  }
}

export async function listEntities(userId: string, projectId: string) {
  await getOwnedProject(userId, projectId)
  const rows = await prisma.domainEntity.findMany({
    where: { projectId },
    orderBy: { name: 'asc' },
  })
  return rows.map(serializeEntity)
}

export async function createEntity(userId: string, projectId: string, input: DomainEntityInput) {
  await getOwnedProject(userId, projectId)
  const entity = await prisma.domainEntity.create({
    data: {
      projectId,
      name: input.name,
      description: input.description,
      attributes: JSON.stringify(input.attributes),
      relationships: JSON.stringify(input.relationships),
      ownership: input.ownership,
      lifecycle: input.lifecycle,
      persistence: input.persistence,
      status: input.status,
    },
  })
  await audit({
    userId,
    projectId,
    action: 'entity.created',
    entityType: 'domain_entity',
    entityId: entity.id,
    summary: `Added domain entity ${entity.name}`,
  })
  return serializeEntity(entity)
}

export async function updateEntity(
  userId: string,
  projectId: string,
  entityId: string,
  input: Partial<DomainEntityInput>,
) {
  await getOwnedProject(userId, projectId)
  const existing = await prisma.domainEntity.findFirst({ where: { id: entityId, projectId } })
  if (!existing) throw notFound('Entity not found')

  const entity = await prisma.domainEntity.update({
    where: { id: entityId },
    data: {
      name: input.name,
      description: input.description,
      ownership: input.ownership,
      lifecycle: input.lifecycle,
      persistence: input.persistence,
      status: input.status,
      attributes:
        input.attributes === undefined ? undefined : JSON.stringify(input.attributes),
      relationships:
        input.relationships === undefined ? undefined : JSON.stringify(input.relationships),
    },
  })
  await audit({
    userId,
    projectId,
    action: 'entity.updated',
    entityType: 'domain_entity',
    entityId: entity.id,
    summary: `Updated domain entity ${entity.name}`,
  })
  return serializeEntity(entity)
}

export async function deleteEntity(userId: string, projectId: string, entityId: string) {
  await getOwnedProject(userId, projectId)
  const existing = await prisma.domainEntity.findFirst({ where: { id: entityId, projectId } })
  if (!existing) throw notFound('Entity not found')
  await prisma.domainEntity.delete({ where: { id: entityId } })
  await audit({
    userId,
    projectId,
    action: 'entity.deleted',
    entityType: 'domain_entity',
    entityId,
    summary: `Removed domain entity ${existing.name}`,
  })
}
