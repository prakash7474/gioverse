import type { BusinessRule } from '@prisma/client'
import { createWithCodeRetry, prisma } from '../../db.js'
import { notFound } from '../../http/errors.js'
import { audit } from '../../services/audit.js'
import { getOwnedProject } from '../../services/projectAccess.js'

export interface BusinessRuleInput {
  category: string
  title: string
  description: string
  enforcement: string
  priority: string
  status: string
}

export function serializeRule(rule: BusinessRule) {
  return {
    ...rule,
    createdAt: rule.createdAt.toISOString(),
    updatedAt: rule.updatedAt.toISOString(),
  }
}

async function nextRuleCode(projectId: string): Promise<string> {
  const rows = await prisma.businessRule.findMany({ where: { projectId }, select: { code: true } })
  const highest = rows.reduce((max, row) => {
    const match = row.code.match(/(\d+)$/)
    return match ? Math.max(max, Number(match[1])) : max
  }, 0)
  return `BR-${String(highest + 1).padStart(3, '0')}`
}

export async function listRules(userId: string, projectId: string) {
  await getOwnedProject(userId, projectId)
  const rules = await prisma.businessRule.findMany({
    where: { projectId },
    orderBy: { code: 'asc' },
  })
  return rules.map(serializeRule)
}

export async function createRule(userId: string, projectId: string, input: BusinessRuleInput) {
  await getOwnedProject(userId, projectId)
  const rule = await createWithCodeRetry(() =>
    nextRuleCode(projectId).then((code) =>
      prisma.businessRule.create({ data: { projectId, code, ...input } }),
    ),
  )
  await audit({
    userId,
    projectId,
    action: 'rule.created',
    entityType: 'business_rule',
    entityId: rule.id,
    summary: `Created ${rule.code} — ${rule.title}`,
  })
  return serializeRule(rule)
}

export async function updateRule(
  userId: string,
  projectId: string,
  ruleId: string,
  input: Partial<BusinessRuleInput>,
) {
  await getOwnedProject(userId, projectId)
  const existing = await prisma.businessRule.findFirst({ where: { id: ruleId, projectId } })
  if (!existing) throw notFound('Business rule not found')
  const rule = await prisma.businessRule.update({ where: { id: ruleId }, data: input })
  await audit({
    userId,
    projectId,
    action: 'rule.updated',
    entityType: 'business_rule',
    entityId: rule.id,
    summary: `Updated ${rule.code} — ${rule.title}`,
  })
  return serializeRule(rule)
}

export async function deleteRule(userId: string, projectId: string, ruleId: string) {
  await getOwnedProject(userId, projectId)
  const existing = await prisma.businessRule.findFirst({ where: { id: ruleId, projectId } })
  if (!existing) throw notFound('Business rule not found')
  await prisma.businessRule.delete({ where: { id: ruleId } })
  await audit({
    userId,
    projectId,
    action: 'rule.deleted',
    entityType: 'business_rule',
    entityId: ruleId,
    summary: `Deleted ${existing.code}`,
  })
}
