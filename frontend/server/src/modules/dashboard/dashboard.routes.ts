import { Router } from 'express'
import { ok } from '../../http/respond.js'
import { currentUser, requireAuth } from '../../middleware/auth.js'
import { getDashboard } from './dashboard.service.js'

export const dashboardRouter = Router()
dashboardRouter.use(requireAuth)

dashboardRouter.get('/', async (req, res) => {
  ok(res, await getDashboard(currentUser(req).id))
})
