import { Router } from 'express'
import { z } from 'zod'
import {
  PRIORITIES,
  RISK_CATEGORIES,
  RISK_STATUSES,
  SEVERITIES,
} from '../../domain/constants.js'
import { created, noContent, ok } from '../../http/respond.js'
import { parse } from '../../http/validate.js'
import { currentUser, requireAuth } from '../../middleware/auth.js'
import {
  createAssumption,
  createRisk,
  deleteAssumption,
  deleteRisk,
  listRisks,
  updateAssumption,
  updateRisk,
} from './risks.service.js'

const riskSchema = z.object({
  category: z.enum(RISK_CATEGORIES).default('technical'),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(4000).default(''),
  severity: z.enum(SEVERITIES).default('medium'),
  likelihood: z.enum(PRIORITIES).default('medium'),
  mitigation: z.string().trim().max(2000).default(''),
  owner: z.string().trim().max(120).default(''),
  status: z.enum(RISK_STATUSES).default('open'),
})

const assumptionSchema = z.object({
  statement: z.string().trim().min(3).max(1000),
  rationale: z.string().trim().max(2000).default(''),
  status: z.enum(['unverified', 'verified', 'invalidated']).default('unverified'),
})

export const risksRouter = Router({ mergeParams: true })
risksRouter.use(requireAuth)

risksRouter.get('/', async (req, res) => {
  ok(res, await listRisks(currentUser(req).id, (req.params as Record<string, string>).projectId))
})

risksRouter.post('/risks', async (req, res) => {
  const body = parse(riskSchema, req.body)
  created(res, await createRisk(currentUser(req).id, (req.params as Record<string, string>).projectId, body))
})

risksRouter.patch('/risks/:riskId', async (req, res) => {
  const body = parse(riskSchema.partial(), req.body)
  ok(res, await updateRisk(currentUser(req).id, (req.params as Record<string, string>).projectId, req.params.riskId, body))
})

risksRouter.delete('/risks/:riskId', async (req, res) => {
  await deleteRisk(currentUser(req).id, (req.params as Record<string, string>).projectId, req.params.riskId)
  noContent(res)
})

risksRouter.post('/assumptions', async (req, res) => {
  const body = parse(assumptionSchema, req.body)
  created(res, await createAssumption(currentUser(req).id, (req.params as Record<string, string>).projectId, body))
})

risksRouter.patch('/assumptions/:assumptionId', async (req, res) => {
  const body = parse(assumptionSchema.partial(), req.body)
  ok(
    res,
    await updateAssumption(
      currentUser(req).id,
      (req.params as Record<string, string>).projectId,
      req.params.assumptionId,
      body,
    ),
  )
})

risksRouter.delete('/assumptions/:assumptionId', async (req, res) => {
  await deleteAssumption(currentUser(req).id, (req.params as Record<string, string>).projectId, req.params.assumptionId)
  noContent(res)
})
