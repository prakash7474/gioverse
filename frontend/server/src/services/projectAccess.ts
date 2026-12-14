import type { Project } from '@prisma/client'
import { prisma } from '../db.js'
import { forbidden, notFound } from '../http/errors.js'

/**
 * All project data is scoped to its owner. Every project-bound query goes
 * through this helper so authorization checks cannot be forgotten.
 */
export async function getOwnedProject(userId: string, projectId: string): Promise<Project> {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) throw notFound('Project not found')
  if (project.ownerId !== userId) throw forbidden()
  return project
}
