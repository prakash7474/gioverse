import { prisma } from '../../db.js'
import { listProjects } from '../projects/projects.service.js'

export async function getDashboard(userId: string) {
  const projects = await listProjects(userId, {
    includeArchived: false,
    search: undefined,
    status: undefined,
  })
  const projectIds = projects.map((project) => project.id)

  const [documentsInReview, openQuestions, recentAudit] = await Promise.all([
    prisma.document.count({
      where: { projectId: { in: projectIds }, status: 'in_review' },
    }),
    prisma.discoveryQuestion.count({
      where: { projectId: { in: projectIds }, status: 'open' },
    }),
    prisma.auditLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 8,
    }),
  ])

  const byStatus = projects.reduce<Record<string, number>>((acc, project) => {
    acc[project.status] = (acc[project.status] ?? 0) + 1
    return acc
  }, {})

  const requirementTotals = projects.reduce(
    (acc, project) => {
      acc.functional += project.counts.functionalRequirements
      acc.confirmed += project.counts.confirmedRequirements
      acc.nonFunctional += project.counts.nonFunctionalRequirements
      return acc
    },
    { functional: 0, confirmed: 0, nonFunctional: 0 },
  )

  return {
    stats: {
      totalProjects: projects.length,
      inProgress: byStatus.active ?? 0,
      completed: byStatus.approved ?? 0,
      pendingApprovals: documentsInReview,
      draftProjects: byStatus.draft ?? 0,
      inReview: byStatus.in_review ?? 0,
      openQuestions,
      functionalRequirements: requirementTotals.functional,
      confirmedRequirements: requirementTotals.confirmed,
      nonFunctionalRequirements: requirementTotals.nonFunctional,
    },
    recentProjects: projects.slice(0, 5),
    activity: recentAudit.map((entry) => ({
      id: entry.id,
      action: entry.action,
      summary: entry.summary,
      projectId: entry.projectId,
      createdAt: entry.createdAt.toISOString(),
    })),
  }
}
