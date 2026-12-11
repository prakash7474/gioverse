import type { SatelliteIndex, SatelliteScene, SatelliteSearchQuery } from '@/types'
import { api, USE_MOCK } from './client'
import * as mock from './mock/store'

export async function searchScenes(
  query: SatelliteSearchQuery,
): Promise<SatelliteScene[]> {
  if (USE_MOCK) return mock.searchScenes(query)
  return api.post<SatelliteScene[]>('/satellite/search', query)
}

export async function runSatelliteIndex(input: {
  sceneIds: string[]
  index: SatelliteIndex
  bbox: [number, number, number, number]
}): Promise<{ jobId: string; index: SatelliteIndex; sceneCount: number }> {
  if (USE_MOCK) return mock.runSatelliteIndex(input)
  return api.post('/satellite/index', input)
}
