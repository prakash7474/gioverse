import { Router } from 'express'
import { created, noContent, ok } from '../../http/respond.js'
import { parse } from '../../http/validate.js'
import { currentUser, requireAuth } from '../../middleware/auth.js'
import {
  functionalRequirementSchema,
  functionalRequirementUpdateSchema,
  nonFunctionalRequirementSchema,
  nonFunctionalRequirementUpdateSchema,
} from './requirements.schemas.js'
import {
  createFunctionalRequirement,
  createNonFunctionalRequirement,
  deleteFunctionalRequirement,
  deleteNonFunctionalRequirement,
  listFunctionalRequirements,
  listNonFunctionalRequirements,
  updateFunctionalRequirement,
  updateNonFunctionalRequirement,
} from './requirements.service.js'

export const requirementsRouter = Router({ mergeParams: true })
requirementsRouter.use(requireAuth)

const pid = (req: { params: Record<string, string> }) => req.params.projectId

// ── Functional requirements ────────────────────────────────────────────────
requirementsRouter.get('/functional', async (req, res) => {
  ok(res, await listFunctionalRequirements(currentUser(req).id, pid(req)))
})

requirementsRouter.post('/functional', async (req, res) => {
  const body = parse(functionalRequirementSchema, req.body)
  created(res, await createFunctionalRequirement(currentUser(req).id, pid(req), body))
})

requirementsRouter.patch('/functional/:requirementId', async (req, res) => {
  const body = parse(functionalRequirementUpdateSchema, req.body)
  ok(
    res,
    await updateFunctionalRequirement(
      currentUser(req).id,
      pid(req),
      req.params.requirementId,
      body,
    ),
  )
})

requirementsRouter.delete('/functional/:requirementId', async (req, res) => {
  await deleteFunctionalRequirement(currentUser(req).id, pid(req), req.params.requirementId)
  noContent(res)
})

// ── Non-functional requirements ────────────────────────────────────────────
requirementsRouter.get('/nonfunctional', async (req, res) => {
  ok(res, await listNonFunctionalRequirements(currentUser(req).id, pid(req)))
})

requirementsRouter.post('/nonfunctional', async (req, res) => {
  const body = parse(nonFunctionalRequirementSchema, req.body)
  created(res, await createNonFunctionalRequirement(currentUser(req).id, pid(req), body))
})

requirementsRouter.patch('/nonfunctional/:requirementId', async (req, res) => {
  const body = parse(nonFunctionalRequirementUpdateSchema, req.body)
  ok(
    res,
    await updateNonFunctionalRequirement(
      currentUser(req).id,
      pid(req),
      req.params.requirementId,
      body,
    ),
  )
})

requirementsRouter.delete('/nonfunctional/:requirementId', async (req, res) => {
  await deleteNonFunctionalRequirement(currentUser(req).id, pid(req), req.params.requirementId)
  noContent(res)
})
