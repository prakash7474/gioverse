import { Router } from 'express'
import { created, ok } from '../../http/respond.js'
import { parse } from '../../http/validate.js'
import { currentUser, requireAuth } from '../../middleware/auth.js'
import {
  archiveProject,
  createProject,
  getProject,
  listAuditLog,
  listProjects,
  updateProject,
} from './projects.service.js'
import {
  createProjectSchema,
  listProjectsQuery,
  updateProjectSchema,
} from './projects.schemas.js'

export const projectsRouter = Router()
projectsRouter.use(requireAuth)

projectsRouter.get('/', async (req, res) => {
  const query = parse(listProjectsQuery, req.query, 'query')
  ok(res, await listProjects(currentUser(req).id, query))
})

projectsRouter.post('/', async (req, res) => {
  const body = parse(createProjectSchema, req.body)
  created(res, await createProject(currentUser(req).id, body))
})

projectsRouter.get('/:projectId', async (req, res) => {
  ok(res, await getProject(currentUser(req).id, req.params.projectId))
})

projectsRouter.patch('/:projectId', async (req, res) => {
  const body = parse(updateProjectSchema, req.body)
  ok(res, await updateProject(currentUser(req).id, req.params.projectId, body))
})

projectsRouter.post('/:projectId/archive', async (req, res) => {
  ok(res, await archiveProject(currentUser(req).id, req.params.projectId, true))
})

projectsRouter.post('/:projectId/restore', async (req, res) => {
  ok(res, await archiveProject(currentUser(req).id, req.params.projectId, false))
})

projectsRouter.get('/:projectId/audit', async (req, res) => {
  ok(res, await listAuditLog(currentUser(req).id, req.params.projectId))
})
