import type { Role } from '@prisma/client'
import { parseList, prisma } from '../../db.js'
import { notFound } from '../../http/errors.js'
import { audit } from '../../services/audit.js'
import { getOwnedProject } from '../../services/projectAccess.js'

export interface RoleInput {
  name: string
  responsibilities: string
  permissions: string[]
  modules: string[]
  restrictions: string
}

export function serializeRole(role: Role) {
  return {
    ...role,
    permissions: parseList(role.permissions),
    modules: parseList(role.modules),
    createdAt: role.createdAt.toISOString(),
    updatedAt: role.updatedAt.toISOString(),
  }
}

export async function listRoles(userId: string, projectId: string) {
  await getOwnedProject(userId, projectId)
  const roles = await prisma.role.findMany({
    where: { projectId },
    orderBy: { createdAt: 'asc' },
  })
  return roles.map(serializeRole)
}

export async function createRole(userId: string, projectId: string, input: RoleInput) {
  await getOwnedProject(userId, projectId)
  const role = await prisma.role.create({
    data: {
      projectId,
      name: input.name,
      responsibilities: input.responsibilities,
      permissions: JSON.stringify(input.permissions),
      modules: JSON.stringify(input.modules),
      restrictions: input.restrictions,
    },
  })
  await audit({
    userId,
    projectId,
    action: 'role.created',
    entityType: 'role',
    entityId: role.id,
    summary: `Created role ${role.name}`,
  })
  return serializeRole(role)
}

export async function updateRole(
  userId: string,
  projectId: string,
  roleId: string,
  input: Partial<RoleInput>,
) {
  await getOwnedProject(userId, projectId)
  const existing = await prisma.role.findFirst({ where: { id: roleId, projectId } })
  if (!existing) throw notFound('Role not found')

  const role = await prisma.role.update({
    where: { id: roleId },
    data: {
      name: input.name,
      responsibilities: input.responsibilities,
      restrictions: input.restrictions,
      permissions:
        input.permissions === undefined ? undefined : JSON.stringify(input.permissions),
      modules: input.modules === undefined ? undefined : JSON.stringify(input.modules),
    },
  })
  await audit({
    userId,
    projectId,
    action: 'role.updated',
    entityType: 'role',
    entityId: role.id,
    summary: `Updated role ${role.name}`,
  })
  return serializeRole(role)
}

export async function deleteRole(userId: string, projectId: string, roleId: string) {
  await getOwnedProject(userId, projectId)
  const existing = await prisma.role.findFirst({ where: { id: roleId, projectId } })
  if (!existing) throw notFound('Role not found')
  await prisma.role.delete({ where: { id: roleId } })
  await audit({
    userId,
    projectId,
    action: 'role.deleted',
    entityType: 'role',
    entityId: roleId,
    summary: `Deleted role ${existing.name}`,
  })
}
