import type {
  AnalysisResult,
  ChatMessage,
  Dataset,
  DatasetFormat,
  DatasetKind,
  NotificationItem,
  ProcessingJob,
  Project,
  Report,
  SatelliteIndex,
  SatelliteScene,
  SatelliteSearchQuery,
  Workflow,
  WorkflowStep,
} from '@/types'
import * as db from './data'

const clone = <T>(value: T): T => structuredClone(value)
const latency = (ms = 320) =>
  new Promise((resolve) => setTimeout(resolve, ms))

/* ---------------------------------- */
/* Mutable mock state                 */
/* ---------------------------------- */
let projects = clone(db.projects)
let datasets = clone(db.datasets)
let analyses = clone(db.analyses)
let reports = clone(db.reports)
let jobs = clone(db.jobs)
let notifications = clone(db.notifications)
let chat = clone(db.chatHistory)

let idCounter = 100
const nextId = (prefix: string) => `${prefix}_${++idCounter}`

/* ---------------------------------- */
/* Analysis progress simulation       */
/* ---------------------------------- */
let ticker: ReturnType<typeof setInterval> | null = null

function ensureTicker() {
  if (ticker) return
  ticker = setInterval(() => {
    let active = false
    for (const analysis of analyses) {
      if (analysis.status !== 'running') continue
      active = true
      analysis.progress = Math.min(100, analysis.progress + 4)
      const steps = analysis.workflowSteps
      const doneCount = Math.min(
        steps.length,
        Math.floor((analysis.progress / 100) * steps.length) + 1,
      )
      steps.forEach((step, i) => {
        if (i < doneCount - 1) step.status = 'done'
        else if (i === doneCount - 1) step.status = 'running'
        else step.status = 'pending'
      })
      if (analysis.progress >= 100) {
        analysis.status = 'completed'
        analysis.completedAt = db.now()
        steps.forEach((s) => (s.status = 'done'))
        applySampleResults(analysis)
        notifications = [
          {
            id: nextId('ntf'),
            title: 'Analysis completed',
            detail: `${analysis.title} finished successfully.`,
            createdAt: db.now(),
            read: false,
            tone: 'success',
          },
          ...notifications,
        ]
      }
    }
    if (!active && ticker) {
      clearInterval(ticker)
      ticker = null
    }
  }, 1400)
}

/**
 * Fills a completed analysis with clearly labelled sample figures.
 * These are NEVER presented as backend output — every result carries a
 * `disclaimer` that marks it as sample data.
 */
function applySampleResults(analysis: AnalysisResult) {
  analysis.disclaimer =
    'Sample data — figures below are illustrative placeholders until the FastAPI backend returns real results.'
  if (analysis.stats.length > 0) return

  analysis.stats = [
    { key: 'features', label: 'Features affected', value: '1,284' },
    { key: 'area', label: 'Area affected', value: '9,470 km²' },
    { key: 'share', label: 'Share of study area', value: '12.6%' },
    { key: 'regions', label: 'Regions impacted', value: '17' },
  ]
  analysis.chartCategories = [
    { name: 'Dharmapuri', value: 84 },
    { name: 'Krishnagiri', value: 71 },
    { name: 'Erode', value: 63 },
    { name: 'Salem', value: 58 },
    { name: 'Nilgiris', value: 41 },
    { name: 'Coimbatore', value: 37 },
  ]
  analysis.chartSeries = [
    { name: 'Vegetation loss', value: 354 },
    { name: 'Stable vegetation', value: 930 },
  ]
  analysis.rows = [
    { id: 'fr1', attributes: { district: 'Dharmapuri', area_km2: 412, share_pct: 18.4, severity: 'High' } },
    { id: 'fr2', attributes: { district: 'Krishnagiri', area_km2: 366, share_pct: 15.9, severity: 'High' } },
    { id: 'fr3', attributes: { district: 'Erode', area_km2: 298, share_pct: 12.1, severity: 'Moderate' } },
    { id: 'fr4', attributes: { district: 'Salem', area_km2: 271, share_pct: 10.7, severity: 'Moderate' } },
    { id: 'fr5', attributes: { district: 'Nilgiris', area_km2: 184, share_pct: 9.2, severity: 'Moderate' } },
    { id: 'fr6', attributes: { district: 'Coimbatore', area_km2: 152, share_pct: 6.8, severity: 'Low' } },
  ]
  analysis.outputs = [
    { name: 'affected_districts', format: 'GeoJSON', sizeBytes: 128_000 },
    { name: 'zonal_statistics', format: 'CSV', sizeBytes: 9_400 },
    { name: 'analysis_report', format: 'PDF', sizeBytes: 1_140_000 },
  ]
}

/* ---------------------------------- */
/* Format inference                  */
/* ---------------------------------- */
const EXTENSION_MAP: Record<string, { format: DatasetFormat; kind: DatasetKind }> = {
  shp: { format: 'shapefile', kind: 'vector' },
  zip: { format: 'zip', kind: 'vector' },
  geojson: { format: 'geojson', kind: 'vector' },
  json: { format: 'geojson', kind: 'vector' },
  csv: { format: 'csv', kind: 'tabular' },
  tif: { format: 'geotiff', kind: 'raster' },
  tiff: { format: 'geotiff', kind: 'raster' },
  gpkg: { format: 'gpkg', kind: 'vector' },
  kml: { format: 'kml', kind: 'vector' },
  jpg: { format: 'jpeg', kind: 'image' },
  jpeg: { format: 'jpeg', kind: 'image' },
  png: { format: 'png', kind: 'image' },
}

const SUPPORTED = new Set(Object.keys(EXTENSION_MAP))

function detectFormat(filename: string): {
  format: DatasetFormat
  kind: DatasetKind
} | null {
  const ext = filename.split('.').pop()?.toLowerCase() ?? ''
  return SUPPORTED.has(ext) ? EXTENSION_MAP[ext] : null
}

const KIND_LABEL: Record<DatasetKind, string> = {
  vector: 'Vector layer',
  raster: 'Raster dataset',
  tabular: 'Tabular coordinates',
  track: 'GPS track',
  image: 'Georeferenced image',
}

export const kindLabel = (kind: DatasetKind) => KIND_LABEL[kind]

/* ---------------------------------- */
/* Projects                           */
/* ---------------------------------- */
export async function listProjects(): Promise<Project[]> {
  await latency()
  return clone(projects)
}

export async function getProject(id: string): Promise<Project | undefined> {
  await latency(220)
  return clone(projects.find((p) => p.id === id))
}

export async function createProject(input: {
  name: string
  description: string
}): Promise<Project> {
  await latency(500)
  const project: Project = {
    id: nextId('prj'),
    name: input.name,
    description: input.description,
    status: 'active',
    createdAt: db.now(),
    updatedAt: db.now(),
    datasetCount: 0,
    analysisCount: 0,
    reportCount: 0,
    center: [78.2, 11.1],
    zoom: 6,
  }
  projects = [project, ...projects]
  return clone(project)
}

export async function updateProject(
  id: string,
  patch: Partial<Pick<Project, 'name' | 'description'>>,
): Promise<Project> {
  await latency(300)
  const project = projects.find((p) => p.id === id)
  if (!project) throw new Error('Project not found')
  Object.assign(project, patch, { updatedAt: db.now() })
  return clone(project)
}

/* ---------------------------------- */
/* Datasets                           */
/* ---------------------------------- */
export async function listDatasets(projectId?: string): Promise<Dataset[]> {
  await latency(260)
  const list = projectId ? datasets.filter((d) => d.projectId === projectId) : datasets
  return clone(list)
}

export async function getDataset(id: string): Promise<Dataset | undefined> {
  await latency(160)
  return clone(datasets.find((d) => d.id === id))
}

export async function uploadDataset(
  projectId: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<Dataset> {
  const detected = detectFormat(file.name)
  await latency(200)

  if (!detected) {
    throw new Error(
      `Unsupported file format ".${file.name.split('.').pop()}". Supported: shapefile (.shp, .zip), GeoJSON, CSV, GeoTIFF, GPKG, KML, JPEG, PNG.`,
    )
  }

  const id = nextId('ds')
  const record: Dataset = {
    id,
    projectId,
    name: file.name.replace(/\.[^.]+$/, ''),
    format: detected.format,
    kind: detected.kind,
    status: 'uploading',
    sizeBytes: file.size,
    uploadedAt: db.now(),
    crs: 'EPSG:4326',
    geometryType:
      detected.kind === 'vector'
        ? 'Polygon'
        : detected.kind === 'tabular'
          ? 'Point'
          : detected.kind === 'track'
            ? 'LineString'
            : null,
    featureCount:
      detected.kind === 'vector' || detected.kind === 'tabular'
        ? Math.max(1, Math.round(file.size / 12_000))
        : null,
    bbox: [76.0, 8.08, 80.35, 13.55],
    coverageLabel: 'Detected from file extent',
    layerId: detected.kind === 'raster' || detected.kind === 'vector' ? id : null,
    fields:
      detected.kind === 'tabular'
        ? [
            { name: 'lat', type: 'number', sample: '13.08' },
            { name: 'lon', type: 'number', sample: '80.27' },
          ]
        : [],
    progress: 0,
    description: `Uploaded ${file.name}`,
  }
  datasets = [record, ...datasets]

  for (let p = 5; p <= 100; p += 5) {
    await latency(60)
    record.progress = p
    onProgress?.(p)
    if (p === 45) record.status = 'processing'
  }

  record.status = 'ready'
  record.progress = 100
  record.uploadedAt = db.now()

  const project = projects.find((p) => p.id === projectId)
  if (project) {
    project.datasetCount += 1
    project.updatedAt = db.now()
  }

  return clone(record)
}

export async function deleteDataset(id: string): Promise<void> {
  await latency(260)
  const target = datasets.find((d) => d.id === id)
  datasets = datasets.filter((d) => d.id !== id)
  if (target) {
    const project = projects.find((p) => p.id === target.projectId)
    if (project) project.datasetCount = Math.max(0, project.datasetCount - 1)
  }
}

/* ---------------------------------- */
/* Jobs & notifications               */
/* ---------------------------------- */
export async function listJobs(): Promise<ProcessingJob[]> {
  await latency(200)
  return clone(jobs)
}

export async function listNotifications(): Promise<NotificationItem[]> {
  await latency(160)
  return clone(notifications)
}

export async function markNotificationsRead(): Promise<void> {
  await latency(120)
  notifications = notifications.map((n) => ({ ...n, read: true }))
}

/* ---------------------------------- */
/* Assistant                          */
/* ---------------------------------- */
function buildWorkflow(query: string, projectDatasets: Dataset[]): Workflow {
  const q = query.toLowerCase()
  const names = projectDatasets.map((d) => d.name)

  const pick = (...needles: string[]) =>
    projectDatasets.find((d) => needles.some((n) => d.name.toLowerCase().includes(n)))

  let intent = 'Spatial query'
  let steps: WorkflowStep[] = []
  let title = 'Spatial analysis'
  let summary = 'Interpret the request, validate inputs and produce a mapped result.'
  const warnings: string[] = []
  const required: string[] = []

  if (/vegetation|ndvi|deforest|land cover|change/.test(q)) {
    intent = 'Change detection (NDVI) + zonal aggregation'
    title = 'Vegetation change screening'
    summary =
      'Compare NDVI composites, threshold the change, aggregate to administrative units and publish an affected-area map.'
    const raster = projectDatasets.find((d) => d.kind === 'raster')
    const zones = projectDatasets.find((d) => d.geometryType === 'Polygon')
    if (raster) required.push(raster.name)
    else warnings.push('No raster dataset found — an NDVI source must be selected from the catalog.')
    if (zones) required.push(zones.name)
    steps = [
      { id: 's1', title: 'Identify vegetation datasets', detail: raster ? `Use ${raster.name} as the primary raster.` : 'Request NDVI composites from the backend catalog.', status: 'pending' },
      { id: 's2', title: 'Validate coordinate systems', detail: 'Reproject inputs to a common metric CRS if needed.', status: 'pending' },
      { id: 's3', title: 'Compute index difference', detail: 'Derive the temporal difference and threshold loss pixels.', status: 'pending' },
      { id: 's4', title: 'Aggregate by zone', detail: zones ? `Zonal statistics over ${zones.name}.` : 'Aggregate to the project boundary.', status: 'pending' },
      { id: 's5', title: 'Classify affected areas', detail: 'Rank zones by affected share and severity class.', status: 'pending' },
      { id: 's6', title: 'Generate map and results', detail: 'Publish the result layer, chart and summary table.', status: 'pending' },
    ]
  } else if (/hospital|clinic|proximity|within|near|buffer|distance/.test(q)) {
    intent = 'Proximity analysis (buffer + intersection)'
    title = 'Proximity analysis'
    summary =
      'Buffer the reference features, intersect them with the target dataset and report matched features on the map.'
    const points =
      pick('hospital', 'clinic', 'school', 'poi') ??
      projectDatasets.find((d) => d.geometryType === 'Point')
    const lines =
      pick('river', 'road', 'drain', 'rail') ??
      projectDatasets.find((d) => d.geometryType === 'LineString')
    if (points) required.push(points.name)
    if (lines) required.push(lines.name)
    if (!points || !lines) {
      warnings.push(
        'One of the two required layers could not be matched — review the dataset selection before executing.',
      )
    }
    const distance = q.match(/(\d+(?:\.\d+)?)\s*(km|kilomet|kilometer)/)?.[1] ?? '5'
    steps = [
      { id: 's1', title: 'Identify target dataset', detail: points ? `Use ${points.name}.` : 'Select the point dataset.', status: 'pending' },
      { id: 's2', title: 'Identify reference dataset', detail: lines ? `Use ${lines.name}.` : 'Select the line dataset.', status: 'pending' },
      { id: 's3', title: 'Validate coordinate systems', detail: 'Confirm both layers share a CRS; reproject to metric CRS for distance work.', status: 'pending' },
      { id: 's4', title: `Generate ${distance} km buffers`, detail: `Buffer reference features by ${distance},000 m.`, status: 'pending' },
      { id: 's5', title: 'Perform spatial intersection', detail: 'Select target features intersecting the dissolved buffer.', status: 'pending' },
      { id: 's6', title: 'Generate map and results', detail: 'Publish matched features, statistics and an attribute table.', status: 'pending' },
    ]
  } else if (/intersect|overlap|within|contain|clip/.test(q)) {
    intent = 'Overlay analysis (intersection)'
    title = 'Overlay analysis'
    summary = 'Intersect two vector layers and report the resulting features and their attributes.'
    const a = projectDatasets.find((d) => d.kind === 'vector')
    if (a) required.push(a.name)
    steps = [
      { id: 's1', title: 'Identify input layers', detail: a ? `Primary layer: ${a.name}.` : 'Select two vector layers.', status: 'pending' },
      { id: 's2', title: 'Validate geometry and CRS', detail: 'Check for invalid rings and mismatched CRS.', status: 'pending' },
      { id: 's3', title: 'Run intersection', detail: 'Compute the pairwise intersection geometry.', status: 'pending' },
      { id: 's4', title: 'Aggregate attributes', detail: 'Carry attributes from both inputs into the output.', status: 'pending' },
      { id: 's5', title: 'Generate map and results', detail: 'Publish the output layer and summary table.', status: 'pending' },
    ]
  } else if (/ndwi|water|flood|inundat/.test(q)) {
    intent = 'Water index mapping'
    title = 'Open water detection'
    summary = 'Compute a water index, threshold open water and compare extents between dates.'
    steps = [
      { id: 's1', title: 'Select imagery', detail: 'Choose cloud-free scenes for both dates.', status: 'pending' },
      { id: 's2', title: 'Mask clouds', detail: 'Apply cloud and shadow mask.', status: 'pending' },
      { id: 's3', title: 'Compute water index', detail: 'NDWI = (Green − NIR) / (Green + NIR).', status: 'pending' },
      { id: 's4', title: 'Threshold and vectorise', detail: 'Extract open-water polygons.', status: 'pending' },
      { id: 's5', title: 'Compare extents', detail: 'Report gain/loss between the two dates.', status: 'pending' },
      { id: 's6', title: 'Generate map and results', detail: 'Publish water extent layers and statistics.', status: 'pending' },
    ]
  } else {
    steps = [
      { id: 's1', title: 'Resolve datasets', detail: `Match request against ${projectDatasets.length} project datasets.`, status: 'pending' },
      { id: 's2', title: 'Validate coordinate systems', detail: 'Check CRS consistency across inputs.', status: 'pending' },
      { id: 's3', title: 'Plan spatial operation', detail: 'Choose the geoprocessing steps for this request.', status: 'pending' },
      { id: 's4', title: 'Execute on backend', detail: 'Run the workflow through the FastAPI analysis service.', status: 'pending' },
      { id: 's5', title: 'Generate map and results', detail: 'Publish layers, statistics and outputs.', status: 'pending' },
    ]
    if (names.length === 0) {
      warnings.push('This project has no uploaded datasets — upload data before executing a workflow.')
    }
  }

  if (projectDatasets.length === 0 && warnings.length === 0) {
    warnings.push('No datasets are available for this project.')
  }

  return {
    id: nextId('wf'),
    title,
    summary,
    intent,
    steps,
    requiredDatasets: required,
    warnings,
    estimatedSeconds: 45 + steps.length * 30,
  }
}

export async function sendAssistantQuery(
  projectId: string,
  content: string,
  datasetIds: string[],
): Promise<ChatMessage> {
  await latency(900)
  const userMessage: ChatMessage = {
    id: nextId('msg'),
    role: 'user',
    content,
    createdAt: db.now(),
  }
  chat = [...chat, userMessage]

  const projectDatasets = datasets.filter(
    (d) => d.projectId === projectId && (datasetIds.length === 0 || datasetIds.includes(d.id)),
  )
  const workflow = buildWorkflow(content, projectDatasets)

  const assistantMessage: ChatMessage = {
    id: nextId('msg'),
    role: 'assistant',
    content: describeWorkflow(content, workflow),
    createdAt: db.now(),
    disclaimer:
      'Sample interaction — review the proposed workflow below. Nothing runs until you press “Execute workflow”.',
    workflow,
  }
  chat = [...chat, assistantMessage]
  return clone(assistantMessage)
}

function describeWorkflow(query: string, workflow: Workflow): string {
  const q = query.toLowerCase()
  let opening: string
  if (/vegetation|ndvi|change/.test(q)) {
    opening =
      'I identified a vegetation-change analysis over your project datasets. I will compare the available raster composites, threshold the decline and aggregate the affected area to your zone layer.'
  } else if (/hospital|proximity|within|near|buffer/.test(q)) {
    opening =
      'I identified a proximity analysis involving your point and line datasets. The workflow buffers the reference features and intersects them with the target layer.'
  } else if (/water|ndwi|flood/.test(q)) {
    opening =
      'I identified a surface-water mapping workflow using your imagery and boundary datasets.'
  } else if (/intersect|overlay|clip/.test(q)) {
    opening = 'I identified an overlay analysis between two vector layers in this project.'
  } else {
    opening =
      'I translated your request into a spatial workflow using the datasets available in this project.'
  }

  const required =
    workflow.requiredDatasets.length > 0
      ? ` Datasets selected: ${workflow.requiredDatasets.join(', ')}.`
      : ' No matching datasets were found — you will need to select inputs before executing.'

  return `${opening}${required} Proposed steps: ${workflow.steps
    .map((s, i) => `${i + 1}. ${s.title}`)
    .join(', ')}.`
}

export async function getChatHistory(projectId: string): Promise<ChatMessage[]> {
  void projectId
  await latency(240)
  return clone(chat)
}

export async function executeWorkflow(
  projectId: string,
  workflow: Workflow,
): Promise<{ analysisId: string }> {
  await latency(600)
  const analysis: AnalysisResult = {
    id: nextId('an'),
    projectId,
    title: workflow.title,
    description: workflow.summary,
    status: 'running',
    createdAt: db.now(),
    completedAt: null,
    progress: 4,
    workflowSteps: workflow.steps.map((s) => ({ ...s, status: 'pending' })),
    stats: [],
    chartCategories: [],
    chartSeries: [],
    rows: [],
    methodology: [
      `Intent: ${workflow.intent}`,
      'Executed as an asynchronous job on the FastAPI analysis service.',
      'Inputs validated for CRS consistency before geoprocessing.',
    ],
    datasetsUsed: workflow.requiredDatasets.map((name) => {
      const match = datasets.find((d) => d.name === name)
      return match
        ? { id: match.id, name: match.name, format: match.format }
        : { id: 'unknown', name, format: 'geojson' as const }
    }),
    outputs: [],
    disclaimer:
      'Sample data — this mock execution produces illustrative figures until the backend is connected.',
    mapLayerId: 'analysis_result',
  }
  analyses = [analysis, ...analyses]

  jobs = [
    {
      id: nextId('job'),
      name: workflow.title,
      status: 'running',
      progress: 4,
      startedAt: db.now(),
      detail: 'Workflow dispatched to analysis worker',
      analysisId: analysis.id,
    },
    ...jobs,
  ]

  notifications = [
    {
      id: nextId('ntf'),
      title: 'Workflow started',
      detail: `${workflow.title} is now running.`,
      createdAt: db.now(),
      read: false,
      tone: 'info',
    },
    ...notifications,
  ]

  ensureTicker()
  return { analysisId: analysis.id }
}

/* ---------------------------------- */
/* Analyses                           */
/* ---------------------------------- */
export async function listAnalyses(projectId?: string): Promise<AnalysisResult[]> {
  await latency(260)
  const list = projectId ? analyses.filter((a) => a.projectId === projectId) : analyses
  return clone(list).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function getAnalysis(id: string): Promise<AnalysisResult | undefined> {
  await latency(220)
  const analysis = analyses.find((a) => a.id === id)
  if (analysis) ensureTicker()
  return clone(analysis)
}

export async function deleteAnalysis(id: string): Promise<void> {
  await latency(200)
  analyses = analyses.filter((a) => a.id !== id)
}

/* ---------------------------------- */
/* Reports                            */
/* ---------------------------------- */
export async function listReports(projectId?: string): Promise<Report[]> {
  await latency(240)
  const list = projectId ? reports.filter((r) => r.projectId === projectId) : reports
  return clone(list).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function generateReport(input: {
  projectId: string
  analysisId: string
  title: string
}): Promise<Report> {
  await latency(700)
  const report: Report = {
    id: nextId('rep'),
    projectId: input.projectId,
    analysisId: input.analysisId,
    title: input.title,
    createdAt: db.now(),
    status: 'generating',
    pages: 0,
    formats: ['pdf', 'csv', 'geojson'],
  }
  reports = [report, ...reports]

  setTimeout(() => {
    const target = reports.find((r) => r.id === report.id)
    if (target) {
      target.status = 'ready'
      target.pages = 6
    }
  }, 4000)

  return clone(report)
}

/* ---------------------------------- */
/* Satellite                          */
/* ---------------------------------- */
export async function searchScenes(query: SatelliteSearchQuery): Promise<SatelliteScene[]> {
  await latency(700)
  return clone(
    db.satelliteScenes.filter((scene) => {
      const missionOk =
        query.mission === 'any' || scene.mission === query.mission
      const cloudOk = scene.cloudCover <= query.maxCloud
      const dateOk =
        scene.acquiredAt >= query.fromDate && scene.acquiredAt <= query.toDate
      return missionOk && cloudOk && dateOk
    }),
  )
}

export async function runSatelliteIndex(input: {
  sceneIds: string[]
  index: SatelliteIndex
  bbox: [number, number, number, number]
}): Promise<{ jobId: string; index: SatelliteIndex; sceneCount: number }> {
  await latency(600)
  const job: ProcessingJob = {
    id: nextId('job'),
    name: `${input.index.toUpperCase()} computation · ${input.sceneIds.length} scene(s)`,
    status: 'running',
    progress: 8,
    startedAt: db.now(),
    detail: 'Queued on raster processing worker',
  }
  jobs = [job, ...jobs]

  let progress = 8
  const timer = setInterval(() => {
    progress += 12
    job.progress = Math.min(100, progress)
    if (progress >= 100) {
      job.status = 'completed'
      job.detail = 'Completed in 38 s'
      clearInterval(timer)
    }
  }, 900)

  return { jobId: job.id, index: input.index, sceneCount: input.sceneIds.length }
}
