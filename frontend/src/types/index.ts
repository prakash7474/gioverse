export type ID = string

export type ThemeMode = 'light' | 'dark'

export type ProjectStatus = 'active' | 'archived'

export interface Project {
  id: ID
  name: string
  description: string
  status: ProjectStatus
  createdAt: string
  updatedAt: string
  datasetCount: number
  analysisCount: number
  reportCount: number
  center: [number, number]
  zoom: number
}

export type DatasetKind =
  | 'vector'
  | 'raster'
  | 'tabular'
  | 'track'
  | 'image'

export type DatasetFormat =
  | 'shapefile'
  | 'geojson'
  | 'csv'
  | 'geotiff'
  | 'gpkg'
  | 'kml'
  | 'zip'
  | 'jpeg'
  | 'png'

export type DatasetStatus = 'ready' | 'uploading' | 'processing' | 'failed'

export interface DatasetCoverage {
  bbox: [number, number, number, number]
  label: string
}

export interface DatasetField {
  name: string
  type: 'string' | 'number' | 'date' | 'geometry' | 'boolean'
  sample: string
}

export interface Dataset {
  id: ID
  projectId: ID
  name: string
  format: DatasetFormat
  kind: DatasetKind
  status: DatasetStatus
  sizeBytes: number
  uploadedAt: string
  crs: string
  geometryType: string | null
  featureCount: number | null
  bbox: [number, number, number, number] | null
  coverageLabel: string | null
  fields: DatasetField[]
  progress?: number
  error?: string
  layerId: string | null
  description?: string
}

export type JobStatus = 'queued' | 'running' | 'completed' | 'failed'

export interface ProcessingJob {
  id: ID
  name: string
  status: JobStatus
  progress: number
  startedAt: string
  detail: string
  analysisId?: ID
}

export type WorkflowStepStatus = 'pending' | 'running' | 'done' | 'failed' | 'skipped'

export interface WorkflowStep {
  id: string
  title: string
  detail: string
  status: WorkflowStepStatus
}

export interface Workflow {
  id: ID
  title: string
  summary: string
  intent: string
  steps: WorkflowStep[]
  requiredDatasets: string[]
  warnings: string[]
  estimatedSeconds: number
}

export type ChatRole = 'user' | 'assistant'

export interface ChatAttachment {
  datasetId: ID
  name: string
}

export interface ChatMessage {
  id: ID
  role: ChatRole
  content: string
  createdAt: string
  workflow?: Workflow
  analysisId?: ID
  disclaimer?: string
}

export type AnalysisStatus = 'queued' | 'running' | 'completed' | 'failed'

export interface AnalysisStat {
  key: string
  label: string
  value: string
  delta?: string
}

export interface AnalysisCategory {
  name: string
  value: number
}

export interface AnalysisSeries {
  name: string
  value: number
}

export interface FeatureRow {
  id: ID
  attributes: Record<string, string | number>
}

export interface AnalysisResult {
  id: ID
  projectId: ID
  title: string
  description: string
  status: AnalysisStatus
  createdAt: string
  completedAt: string | null
  progress: number
  workflowSteps: WorkflowStep[]
  stats: AnalysisStat[]
  chartCategories: AnalysisCategory[]
  chartSeries: AnalysisSeries[]
  rows: FeatureRow[]
  methodology: string[]
  datasetsUsed: { id: ID; name: string; format: DatasetFormat }[]
  outputs: { name: string; format: string; sizeBytes: number }[]
  error?: string
  disclaimer: string
  mapLayerId?: string
}

export type ReportFormat = 'pdf' | 'csv' | 'geojson' | 'geotiff'

export interface Report {
  id: ID
  projectId: ID
  analysisId: ID
  title: string
  createdAt: string
  status: 'ready' | 'generating' | 'failed'
  pages: number
  formats: ReportFormat[]
}

export type SatelliteMission =
  | 'sentinel-2'
  | 'sentinel-1'
  | 'landsat-9'
  | 'landsat-8'
  | 'modis'
  | 'planet-scope'

export interface SatelliteScene {
  id: ID
  mission: SatelliteMission
  title: string
  acquiredAt: string
  cloudCover: number
  coverageLabel: string
  resolutionM: number
}

export type SatelliteIndex = 'ndvi' | 'ndwi' | 'ndbi' | 'change'

export interface SatelliteSearchQuery {
  mission: SatelliteMission | 'any'
  bbox: [number, number, number, number]
  fromDate: string
  toDate: string
  maxCloud: number
}

export interface NotificationItem {
  id: ID
  title: string
  detail: string
  createdAt: string
  read: boolean
  tone: 'info' | 'success' | 'warning' | 'danger'
}
