import { PrismaClient } from '@prisma/client'
import { config } from './config.js'

/**
 * Single Prisma client per process. In development the instance is cached on
 * `globalThis` so hot reloads do not exhaust the connection pool.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: config.isTest ? [] : config.isProduction ? ['error'] : ['warn', 'error'],
  })

if (!config.isProduction) globalForPrisma.prisma = prisma

/** JSON helpers for list fields stored as text (portable across providers). */
export function parseList(value: string | null | undefined): string[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

export function parseRecords<T>(value: string | null | undefined): T[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

export function toJson(value: unknown): string {
  return JSON.stringify(value ?? null)
}

/** True when a Prisma error is a unique-constraint violation (P2002). */
export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  )
}

/**
 * Runs `attempt` (read existing codes → create), retrying a few times when a
 * concurrent request wins the same sequential code and the unique
 * constraint fires. Each retry recomputes from the current table state.
 */
export async function createWithCodeRetry<T>(attempt: () => Promise<T>): Promise<T> {
  let lastError: unknown
  for (let i = 0; i < 5; i++) {
    try {
      return await attempt()
    } catch (error) {
      lastError = error
      if (!isUniqueViolation(error)) throw error
    }
  }
  throw lastError
}
