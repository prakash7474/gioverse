/** Application error with an HTTP status and a stable machine code. */
export class AppError extends Error {
  status: number
  code: string
  details?: unknown

  constructor(status: number, message: string, code = 'error', details?: unknown) {
    super(message)
    this.name = 'AppError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new AppError(400, message, 'bad_request', details)

export const unauthorized = (message = 'Authentication required') =>
  new AppError(401, message, 'unauthorized')

export const forbidden = (message = 'You do not have access to this resource') =>
  new AppError(403, message, 'forbidden')

export const notFound = (message = 'Resource not found') =>
  new AppError(404, message, 'not_found')

export const conflict = (message: string, details?: unknown) =>
  new AppError(409, message, 'conflict', details)

export const unprocessable = (message: string, details?: unknown) =>
  new AppError(422, message, 'unprocessable', details)
