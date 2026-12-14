import type { Assumption, Risk } from '@prisma/client'
import { createWithCodeRetry, prisma } from '../../db.js'
import { notFound } from '../../http/errors.js'
import { audit } from '../../services/audit.js'
import { getOwnedProject } from '../../services/projectAccess.js'

export interface RiskInput {
  category: string
  title: string
  description: string
  severity: string
  likelihood: string
  mitigation: string
  owner: string
  status: string
}

export interface AssumptionInput {
  statement: string
  rationale: string
  status: string
}

export function serializeRisk(risk: Risk) {
  return {
    ...risk,
    createdAt: risk.createdAt.toISOString(),
    updatedAt: risk.updatedAt.toISOString(),
  }
}

export function serializeAssumption(assumption: Assumption) {
  return {
    ...assumption,
    createdAt: assumption.createdAt.toISOString(),
    updatedAt: assumption.updatedAt.toISOString(),
  }
}

async function nextRiskCode(projectId: string): Promise<string> {
  const rows = await prisma.risk.findMany({ where: { projectId }, select: { code: true } })
  const highest = rows.reduce((max, row) => {
    const match = row.code.match(/(\d+)$/)
    return match ? Math.max(max, Number(match[1])) : max
  }, 0)
  return `RISK-${String(highest + 1).padStart(3, '0')}`
}

export async function listRisks(userId: string, projectId: string) {
  await getOwnedProject(userId, projectId)
  const [risks, assumptions] = await Promise.all([
    prisma.risk.findMany({ where: { projectId }, orderBy: { code: 'asc' } }),
    prisma.assumption.findMany({ where: { projectId }, orderBy: { createdAt: 'asc' } }),
  ])
  return {
    risks: risks.map(serializeRisk),
    assumptions: assumptions.map(serializeAssumption),
  }
}

export async function createRisk(userId: string, projectId: string, input: RiskInput) {
  await getOwnedProject(userId, projectId)
  const risk = await createWithCodeRetry(() =>
    nextRiskCode(projectId).then((code) =>
      prisma.risk.create({ data: { projectId, code, ...input } }),
    ),
  )
  await audit({
    userId,
    projectId,
    action: 'risk.created',
    entityType: 'risk',
    entityId: risk.id,
    summary: `Logged ${risk.code} — ${risk.title}`,
  })
  return serializeRisk(risk)
}

export async function updateRisk(
  userId: string,
  projectId: string,
  riskId: string,
  input: Partial<RiskInput>,
) {
  await getOwnedProject(userId, projectId)
  const existing = await prisma.risk.findFirst({ where: { id: riskId, projectId } })
  if (!existing) throw notFound('Risk not found')
  const risk = await prisma.risk.update({ where: { id: riskId }, data: input })
  await audit({
    userId,
    projectId,
    action: 'risk.updated',
    entityType: 'risk',
    entityId: risk.id,
    summary: `Updated ${risk.code} — ${risk.title}`,
    metadata: { severity: risk.severity, status: risk.status },
  })
  return serializeRisk(risk)
}

export async function deleteRisk(userId: string, projectId: string, riskId: string) {
  await getOwnedProject(userId, projectId)
  const existing = await prisma.risk.findFirst({ where: { id: riskId, projectId } })
  if (!existing) throw notFound('Risk not found')
  await prisma.risk.delete({ where: { id: riskId } })
  await audit({
    userId,
    projectId,
    action: 'risk.deleted',
    entityType: 'risk',
    entityId: riskId,
    summary: `Removed ${existing.code}`,
  })
}

export async function createAssumption(
  userId: string,
  projectId: string,
  input: AssumptionInput,
) {
  await getOwnedProject(userId, projectId)
  const assumption = await prisma.assumption.create({ data: { projectId, ...input } })
  await audit({
    userId,
    projectId,
    action: 'assumption.created',
    entityType: 'assumption',
    entityId: assumption.id,
    summary: `Added assumption: ${assumption.statement.slice(0, 80)}`,
  })
  return serializeAssumption(assumption)
}

export async function updateAssumption(
  userId: string,
  projectId: string,
  assumptionId: string,
  input: Partial<AssumptionInput>,
) {
  await getOwnedProject(userId, projectId)
  const existing = await prisma.assumption.findFirst({
    where: { id: assumptionId, projectId },
  })
  if (!existing) throw notFound('Assumption not found')
  const assumption = await prisma.assumption.update({
    where: { id: assumptionId },
    data: input,
  })
  await audit({
    userId,
    projectId,
    action: 'assumption.updated',
    entityType: 'assumption',
    entityId: assumption.id,
    summary: `Updated assumption ${assumption.id}`,
  })
  return serializeAssumption(assumption)
}

export async function deleteAssumption(
  userId: string,
  projectId: string,
  assumptionId: string,
) {
  await getOwnedProject(userId, projectId)
  const existing = await prisma.assumption.findFirst({
    where: { id: assumptionId, projectId },
  })
  if (!existing) throw notFound('Assumption not found')
  await prisma.assumption.delete({ where: { id: assumptionId } })
  await audit({
    userId,
    projectId,
    action: 'assumption.deleted',
    entityType: 'assumption',
    entityId: assumptionId,
    summary: `Removed assumption ${assumptionId}`,
  })
}
