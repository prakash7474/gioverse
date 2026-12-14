import { Router } from 'express'
import { z } from 'zod'
import { ok, created } from '../../http/respond.js'
import { parse } from '../../http/validate.js'
import { currentUser, requireAuth } from '../../middleware/auth.js'
import {
  acceptSuggestion,
  answerQuestion,
  dismissSuggestion,
  getDiscovery,
  runDiscovery,
} from './discovery.service.js'

const answerSchema = z.object({
  answer: z.string().trim().max(4000).default(''),
  status: z.enum(['answered', 'dismissed']).optional(),
})

export const discoveryRouter = Router({ mergeParams: true })
discoveryRouter.use(requireAuth)

discoveryRouter.get('/', async (req, res) => {
  ok(res, await getDiscovery(currentUser(req).id, (req.params as Record<string, string>).projectId))
})

discoveryRouter.post('/run', async (req, res) => {
  created(res, await runDiscovery(currentUser(req).id, (req.params as Record<string, string>).projectId))
})

discoveryRouter.patch('/questions/:questionId', async (req, res) => {
  const body = parse(answerSchema, req.body)
  ok(
    res,
    await answerQuestion(
      currentUser(req).id,
      (req.params as Record<string, string>).projectId,
      req.params.questionId,
      { answer: body.answer, status: body.status },
    ),
  )
})

discoveryRouter.post('/suggestions/:suggestionId/accept', async (req, res) => {
  ok(
    res,
    await acceptSuggestion(
      currentUser(req).id,
      (req.params as Record<string, string>).projectId,
      req.params.suggestionId,
    ),
  )
})

discoveryRouter.post('/suggestions/:suggestionId/dismiss', async (req, res) => {
  ok(
    res,
    await dismissSuggestion(
      currentUser(req).id,
      (req.params as Record<string, string>).projectId,
      req.params.suggestionId,
    ),
  )
})
