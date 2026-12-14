import { z } from 'zod'
import { NFR_CATEGORIES, PRIORITIES, REQUIREMENT_STATUSES } from '../../domain/constants.js'

export const functionalRequirementSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  description: z.string().trim().max(4000).default(''),
  module: z.string().trim().max(120).default(''),
  role: z.string().trim().max(120).default(''),
  priority: z.enum(PRIORITIES).default('medium'),
  acceptanceCriteria: z.array(z.string().trim().min(1).max(500)).max(30).default([]),
  dependencies: z.string().trim().max(1000).default(''),
  status: z.enum(REQUIREMENT_STATUSES).default('draft'),
  source: z.enum(['manual', 'ai']).optional(),
})

export const functionalRequirementUpdateSchema = functionalRequirementSchema.partial()

export const nonFunctionalRequirementSchema = z.object({
  category: z.enum(NFR_CATEGORIES).default('performance'),
  title: z.string().trim().min(3).max(200),
  requirement: z.string().trim().max(4000).default(''),
  metric: z.string().trim().max(160).default(''),
  target: z.string().trim().max(160).default(''),
  acceptanceCriteria: z.string().trim().max(2000).default(''),
  priority: z.enum(PRIORITIES).default('medium'),
  status: z.enum(REQUIREMENT_STATUSES).default('draft'),
})

export const nonFunctionalRequirementUpdateSchema = nonFunctionalRequirementSchema.partial()

export type FunctionalRequirementInput = z.infer<typeof functionalRequirementSchema>
export type NonFunctionalRequirementInput = z.infer<typeof nonFunctionalRequirementSchema>
