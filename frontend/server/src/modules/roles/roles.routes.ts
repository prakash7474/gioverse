import { Router } from 'express'
import { z } from 'zod'
import { MODULE_CATALOG, PERMISSION_CATALOG } from '../../domain/constants.js'
import { created, noContent, ok } from '../../http/respond.js'
import { parse } from '../../http/validate.js'
import { currentUser, requireAuth } from '../../middleware/auth.js'
import { createRole, deleteRole, listRoles, updateRole } from './roles.service.js'

const permission = z.string().refine(
  (value) => (PERMISSION_CATALOG as readonly string[]).includes(value),
  'Unknown permission key',
)
const moduleName = z.string().refine(
  (value) => (MODULE_CATALOG as readonly string[]).includes(value),
  'Unknown module name',
)

const roleSchema = z.object({
  name: z.string().trim().min(2).max(80),
  responsibilities: z.string().trim().max(2000).default(''),
  permissions: z.array(permission).max(PERMISSION_CATALOG.length).default([]),
  modules: z.array(moduleName).max(MODULE_CATALOG.length).default([]),
  restrictions: z.string().trim().max(2000).default(''),
})

const roleUpdateSchema = roleSchema.partial()

export const rolesRouter = Router({ mergeParams: true })
rolesRouter.use(requireAuth)

rolesRouter.get('/', async (req, res) => {
  ok(res, await listRoles(currentUser(req).id, (req.params as Record<string, string>).projectId))
})

rolesRouter.post('/', async (req, res) => {
  const body = parse(roleSchema, req.body)
  created(res, await createRole(currentUser(req).id, (req.params as Record<string, string>).projectId, body))
})

rolesRouter.patch('/:roleId', async (req, res) => {
  const body = parse(roleUpdateSchema, req.body)
  ok(res, await updateRole(currentUser(req).id, (req.params as Record<string, string>).projectId, req.params.roleId, body))
})

rolesRouter.delete('/:roleId', async (req, res) => {
  await deleteRole(currentUser(req).id, (req.params as Record<string, string>).projectId, req.params.roleId)
  noContent(res)
})

export const roleCatalogRouter = Router()
roleCatalogRouter.use(requireAuth)
roleCatalogRouter.get('/', (_req, res) => {
  ok(res, { permissions: PERMISSION_CATALOG, modules: MODULE_CATALOG })
})
