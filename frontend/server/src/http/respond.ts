import type { Response } from 'express'

/**
 * Every successful response uses the same envelope:
 *   { data: ... }
 * Errors are produced by the centralized error handler as:
 *   { error: { message, code, details? } }
 */
export function ok<T>(res: Response, data: T, status = 200): Response {
  return res.status(status).json({ data })
}

export function created<T>(res: Response, data: T): Response {
  return ok(res, data, 201)
}

export function noContent(res: Response): Response {
  return res.status(204).end()
}
