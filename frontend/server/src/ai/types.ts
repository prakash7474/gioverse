export interface DiscoveryQuestionDraft {
  category: string
  question: string
  rationale: string
}

export type SuggestionKind = 'feature' | 'risk' | 'assumption' | 'ambiguity'

export interface SuggestionDraft {
  kind: SuggestionKind
  title: string
  description: string
  rationale: string
}

export interface DiscoveryAnalysis {
  summary: string
  questions: DiscoveryQuestionDraft[]
  suggestions: SuggestionDraft[]
  assumptions: string[]
  ambiguities: string[]
}

export interface ProjectContext {
  name: string
  description: string
  problemStatement: string
  targetAudience: string
  objectives: string
  expectedOutcomes: string
  techPreferences: string
  constraints: string
}

export interface AnsweredQuestion {
  question: string
  answer: string
}

export interface AnalysisContext {
  project: ProjectContext
  answered: AnsweredQuestion[]
  existingRequirements: string[]
  existingRoles: string[]
}

export interface AIProvider {
  id: string
  label: string
  /** Returns null when the provider is unavailable or returned unusable output. */
  analyze(context: AnalysisContext): Promise<DiscoveryAnalysis | null>
}
