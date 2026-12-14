import { prisma } from '../db.js'

interface AuditInput {
  projectId?: string | null
  userId: string
  action: string
  entityType: string
  entityId?: string
  summary?: string
  metadata?: Record<string, unknown>
}

/**
 * Appendix-level audit trail for requirement changes, approvals and other
 * important project events. Failures never break the request they describe.
 */
export async function audit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        projectId: input.projectId ?? null,
        userId: input.userId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? '',
        summary: input.summary ?? '',
        metadata: JSON.stringify(input.metadata ?? {}),
      },
    })
  } catch (error) {
    console.error('[audit] failed to write entry', error)
  }
}
