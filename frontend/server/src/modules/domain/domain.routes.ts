import { Router } from 'express'
import { z } from 'zod'
import { ENTITY_PERSISTENCE, REQUIREMENT_STATUSES } from '../../domain/constants.js'
import { created, noContent, ok } from '../../http/respond.js'
import { parse } from '../../http/validate.js'
import { currentUser, requireAuth } from '../../middleware/auth.js'
import { createEntity, deleteEntity, listEntities, updateEntity } from './domain.service.js'

const entitySchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).default(''),
  attributes: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        type: z.string().trim().min(1).max(40),
        required: z.boolean().default(false),
      }),
    )
    .max(60)
    .default([]),
  relationships: z
    .array(
      z.object({
        to: z.string().trim().min(1).max(120),
        type: z.string().trim().min(1).max(40),
        description: z.string().trim().max(300).default(''),
      }),
    )
    .max(30)
    .default([]),
  ownership: z.string().trim().max(160).default(''),
  lifecycle: z.string().trim().max(1000).default(''),
  persistence: z.enum(ENTITY_PERSISTENCE).default('logical'),
  status: z.enum(REQUIREMENT_STATUSES).default('draft'),
})

const entityUpdateSchema = entitySchema.partial()

export const domainRouter = Router({ mergeParams: true })
domainRouter.use(requireAuth)

domainRouter.get('/', async (req, res) => {
  ok(res, await listEntities(currentUser(req).id, (req.params as Record<string, string>).projectId))
})

domainRouter.post('/', async (req, res) => {
  const body = parse(entitySchema, req.body)
  created(res, await createEntity(currentUser(req).id, (req.params as Record<string, string>).projectId, body))
})

domainRouter.patch('/:entityId', async (req, res) => {
  const body = parse(entityUpdateSchema, req.body)
  ok(res, await updateEntity(currentUser(req).id, (req.params as Record<string, string>).projectId, req.params.entityId, body))
})

domainRouter.delete('/:entityId', async (req, res) => {
  await deleteEntity(currentUser(req).id, (req.params as Record<string, string>).projectId, req.params.entityId)
  noContent(res)
})
