import cors from 'cors'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import { config } from './config.js'
import { errorHandler, notFoundHandler } from './middleware/error.js'
import { authRouter } from './modules/auth/auth.routes.js'
import { dashboardRouter } from './modules/dashboard/dashboard.routes.js'
import { discoveryRouter } from './modules/discovery/discovery.routes.js'
import { documentsRouter } from './modules/documents/documents.routes.js'
import { domainRouter } from './modules/domain/domain.routes.js'
import { dbDesignRouter } from './modules/dbdesign/routes.js'
import { projectsRouter } from './modules/projects/projects.routes.js'
import { requirementsRouter } from './modules/requirements/requirements.routes.js'
import { risksRouter } from './modules/risks/risks.routes.js'
import { roleCatalogRouter, rolesRouter } from './modules/roles/roles.routes.js'
import { rulesRouter } from './modules/rules/rules.routes.js'

export function createApp() {
  const app = express()

  app.disable('x-powered-by')
  app.use(helmet())
  app.use(
    cors({
      origin: config.corsOrigin,
      credentials: false,
    }),
  )
  app.use(express.json({ limit: '1mb' }))

  // Broad rate limiting; auth endpoints add a stricter limiter of their own.
  app.use(
    '/api',
    rateLimit({
      windowMs: 60_000,
      limit: 300,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      skip: () => config.isTest,
      message: { error: { message: 'Too many requests', code: 'rate_limited' } },
    }),
  )

  app.get('/api/health', (_req, res) => {
    res.json({ data: { status: 'ok', aiProvider: config.ai.apiKey ? 'configured' : 'local' } })
  })

  app.use('/api/auth', authRouter)
  app.use('/api/dashboard', dashboardRouter)
  app.use('/api/catalog', roleCatalogRouter)

  app.use('/api/projects/:projectId/discovery', discoveryRouter)
  app.use('/api/projects/:projectId/roles', rolesRouter)
  app.use('/api/projects/:projectId/requirements', requirementsRouter)
  app.use('/api/projects/:projectId/domain', domainRouter)
  app.use('/api/projects/:projectId/rules', rulesRouter)
  app.use('/api/projects/:projectId/risks', risksRouter)
  app.use('/api/projects/:projectId/database', dbDesignRouter)
  app.use('/api/projects/:projectId/documents', documentsRouter)
  app.use('/api/projects', projectsRouter)

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
