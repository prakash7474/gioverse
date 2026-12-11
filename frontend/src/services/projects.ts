import type { Dataset, Project } from '@/types'
import { api, USE_MOCK } from './client'
import * as mock from './mock/store'

export async function listProjects(): Promise<Project[]> {
  if (USE_MOCK) return mock.listProjects()
  return api.get<Project[]>('/projects')
}

export async function getProject(id: string): Promise<Project | undefined> {
  if (USE_MOCK) return mock.getProject(id)
  return api.get<Project>(`/projects/${id}`)
}

export async function createProject(input: {
  name: string
  description: string
}): Promise<Project> {
  if (USE_MOCK) return mock.createProject(input)
  return api.post<Project>('/projects', input)
}

export async function updateProject(
  id: string,
  patch: Partial<Pick<Project, 'name' | 'description'>>,
): Promise<Project> {
  if (USE_MOCK) return mock.updateProject(id, patch)
  return api.patch<Project>(`/projects/${id}`, patch)
}

export async function listDatasets(projectId?: string): Promise<Dataset[]> {
  if (USE_MOCK) return mock.listDatasets(projectId)
  const qs = projectId ? `?project_id=${projectId}` : ''
  return api.get<Dataset[]>(`/datasets${qs}`)
}

export async function getDataset(id: string): Promise<Dataset | undefined> {
  if (USE_MOCK) return mock.getDataset(id)
  return api.get<Dataset>(`/datasets/${id}`)
}

export async function uploadDataset(
  projectId: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<Dataset> {
  if (USE_MOCK) return mock.uploadDataset(projectId, file, onProgress)
  return api.upload<Dataset>('/datasets/upload', file, { project_id: projectId }, onProgress)
}

export async function deleteDataset(id: string): Promise<void> {
  if (USE_MOCK) return mock.deleteDataset(id)
  await api.delete(`/datasets/${id}`)
}
