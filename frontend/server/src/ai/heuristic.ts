import type {
  AIProvider,
  AnalysisContext,
  DiscoveryAnalysis,
  DiscoveryQuestionDraft,
  SuggestionDraft,
} from './types.js'

/**
 * Local requirements analyst.
 *
 * This is deliberately rule-based, not a fake "AI": it inspects the project
 * brief for gaps and domain keywords, then produces clarification questions
 * and clearly-labelled *suggestions*. Suggestions never become confirmed
 * requirements without a human accepting them.
 */

const normalize = (value: string) => value.toLowerCase().replace(/\s+/g, ' ').trim()

interface QuestionRule {
  category: string
  question: string
  rationale: string
  /** Return true when the topic is still worth asking about. */
  applies: (ctx: AnalysisContext, blob: string) => boolean
}

const blobOf = (ctx: AnalysisContext) =>
  normalize(
    [
      ctx.project.name,
      ctx.project.description,
      ctx.project.problemStatement,
      ctx.project.targetAudience,
      ctx.project.objectives,
      ctx.project.expectedOutcomes,
      ctx.project.techPreferences,
      ctx.project.constraints,
      ...ctx.answered.map((entry) => entry.answer),
    ].join(' '),
  )

const QUESTION_RULES: QuestionRule[] = [
  {
    category: 'scope',
    question:
      'Which capabilities are explicitly out of scope for the first release, and why?',
    rationale:
      'A clear out-of-scope list prevents scope creep and keeps the first milestone reviewable.',
    applies: (_ctx, blob) => !/out of scope|excluded|not included|won't include/.test(blob),
  },
  {
    category: 'users',
    question:
      'Who are the primary user groups, and what is the main job each group needs to complete?',
    rationale: 'Roles and permissions derive directly from the user groups and their goals.',
    applies: (ctx) => ctx.project.targetAudience.trim().length < 40,
  },
  {
    category: 'workflow',
    question:
      'Describe the single most important end-to-end journey a user takes, from first visit to a successful outcome.',
    rationale: 'The critical journey anchors functional requirements and acceptance criteria.',
    applies: (_ctx, blob) => !/journey|flow|workflow|process/.test(blob),
  },
  {
    category: 'auth',
    question:
      'How should users authenticate (email and password, SSO, social login, magic link), and what account-recovery policy is required?',
    rationale: 'Authentication choices drive security, onboarding and support requirements.',
    applies: (_ctx, blob) => !/login|sign in|authenticat|sso|oauth|password/.test(blob),
  },
  {
    category: 'permissions',
    question:
      'Should accounts be able to collaborate (multiple users, organizations or workspaces), and what can each member do?',
    rationale: 'Shared access changes the project and permission model substantially.',
    applies: (_ctx, blob) => !/team|collaborat|organization|workspace|role|permission/.test(blob),
  },
  {
    category: 'data',
    question:
      'What data does the system store, which records are business-critical, and how long must they be retained?',
    rationale: 'The domain model, backup policy and retention rules depend on this answer.',
    applies: (_ctx, blob) => !/retention|store|database|record|data/.test(blob),
  },
  {
    category: 'integrations',
    question:
      'Which external services or APIs must the product integrate with, and who owns each integration?',
    rationale: 'External dependencies introduce the largest delivery and reliability risks.',
    applies: (_ctx, blob) => !/integrat|api|third-party|external/.test(blob),
  },
  {
    category: 'notifications',
    question:
      'Which events should notify users, through which channels (in-app, email, SMS, push), and how can they opt out?',
    rationale: 'Notification requirements are often discovered late and affect UX and cost.',
    applies: (_ctx, blob) => !/notif|email|alert|sms|push/.test(blob),
  },
  {
    category: 'performance',
    question:
      'What usage should the first release support — expected concurrent users, data volumes, and peak traffic?',
    rationale: 'Measurable load targets are required for performance acceptance criteria.',
    applies: (ctx, blob) =>
      !/\d+\s*(users|requests|records|rps|concurrent)/.test(blob) &&
      !/performance|scal/.test(blob || ctx.project.objectives.toLowerCase()),
  },
  {
    category: 'availability',
    question:
      'What downtime is tolerable, and what recovery time and recovery point objectives should the system meet?',
    rationale: 'Availability targets determine hosting, backup and operational design.',
    applies: (_ctx, blob) => !/uptime|availability|downtime|sla|recovery/.test(blob),
  },
  {
    category: 'compliance',
    question:
      'Are there regulatory, privacy or data-residency obligations that apply (for example GDPR, HIPAA, PCI)?',
    rationale: 'Compliance duties become hard requirements for storage and audit design.',
    applies: (_ctx, blob) => !/gdpr|hipaa|compliance|pci|privacy|regulat/.test(blob),
  },
  {
    category: 'reporting',
    question:
      'Which reports or exports are required, who consumes them, and how often?',
    rationale: 'Reporting scope is frequently underestimated and needs explicit acceptance criteria.',
    applies: (_ctx, blob) => !/report|export|csv|pdf|dashboard|analytic/.test(blob),
  },
  {
    category: 'budget',
    question:
      'What budget, timeline and team constraints apply, and which of them is least flexible?',
    rationale: 'Constraints decide what belongs in the first release versus later phases.',
    applies: (ctx) => ctx.project.constraints.trim().length < 30,
  },
  {
    category: 'success',
    question: 'How will you measure whether the product succeeded after launch?',
    rationale: 'Success metrics turn objectives into testable acceptance criteria.',
    applies: (ctx) => ctx.project.expectedOutcomes.trim().length < 30,
  },
  {
    category: 'failures',
    question:
      'When an external dependency is unavailable, should the system fail, queue the work, or degrade gracefully?',
    rationale: 'Failure behaviour is a requirement, not an implementation detail.',
    applies: (_ctx, blob) => !/fail|retry|offline|unavailable|degrade/.test(blob),
  },
  {
    category: 'audit',
    question:
      'Which user actions must be audit-logged, and who is allowed to inspect those logs?',
    rationale: 'Auditability affects data model, privacy and authorization rules.',
    applies: (_ctx, blob) => !/audit|log|history|trace/.test(blob),
  },
]

interface SuggestionRule {
  pattern: RegExp
  suggestion: SuggestionDraft
  requirementHint?: string
}

const SUGGESTION_RULES: SuggestionRule[] = [
  {
    pattern: /account|user|login|sign in|profile/,
    suggestion: {
      kind: 'feature',
      title: 'Account management',
      description:
        'Registration, sign-in, profile maintenance and account recovery for end users.',
      rationale:
        'The brief references accounts; an explicit account lifecycle avoids ad-hoc identity handling.',
    },
  },
  {
    pattern: /payment|stripe|checkout|billing|subscription|invoice/,
    suggestion: {
      kind: 'feature',
      title: 'Payment and billing flow',
      description:
        'A checkout flow with payment-provider integration, receipts and refund handling.',
      rationale: 'Monetisation is mentioned, which implies payment state and reconciliation rules.',
    },
  },
  {
    pattern: /admin|backoffice|manage users|moderat/,
    suggestion: {
      kind: 'feature',
      title: 'Administration console',
      description:
        'A restricted area where administrators manage users, configuration and content.',
      rationale: 'Administrative duties appear in the brief and need their own access rules.',
    },
  },
  {
    pattern: /notif|email|alert|reminder|sms/,
    suggestion: {
      kind: 'feature',
      title: 'Notification preferences',
      description:
        'Per-user notification settings with channel choices and opt-out handling.',
      rationale:
        'Notifications touch privacy and deliverability; explicit preferences reduce support load.',
    },
  },
  {
    pattern: /search|filter|browse|discover/,
    suggestion: {
      kind: 'feature',
      title: 'Search and filtering',
      description:
        'Keyword search with persistent filters, empty-state guidance and result ranking rules.',
      rationale: 'The brief implies discovery of records; search behaviour needs acceptance criteria.',
    },
  },
  {
    pattern: /report|export|pdf|csv|analytics|dashboard/,
    suggestion: {
      kind: 'feature',
      title: 'Reporting and exports',
      description:
        'Generated reports available on screen with downloadable PDF and CSV formats.',
      rationale: 'Reporting is referenced in the brief and implies data aggregation requirements.',
    },
  },
  {
    pattern: /mobile|responsive|ios|android|tablet/,
    suggestion: {
      kind: 'feature',
      title: 'Responsive mobile experience',
      description:
        'Core journeys remain usable on small screens with touch-friendly controls.',
      rationale: 'Mobile access is implied; responsive behaviour needs its own acceptance criteria.',
    },
  },
  {
    pattern: /ai|machine learning|recommend|assistant|generate/,
    suggestion: {
      kind: 'feature',
      title: 'Human review for generated content',
      description:
        'Generated suggestions are labelled as proposals and require explicit human approval before they take effect.',
      rationale:
        'Generated output is unreliable unless a human approval step and provenance are explicit.',
    },
  },
  {
    pattern: /integrat|api|webhook|third-party|external/,
    suggestion: {
      kind: 'risk',
      title: 'External integration availability',
      description:
        'Third-party API downtime, rate limits and schema changes can block core flows.',
      rationale: 'Integrations are named in the brief and are outside the team’s direct control.',
    },
  },
  {
    pattern: /health|medical|patient|finance|bank|personal data/,
    suggestion: {
      kind: 'risk',
      title: 'Regulatory and data-protection exposure',
      description:
        'Sensitive data may trigger legal obligations around storage, access and deletion.',
      rationale: 'The domain suggests regulated data; obligations must be confirmed early.',
    },
  },
]

const VAGUE_TERMS = [
  'fast',
  'scalable',
  'user-friendly',
  'secure',
  'modern',
  'robust',
  'seamless',
  'soon',
  'many',
  'various',
  'etc',
]

function isDuplicate(question: string, ctx: AnalysisContext): boolean {
  const target = normalize(question)
  return (
    ctx.answered.some((entry) => normalize(entry.question) === target) ||
    ctx.answered.some((entry) => normalize(entry.answer).includes(target.slice(0, 24)))
  )
}

function detectAmbiguities(ctx: AnalysisContext): string[] {
  const text = [
    ctx.project.description,
    ctx.project.objectives,
    ctx.project.expectedOutcomes,
    ctx.project.constraints,
  ].join(' ')
  const lower = normalize(text)
  return VAGUE_TERMS.filter((term) =>
    new RegExp(`\\b${term}\\b`).test(lower),
  ).map(
    (term) =>
      `“${term}” appears in the brief without a measurable definition — replace it with a target and a test.`,
  )
}

function detectAssumptions(ctx: AnalysisContext): string[] {
  const assumptions: string[] = []
  const blob = blobOf(ctx)

  if (!ctx.project.techPreferences.trim()) {
    assumptions.push(
      'No technology preference was provided; the platform assumes a modern web application delivered over HTTPS.',
    )
  }
  if (!/budget|timeline|deadline/.test(blob)) {
    assumptions.push(
      'Delivery timeline and budget are not yet fixed; scope is expected to be phased.',
    )
  }
  if (!/auth|login|sign in|password/.test(blob)) {
    assumptions.push(
      'User accounts will be identified by email address unless another identity provider is confirmed.',
    )
  }
  if (!ctx.project.targetAudience.trim()) {
    assumptions.push(
      'The target audience is not documented, so requirements are written for a general end user.',
    )
  }
  return assumptions
}

export const heuristicProvider: AIProvider = {
  id: 'heuristic',
  label: 'Built-in requirements analyst',
  async analyze(context: AnalysisContext): Promise<DiscoveryAnalysis> {
    const blob = blobOf(context)

    const questions: DiscoveryQuestionDraft[] = QUESTION_RULES.filter(
      (rule) => rule.applies(context, blob) && !isDuplicate(rule.question, context),
    )
      .slice(0, 7)
      .map((rule) => ({
        category: rule.category,
        question: rule.question,
        rationale: rule.rationale,
      }))

    const existingTitles = new Set(
      context.existingRequirements.map((title) => normalize(title)),
    )
    const suggestions: SuggestionDraft[] = []
    for (const rule of SUGGESTION_RULES) {
      if (!rule.pattern.test(blob)) continue
      if (existingTitles.has(normalize(rule.suggestion.title))) continue
      suggestions.push(rule.suggestion)
    }

    const ambiguities = detectAmbiguities(context)
    const assumptions = detectAssumptions(context)

    const summaryParts = [
      `Analysed “${context.project.name}” against the discovery checklist.`,
      `${questions.length} clarification question${questions.length === 1 ? '' : 's'} remain open.`,
      `${suggestions.length} unconfirmed suggestion${suggestions.length === 1 ? '' : 's'} were identified.`,
    ]
    if (ambiguities.length) {
      summaryParts.push(`${ambiguities.length} ambiguous term${ambiguities.length === 1 ? '' : 's'} detected.`)
    }

    return { summary: summaryParts.join(' '), questions, suggestions, assumptions, ambiguities }
  },
}
