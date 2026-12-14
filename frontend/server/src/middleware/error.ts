import type { NextFunction, Request, Response } from 'express'
import { ZodError } from 'zod'
import { config } from '../config.js'
import { AppError } from '../http/errors.js'

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({
    error: { message: 'Endpoint not found', code: 'not_found' },
  })
}

/**
 * Centralized error handling. Known AppErrors expose their message; unexpected
 * failures are logged and returned as a generic 500 so internals never leak.
 */
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  if (res.headersSent) return next(error)

  if (error instanceof AppError) {
    return res.status(error.status).json({
      error: { message: error.message, code: error.code, details: error.details },
    })
  }

  if (error instanceof ZodError) {
    return res.status(400).json({
      error: {
        message: 'Invalid request payload',
        code: 'bad_request',
        details: error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
    })
  }

  // Prisma unique constraint / FK failures
  const prismaCode =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : ''
  if (prismaCode === 'P2002') {
    return res.status(409).json({
      error: { message: 'A record with these values already exists', code: 'conflict' },
    })
  }
  if (prismaCode === 'P2025') {
    return res.status(404).json({
      error: { message: 'Resource not found', code: 'not_found' },
    })
  }

  if (!config.isTest) {
    console.error('[unhandled]', error)
  }

  return res.status(500).json({
    error: { message: 'An unexpected error occurred', code: 'internal_error' },
  })
}
