import type { DiscoveryQuestion, DiscoverySession, Suggestion } from '@prisma/client'
import { analyzeProject } from '../../ai/index.js'
import type { AnalysisContext } from '../../ai/types.js'
import { prisma, createWithCodeRetry } from '../../db.js'
import { notFound } from '../../http/errors.js'
import { audit } from '../../services/audit.js'
import { getOwnedProject } from '../../services/projectAccess.js'

export function serializeQuestion(question: DiscoveryQuestion) {
  return {
    ...question,
    createdAt: question.createdAt.toISOString(),
    answeredAt: question.answeredAt?.toISOString() ?? null,
  }
}

export function serializeSuggestion(suggestion: Suggestion) {
  return { ...suggestion, createdAt: suggestion.createdAt.toISOString() }
}

export function serializeSession(
  session: DiscoverySession & { questions: DiscoveryQuestion[]; suggestions: Suggestion[] },
) {
  return {
    ...session,
    createdAt: session.createdAt.toISOString(),
    completedAt: session.completedAt?.toISOString() ?? null,
    questions: session.questions.map(serializeQuestion),
    suggestions: session.suggestions.map(serializeSuggestion),
  }
}

export async function getDiscovery(userId: string, projectId: string) {
  await getOwnedProject(userId, projectId)
  const session = await prisma.discoverySession.findFirst({
    where: { projectId },
    orderBy: { createdAt: 'desc' },
    include: {
      questions: { orderBy: { createdAt: 'asc' } },
      suggestions: { orderBy: { createdAt: 'asc' } },
    },
  })
  return session ? serializeSession(session) : null
}

export async function runDiscovery(userId: string, projectId: string) {
  const project = await getOwnedProject(userId, projectId)

  const [previousSessions, answered, requirements, roles] = await Promise.all([
    prisma.discoverySession.findMany({
      where: { projectId },
      include: { questions: true, suggestions: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.discoveryQuestion.findMany({
      where: { projectId, status: 'answered' },
      select: { question: true, answer: true },
      orderBy: { answeredAt: 'asc' },
    }),
    prisma.functionalRequirement.findMany({
      where: { projectId },
      select: { title: true },
    }),
    prisma.role.findMany({ where: { projectId }, select: { name: true } }),
  ])

  const context: AnalysisContext = {
    project: {
      name: project.name,
      description: project.description,
      problemStatement: project.problemStatement,
      targetAudience: project.targetAudience,
      objectives: project.objectives,
      expectedOutcomes: project.expectedOutcomes,
      techPreferences: project.techPreferences,
      constraints: project.constraints,
    },
    answered,
    existingRequirements: requirements.map((row) => row.title),
    existingRoles: roles.map((row) => row.name),
  }

  const { analysis, provider } = await analyzeProject(context)

  // Carry over questions the user has not answered yet, then add new ones that
  // are not already present. Answered questions are never asked again.
  const carryOver = previousSessions
    .flatMap((session) => session.questions)
    .filter((question) => question.status === 'open')

  const seen = new Set(
    [...carryOver, ...answered].map((question) =>
      question.question.toLowerCase().replace(/\s+/g, ' ').trim(),
    ),
  )

  const previousSuggestionTitles = new Set(
    previousSessions
      .flatMap((session) => session.suggestions)
      .map((suggestion) => suggestion.title.toLowerCase()),
  )

  const newQuestions = analysis.questions
    .filter((question) => {
      const key = question.question.toLowerCase().replace(/\s+/g, ' ').trim()
      return !seen.has(key) && Boolean(key)
    })
    .slice(0, 7)

  const newSuggestions = analysis.suggestions
    .filter((suggestion) => !previousSuggestionTitles.has(suggestion.title.toLowerCase()))
    .slice(0, 6)

  // Close previous sessions so only the newest is active.
  await prisma.discoverySession.updateMany({
    where: { projectId, status: 'active' },
    data: { status: 'completed', completedAt: new Date() },
  })

  const session = await prisma.discoverySession.create({
    data: {
      projectId,
      provider,
      summary: analysis.summary,
      questions: {
        create: [
          ...carryOver.map((question) => ({
            projectId,
            category: question.category,
            question: question.question,
            rationale: question.rationale,
          })),
          ...newQuestions.map((question) => ({
            projectId,
            category: question.category,
            question: question.question,
            rationale: question.rationale,
          })),
        ],
      },
      suggestions: {
        create: newSuggestions.map((suggestion) => ({
          projectId,
          kind: suggestion.kind,
          title: suggestion.title,
          description: suggestion.description,
          rationale: suggestion.rationale,
        })),
      },
    },
    include: {
      questions: { orderBy: { createdAt: 'asc' } },
      suggestions: { orderBy: { createdAt: 'asc' } },
    },
  })

  // Ambiguities and assumptions produced by the analysis are added as
  // unverified assumptions so they appear in the SRS until resolved.
  for (const statement of [...analysis.ambiguities, ...analysis.assumptions].slice(0, 8)) {
    const exists = await prisma.assumption.findFirst({
      where: { projectId, statement },
    })
    if (!exists) {
      await prisma.assumption.create({
        data: {
          projectId,
          statement,
          rationale: 'Flagged automatically during requirement discovery — needs verification.',
        },
      })
    }
  }

  await audit({
    userId,
    projectId,
    action: 'discovery.run',
    entityType: 'discovery_session',
    entityId: session.id,
    summary: `Ran requirement discovery (${provider})`,
    metadata: { questions: session.questions.length, suggestions: session.suggestions.length },
  })

  return serializeSession(session)
}

export async function answerQuestion(
  userId: string,
  projectId: string,
  questionId: string,
  input: { answer: string; status?: 'answered' | 'dismissed' },
) {
  await getOwnedProject(userId, projectId)
  const question = await prisma.discoveryQuestion.findFirst({
    where: { id: questionId, projectId },
  })
  if (!question) throw notFound('Question not found')

  const status = input.status ?? (input.answer.trim() ? 'answered' : 'open')
  const updated = await prisma.discoveryQuestion.update({
    where: { id: questionId },
    data: {
      answer: input.answer,
      status,
      answeredAt: status === 'answered' ? new Date() : null,
    },
  })

  await audit({
    userId,
    projectId,
    action: 'discovery.question_answered',
    entityType: 'discovery_question',
    entityId: questionId,
    summary: `Answered: ${question.question.slice(0, 100)}`,
  })
  return serializeQuestion(updated)
}

export async function acceptSuggestion(
  userId: string,
  projectId: string,
  suggestionId: string,
) {
  await getOwnedProject(userId, projectId)
  const suggestion = await prisma.suggestion.findFirst({
    where: { id: suggestionId, projectId },
  })
  if (!suggestion) throw notFound('Suggestion not found')
  if (suggestion.status !== 'proposed') {
    return { suggestion: serializeSuggestion(suggestion), requirementId: null }
  }

  // Accepting a suggestion creates a *proposed* requirement. It is never
  // confirmed automatically — a human must confirm or approve it.
  let requirementId: string | null = null
  if (suggestion.kind === 'feature') {
    const requirement = await createWithCodeRetry(async () => {
      const latest = await prisma.functionalRequirement.findMany({
        where: { projectId },
        select: { code: true },
      })
      const nextHighest = latest.reduce((max, row) => {
        const mm = row.code.match(/(\d+)$/)
        return mm ? Math.max(max, Number(mm[1])) : max
      }, 0)
      return prisma.functionalRequirement.create({
        data: {
          projectId,
          code: `FR-${String(nextHighest + 1).padStart(3, '0')}`,
          title: suggestion.title,
          description: suggestion.description,
          priority: 'medium',
          status: 'proposed',
          source: 'ai',
        },
      })
    })
    requirementId = requirement.id
  } else if (suggestion.kind === 'risk') {
    await createWithCodeRetry(async () => {
      const latest = await prisma.risk.findMany({ where: { projectId }, select: { code: true } })
      const nextHighest = latest.reduce((max, row) => {
        const mm = row.code.match(/(\d+)$/)
        return mm ? Math.max(max, Number(mm[1])) : max
      }, 0)
      return prisma.risk.create({
        data: {
          projectId,
          code: `RISK-${String(nextHighest + 1).padStart(3, '0')}`,
          category: 'technical',
          title: suggestion.title,
          description: suggestion.description,
          severity: 'medium',
          status: 'open',
        },
      })
    })
  } else if (suggestion.kind === 'assumption') {
    await prisma.assumption.create({
      data: {
        projectId,
        statement: suggestion.title,
        rationale: suggestion.description || suggestion.rationale,
      },
    })
  }

  const updated = await prisma.suggestion.update({
    where: { id: suggestionId },
    data: { status: 'accepted' },
  })

  await audit({
    userId,
    projectId,
    action: 'discovery.suggestion_accepted',
    entityType: 'suggestion',
    entityId: suggestionId,
    summary: `Accepted suggestion “${suggestion.title}” as a proposed requirement`,
    metadata: { requirementId },
  })

  return { suggestion: serializeSuggestion(updated), requirementId }
}

export async function dismissSuggestion(
  userId: string,
  projectId: string,
  suggestionId: string,
) {
  await getOwnedProject(userId, projectId)
  const suggestion = await prisma.suggestion.findFirst({
    where: { id: suggestionId, projectId },
  })
  if (!suggestion) throw notFound('Suggestion not found')
  const updated = await prisma.suggestion.update({
    where: { id: suggestionId },
    data: { status: 'dismissed' },
  })
  await audit({
    userId,
    projectId,
    action: 'discovery.suggestion_dismissed',
    entityType: 'suggestion',
    entityId: suggestionId,
    summary: `Dismissed suggestion “${suggestion.title}”`,
  })
  return serializeSuggestion(updated)
}
