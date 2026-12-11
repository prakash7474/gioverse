import type { AnalysisResult, Report } from '@/types'
import { api, USE_MOCK } from './client'
import * as mock from './mock/store'

export async function listAnalyses(projectId?: string): Promise<AnalysisResult[]> {
  if (USE_MOCK) return mock.listAnalyses(projectId)
  const qs = projectId ? `?project_id=${projectId}` : ''
  return api.get<AnalysisResult[]>(`/analysis${qs}`)
}

export async function getAnalysis(id: string): Promise<AnalysisResult | undefined> {
  if (USE_MOCK) return mock.getAnalysis(id)
  return api.get<AnalysisResult>(`/analysis/${id}`)
}

export interface AnalysisResults {
  stats: AnalysisResult['stats']
  chartCategories: AnalysisResult['chartCategories']
  chartSeries: AnalysisResult['chartSeries']
  rows: AnalysisResult['rows']
  outputs: AnalysisResult['outputs']
}

export async function getAnalysisResults(id: string): Promise<AnalysisResults | undefined> {
  if (USE_MOCK) {
    const analysis = await mock.getAnalysis(id)
    if (!analysis) return undefined
    return {
      stats: analysis.stats,
      chartCategories: analysis.chartCategories,
      chartSeries: analysis.chartSeries,
      rows: analysis.rows,
      outputs: analysis.outputs,
    }
  }
  return api.get<AnalysisResults>(`/analysis/${id}/results`)
}

export async function deleteAnalysis(id: string): Promise<void> {
  if (USE_MOCK) return mock.deleteAnalysis(id)
  await api.delete(`/analysis/${id}`)
}

export async function listReports(projectId?: string): Promise<Report[]> {
  if (USE_MOCK) return mock.listReports(projectId)
  const qs = projectId ? `?project_id=${projectId}` : ''
  return api.get<Report[]>(`/reports${qs}`)
}

export async function generateReport(input: {
  projectId: string
  analysisId: string
  title: string
}): Promise<Report> {
  if (USE_MOCK) return mock.generateReport(input)
  return api.post<Report>('/reports', input)
}

export async function getReport(id: string): Promise<Report | undefined> {
  if (USE_MOCK) return (await mock.listReports()).find((r) => r.id === id)
  return api.get<Report>(`/reports/${id}`)
}
