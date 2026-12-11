import type { Dataset } from '@/types'
import { api, USE_MOCK } from './client'
import * as mock from './mock/store'

export interface MapConfig {
  id: string
  projectId: string
  center: [number, number]
  zoom: number
  baseMap: string
  layers: { id: string; datasetId: string | null; visible: boolean; opacity: number }[]
}

/**
 * Map configuration served by GET /api/maps/{id}. The mock returns the
 * sample layer stack used by the interactive map workspace.
 */
export async function getMapConfig(id: string): Promise<MapConfig | undefined> {
  if (USE_MOCK) {
    const projects = await mock.listProjects()
    const project = projects.find((p) => p.id === id) ?? projects[0]
    const datasets = await mock.listDatasets(project?.id)
    return {
      id,
      projectId: project?.id ?? '',
      center: project?.center ?? [78.2, 11.1],
      zoom: project?.zoom ?? 6.4,
      baseMap: 'light',
      layers: datasets.map((dataset: Dataset) => ({
        id: dataset.id,
        datasetId: dataset.layerId,
        visible: true,
        opacity: 1,
      })),
    }
  }
  return api.get<MapConfig>(`/maps/${id}`)
}
