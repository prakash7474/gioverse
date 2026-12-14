import { Router } from 'express'
import { z } from 'zod'
import { PRIORITIES, REQUIREMENT_STATUSES, RULE_CATEGORIES } from '../../domain/constants.js'
import { created, noContent, ok } from '../../http/respond.js'
import { parse } from '../../http/validate.js'
import { currentUser, requireAuth } from '../../middleware/auth.js'
import { createRule, deleteRule, listRules, updateRule } from './rules.service.js'

const ruleSchema = z.object({
  category: z.enum(RULE_CATEGORIES).default('validation'),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(4000).default(''),
  enforcement: z.string().trim().max(1000).default(''),
  priority: z.enum(PRIORITIES).default('medium'),
  status: z.enum(REQUIREMENT_STATUSES).default('draft'),
})

const ruleUpdateSchema = ruleSchema.partial()

export const rulesRouter = Router({ mergeParams: true })
rulesRouter.use(requireAuth)

rulesRouter.get('/', async (req, res) => {
  ok(res, await listRules(currentUser(req).id, (req.params as Record<string, string>).projectId))
})

rulesRouter.post('/', async (req, res) => {
  const body = parse(ruleSchema, req.body)
  created(res, await createRule(currentUser(req).id, (req.params as Record<string, string>).projectId, body))
})

rulesRouter.patch('/:ruleId', async (req, res) => {
  const body = parse(ruleUpdateSchema, req.body)
  ok(res, await updateRule(currentUser(req).id, (req.params as Record<string, string>).projectId, req.params.ruleId, body))
})

rulesRouter.delete('/:ruleId', async (req, res) => {
  await deleteRule(currentUser(req).id, (req.params as Record<string, string>).projectId, req.params.ruleId)
  noContent(res)
})
