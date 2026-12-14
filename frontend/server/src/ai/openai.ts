import { z } from 'zod'
import { config } from '../config.js'
import type { AIProvider, AnalysisContext, DiscoveryAnalysis } from './types.js'

/**
 * OpenAI-compatible provider. Any endpoint implementing the chat completions
 * API (OpenAI, Azure-compatible gateways, local servers) can be used by
 * changing OPENAI_BASE_URL. The API key never leaves the backend.
 */

const analysisSchema = z.object({
  summary: z.string().default(''),
  questions: z
    .array(
      z.object({
        category: z.string().default('general'),
        question: z.string().min(5),
        rationale: z.string().default(''),
      }),
    )
    .max(12)
    .default([]),
  suggestions: z
    .array(
      z.object({
        kind: z.enum(['feature', 'risk', 'assumption', 'ambiguity']).default('feature'),
        title: z.string().min(2),
        description: z.string().default(''),
        rationale: z.string().default(''),
      }),
    )
    .max(12)
    .default([]),
  assumptions: z.array(z.string()).max(10).default([]),
  ambiguities: z.array(z.string()).max(10).default([]),
})

const SYSTEM_PROMPT = `You are a senior business analyst and software architect running a requirements elicitation session.

Rules you must follow:
- Never invent confirmed requirements. Anything you propose is a suggestion requiring human approval.
- Ask clarification questions when information is insufficient. Do not repeat questions that were already answered.
- Point out ambiguous or conflicting statements with a measurable alternative.
- Do not make premature architecture decisions (frameworks, database engines, deployment topology).
- Keep questions specific to this project and answerable by a product owner.
- Return only valid JSON matching the requested schema.`

function buildUserPrompt(context: AnalysisContext): string {
  const p = context.project
  const answered = context.answered.length
    ? context.answered
        .map((entry, index) => `Q${index + 1}: ${entry.question}\nA${index + 1}: ${entry.answer}`)
        .join('\n')
    : 'None yet.'

  return `Project brief
Name: ${p.name}
Description: ${p.description || '(empty)'}
Problem statement: ${p.problemStatement || '(empty)'}
Target audience: ${p.targetAudience || '(empty)'}
Objectives: ${p.objectives || '(empty)'}
Expected outcomes: ${p.expectedOutcomes || '(empty)'}
Technology preferences: ${p.techPreferences || '(empty)'}
Constraints: ${p.constraints || '(empty)'}

Existing roles: ${context.existingRoles.join(', ') || 'None'}
Existing requirements: ${context.existingRequirements.join(', ') || 'None'}

Previously answered questions (never repeat these):
${answered}

Return JSON:
{
  "summary": "two sentences on what is clear and what is missing",
  "questions": [{ "category": "scope|users|workflow|data|auth|permissions|integrations|notifications|performance|availability|compliance|reporting|budget|success|failures|audit", "question": "...", "rationale": "why this matters" }],
  "suggestions": [{ "kind": "feature|risk|assumption|ambiguity", "title": "...", "description": "...", "rationale": "..." }],
  "assumptions": ["..."],
  "ambiguities": ["..."]
}
Provide at most 6 questions and at most 6 suggestions.`
}

export const openAIProvider: AIProvider = {
  id: 'openai',
  label: `AI provider (${config.ai.model})`,
  async analyze(context: AnalysisContext): Promise<DiscoveryAnalysis | null> {
    if (!config.ai.apiKey) return null

    try {
      const response = await fetch(`${config.ai.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.ai.apiKey}`,
        },
        signal: AbortSignal.timeout(45_000),
        body: JSON.stringify({
          model: config.ai.model,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: buildUserPrompt(context) },
          ],
        }),
      })

      if (!response.ok) {
        console.error('[ai] provider returned', response.status)
        return null
      }

      const payload = (await response.json()) as {
        choices?: { message?: { content?: string } }[]
      }
      const content = payload.choices?.[0]?.message?.content
      if (!content) return null

      const parsed = analysisSchema.safeParse(JSON.parse(content))
      if (!parsed.success) {
        console.error('[ai] provider response failed validation')
        return null
      }
      return parsed.data
    } catch (error) {
      console.error('[ai] analysis failed, falling back', error)
      return null
    }
  },
}
