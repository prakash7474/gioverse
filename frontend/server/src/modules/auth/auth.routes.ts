import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { created, noContent, ok } from '../../http/respond.js'
import { parse } from '../../http/validate.js'
import { currentUser, requireAuth } from '../../middleware/auth.js'
import { loginSchema, passwordSchema, profileSchema, registerSchema } from './auth.schemas.js'
import { changePassword, login, register, updateProfile } from './auth.service.js'

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'Too many attempts, try again later', code: 'rate_limited' } },
})

export const authRouter = Router()

authRouter.post('/register', authLimiter, async (req, res) => {
  const body = parse(registerSchema, req.body)
  created(res, await register(body))
})

authRouter.post('/login', authLimiter, async (req, res) => {
  const body = parse(loginSchema, req.body)
  ok(res, await login(body.email, body.password))
})

/** JWTs are stateless; the client discards its token. Endpoint kept for symmetry. */
authRouter.post('/logout', requireAuth, (_req, res) => {
  noContent(res)
})

authRouter.get('/me', requireAuth, async (req, res) => {
  const user = currentUser(req)
  ok(res, user)
})

authRouter.patch('/me', requireAuth, async (req, res) => {
  const user = currentUser(req)
  const body = parse(profileSchema, req.body)
  ok(res, await updateProfile(user.id, body))
})

authRouter.post('/change-password', authLimiter, requireAuth, async (req, res) => {
  const user = currentUser(req)
  const body = parse(passwordSchema, req.body)
  await changePassword(user.id, body.currentPassword, body.newPassword)
  noContent(res)
})
