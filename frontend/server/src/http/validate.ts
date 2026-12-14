import type { NextFunction, Request, RequestHandler, Response } from 'express'
import type { ZodType } from 'zod'
import { AppError, badRequest } from './errors.js'

/**
 * Validates a request part against a zod schema and returns the parsed value.
 * Throws a 400 with field-level details on failure.
 */
export function parse<T>(
  schema: ZodType<T>,
  value: unknown,
  part: 'body' | 'query' | 'params' = 'body',
): T {
  const result = schema.safeParse(value)
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }))
    throw badRequest(`Invalid ${part}`, details)
  }
  return result.data
}

/** Wrap a handler so thrown AppErrors keep their status through Express 5. */
export function handler(fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler {
  return (req, res, next) => {
    fn(req, res, next).catch((error: unknown) => {
      next(error instanceof AppError ? error : error)
    })
  }
}
