# 09 — Traceability Matrix (Deliverable 18) & Architecture Decision Records (Deliverable 19)

## 9.1 Traceability: reconstructed requirement → resource/entity → endpoints

FR ids are **reconstructed** from the committed frontend (types + services + mock behaviour) because no Phase 1 document exists in repo (G-01/U-01). "Evidence" = where in the frontend the behaviour is observable. Coverage here proves *internal* completeness against the reconstruction, not against the missing Phase 1 doc.

| FR | Reconstructed requirement | Evidence (frontend) | Resource(s) / Entity | Endpoints | Perm | Status |
|---|---|---|---|---|---|---|
| FR-01 | Register & verify account | implicit (token in client.ts; Settings profile) | User, verification token | A1, A8, A9, A2 | public/self | ✓ designed (new — no FR evidence of flow; G-02) |
| FR-02 | Login / session / logout | `client.ts` Bearer `gioverse.token` | Session (refresh family) | A2–A5 | self | ✓ (mechanism changed ADR-003) |
| FR-03 | Password reset | none in mock | User | A6, A7 | public | ✓ new (required by brief §7) |
| FR-04 | Create/list/get/update projects | `services/projects.ts`, `types.Project` | Project | P1–P4 | member+ | ✓ |
| FR-05 | Archive/delete project lifecycle | `ProjectStatus active\|archived` only; no delete service | Project | P5–P7 | owner | ✓ extended (G-11) |
| FR-06 | Project membership & roles | none (single implicit user) | ProjectMember, User | P8–P11, A10–A15 | owner/admin | ✓ new (G-08) |
| FR-07 | Upload dataset (progress) with format detection | `uploadDataset`, XHR progress in `client.ts`, EXTENSION_MAP | DatasetUpload → Dataset | D3–D6 | member+ | ✓ redesigned (G-05) |
| FR-08 | List/get/delete datasets; metadata (crs/bbox/fields) | `types.Dataset`, `DatasetTable/DetailDialog` | Dataset, DatasetField | D1, D2, D8–D11 | viewer+/member+ | ✓ |
| FR-09 | Assistant chat per project; history | `getChatHistory`, `ChatMessage` | Conversation, ChatMessage | C1–C6 | viewer read/member send | ✓ |
| FR-10 | Natural-language → proposed workflow (preview, warnings) | `sendAssistantQuery`, `buildWorkflow`, `WorkflowPreview` | ChatMessage.workflow (Workflow) | C5 (+C7 dismiss) | member+ | ✓ corrected (G-07) |
| FR-11 | Execute approved workflow → async analysis | `executeWorkflow`, `AnalysisPage` polling | Analysis, Job, WorkflowStep | N2, N3, N8, N9 | member+ | ✓ |
| FR-12 | Analysis results: stats/charts/rows/methodology/outputs | `AnalysisResult` type, `getAnalysisResults` | AnalysisResult, FeatureRow, OutputFile | N4–N7 | viewer+ | ✓ split (G-10) |
| FR-13 | Processing jobs progress list | `listJobs`, `JobStatusList` | Job | N11–N13 | viewer+ (scoped) | ✓ |
| FR-14 | Generate & download reports (pdf/csv/geojson/…) | `generateReport`, `ReportsPage` | Report | R1–R5 | member+ gen/viewer+ dl | ✓ |
| FR-15 | Map workspace config + layers | `getMapConfig` (broken), `MapWorkspacePage`, layer panel | MapConfiguration, Layer | M1–M3 | viewer read/member patch | ✓ remodelled (G-04) |
| FR-16 | Satellite scene search (mission/bbox/dates/cloud) | `searchScenes`, `SatellitePage` | SceneSearch, SatelliteScene | S1–S3 | authenticated | ✓ (bbox honoured G-12) |
| FR-17 | Satellite spectral index computation | `runSatelliteIndex` | Analysis(satellite_index), Job | N2 (S4 note) | member+ | ✓ unified (G-06) |
| FR-18 | Notifications inbox + mark read | `listNotifications`, `markNotificationsRead`, Header | Notification | T1–T5 | self | ✓ per-user (G-08) |
| FR-19 | Dashboard aggregates (counts) | `DashboardPage`, Project counts | Project (counts read-model) | P2/P3 | viewer+ | ✓ computed RO (G-09) |
| FR-20 | Settings: profile + theme + token display | `SettingsPage` (mock-only, no API) | User.preferences | A10, A11 | self | ✓ (theme→preferences; token display REMOVED) |

Unnecessary/duplicate endpoints audit: legacy duplicates removed — `/assistant/query`+`/assistant/execute` collapsed into C5+N2; `/satellite/index` collapsed into N2; `/notifications/read` → T4; `/maps/{id}` → M1. Retained alias: `GET /datasets` (deprecated) for BC-3 migration only. No endpoint lacks an FR or a justified technical purpose (health/meta excepted: operational necessity, FR-N/A labelled).

## 9.2 ADRs

### ADR-001 URL versioning `/api/v1`
Chosen: URL prefix. Rejected: header (`Accept-Version`/`X-API-Version`) and media-type — worse caching, harder OpenAPI/tooling, invisible in access logs. Consequence: dev proxy `/api` → backend must mount `/v1` (Phase 4). Breaking changes ⇒ `/v2` + Sunset policy (`08` §8.1).

### ADR-002 Domain resources, not tables; MapConfiguration as real resource
RPC legacy routes (`/assistant/query`, `/satellite/index`) and table-shaped routes rejected. Map config modelled per-project (fixes broken `/maps/{id}`, G-04). Consequence: frontend service layer rewrite (BC list) — accepted, nothing in prod.

### ADR-003 JWT access (15m) + rotating HttpOnly refresh cookie with reuse detection
Rejected: long-lived token in localStorage (current client) — XSS theft, no revocation. Rejected: pure cookie session for all APIs — less suitable for non-browser/API clients and the existing Bearer client. Consequence: frontend must hold access token in memory only (Phase 5+ task); refresh/logout need CSRF header discipline.

### ADR-004 snake_case JSON, UUID ids, page-based pagination default + cursor for chat
Rejected: preserving mock camelCase/prefixed ids — inconsistency (`project_id` in, `projectId` out) and sequential-guessable ids. Consequence: BC-1/BC-2 frontend migration.

### ADR-005 202-async for all heavy compute; polling (no SSE/WS in v1)
Dataset processing, analyses, reports, satellite index. Rejected: synchronous long requests (timeout/proxy fragility, mock's fake-timer behaviour won't translate). Consequence: clients poll Job/Analysis/Report/Dataset; `Retry-After` hints; SSE candidate for Phase 4 (U-08).

### ADR-006 Single Job source of truth; satellite index is an Analysis; workflow executed by id
Fixes duplicated status (G-06) and client-tamperable workflow repost (G-07). Analysis/Report/Dataset expose domain status derived from their Job. Consequence: Job is read-only API; worker internals deferred to Phase 4.

### ADR-007 Standard error envelope + stable codes; 404-hides-cross-project
One envelope (`07` §7.2). Existence-hiding only for project scope. Consequence: frontend `ApiError` must map `error.code` (currently reads FastAPI-style `detail` — will break; migration noted BC).

### ADR-008 Upload session (init→PUT content→complete) over single multipart POST
Enables checksum/size pre-validation, resumable-organisation, async processing seam, clean 413/415 semantics. Rejected: keeping `POST /datasets/upload` — conflates transfer+processing (G-05), cannot validate before receiving GBs. Consequence: 3-call client flow; chunked/resumable upload explicitly deferred to Phase 4 (U-06).
