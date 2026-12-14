import { z } from 'zod'
import { PROJECT_STATUSES } from '../../domain/constants.js'

const text = (max = 4000) => z.string().trim().max(max)

export const createProjectSchema = z.object({
  name: z.string().trim().min(3, 'Project name must be at least 3 characters').max(120),
  description: text().default(''),
  problemStatement: text().default(''),
  targetAudience: text(2000).default(''),
  objectives: text().default(''),
  expectedOutcomes: text().default(''),
  techPreferences: text(2000).default(''),
  constraints: text(2000).default(''),
})

export const updateProjectSchema = createProjectSchema.partial().extend({
  status: z.enum(PROJECT_STATUSES).optional(),
})

export const listProjectsQuery = z.object({
  status: z.enum(PROJECT_STATUSES).optional(),
  search: z.string().trim().max(120).optional(),
  includeArchived: z
    .union([z.literal('true'), z.literal('false')])
    .optional()
    .transform((value) => value === 'true'),
})

export type CreateProjectInput = z.infer<typeof createProjectSchema>
