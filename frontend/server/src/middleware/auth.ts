import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import { prisma } from '../db.js'
import { unauthorized } from '../http/errors.js'

export interface AuthUser {
  id: string
  email: string
  name: string
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser
    }
  }
}

export function signToken(user: AuthUser): string {
  return jwt.sign({ sub: user.id, email: user.email }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  })
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? ''
  const [scheme, token] = header.split(' ')

  if (scheme !== 'Bearer' || !token) {
    return next(unauthorized('Missing bearer token'))
  }

  let payload: jwt.JwtPayload
  try {
    payload = jwt.verify(token, config.jwtSecret) as jwt.JwtPayload
  } catch {
    return next(unauthorized('Session expired or invalid token'))
  }

  const userId = typeof payload.sub === 'string' ? payload.sub : null
  if (!userId) return next(unauthorized('Invalid token subject'))

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true },
  })
  if (!user) return next(unauthorized('Account no longer exists'))

  req.user = user
  next()
}

/** Route helper that narrows `req.user` after `requireAuth` has run. */
export function currentUser(req: Request): AuthUser {
  if (!req.user) throw unauthorized()
  return req.user
}
