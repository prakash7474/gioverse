import type { ChatMessage, ProcessingJob, NotificationItem } from '@/types'
import { api, USE_MOCK } from './client'
import * as mock from './mock/store'

export async function getChatHistory(projectId: string): Promise<ChatMessage[]> {
  if (USE_MOCK) return mock.getChatHistory(projectId)
  return api.get<ChatMessage[]>(`/assistant/history?project_id=${projectId}`)
}

export async function sendAssistantQuery(
  projectId: string,
  content: string,
  datasetIds: string[],
): Promise<ChatMessage> {
  if (USE_MOCK) return mock.sendAssistantQuery(projectId, content, datasetIds)
  return api.post<ChatMessage>('/assistant/query', {
    project_id: projectId,
    content,
    dataset_ids: datasetIds,
  })
}

export async function executeWorkflow(
  projectId: string,
  workflow: ChatMessage['workflow'],
): Promise<{ analysisId: string }> {
  if (!workflow) throw new Error('No workflow to execute')
  if (USE_MOCK) return mock.executeWorkflow(projectId, workflow)
  return api.post<{ analysisId: string }>('/assistant/execute', {
    project_id: projectId,
    workflow,
  })
}

export async function listJobs(): Promise<ProcessingJob[]> {
  if (USE_MOCK) return mock.listJobs()
  return api.get<ProcessingJob[]>('/jobs')
}

export async function listNotifications(): Promise<NotificationItem[]> {
  if (USE_MOCK) return mock.listNotifications()
  return api.get<NotificationItem[]>('/notifications')
}

export async function markNotificationsRead(): Promise<void> {
  if (USE_MOCK) return mock.markNotificationsRead()
  await api.post('/notifications/read')
}

export { suggestedQueries } from './mock/data'
