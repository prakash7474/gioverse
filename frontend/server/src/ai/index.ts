import { config } from '../config.js'
import { heuristicProvider } from './heuristic.js'
import { openAIProvider } from './openai.js'
import type { AIProvider, AnalysisContext, DiscoveryAnalysis } from './types.js'

export function providerName(): string {
  if (config.ai.provider === 'heuristic') return heuristicProvider.id
  if (config.ai.provider === 'openai') return config.ai.apiKey ? openAIProvider.id : heuristicProvider.id
  return config.ai.apiKey ? openAIProvider.id : heuristicProvider.id
}

/**
 * Runs the configured provider and falls back to the built-in analyst when it
 * is unavailable or returns unusable output. Callers always get a result plus
 * the id of the provider that actually produced it.
 */
export async function analyzeProject(
  context: AnalysisContext,
): Promise<{ analysis: DiscoveryAnalysis; provider: string }> {
  if (providerName() === openAIProvider.id) {
    const result = await openAIProvider.analyze(context)
    if (result) return { analysis: result, provider: openAIProvider.id }
  }
  const analysis = (await heuristicProvider.analyze(context)) as DiscoveryAnalysis
  return { analysis, provider: heuristicProvider.id }
}

export type { AIProvider, AnalysisContext, DiscoveryAnalysis }
