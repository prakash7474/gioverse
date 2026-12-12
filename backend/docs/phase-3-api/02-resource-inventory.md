# 02 — API Resource Inventory (Deliverable 2)

Base: `/api/v1`. All resources use opaque UUID string `id`, `created_at`, `updated_at` (ISO 8601 UTC) unless noted. "Owner" = ownership scope for authorization, not DB FK exposure.

| Resource | Type | Purpose | Owner/scope | Relationships | Lifecycle / states | Access summary |
|---|---|---|---|---|---|---|
| `User` | Standard (self-service) | Account + profile | Self; platform admin manages accounts | 1—n ProjectMembership, Notification, Session | `pending_verification → active ⇄ suspended`; `deleted` (soft) | self read/patch; admin list/suspend |
| `Session` (refresh-token family) | Relationship/security | Rotating refresh token lineage | User | belongs to User | active → revoked/rotated/expired | self only, via cookie endpoints only |
| `Project` | Standard aggregate root | Workspace containing datasets, chats, analyses, reports | Owner user + members | 1—n Dataset, Conversation, Analysis, Report, ProjectMember; 1—1 MapConfiguration | `active → archived → (restore) active`; `deleted` terminal soft-delete | members read; owner/admin-member write; owner archive/delete |
| `ProjectMember` | Nested relationship | Membership + project role | Project | User × Project (unique pair) | invited → active → left/removed | owner manages; self leave |
| `Dataset` | Standard nested under Project | Uploaded geospatial file + extracted metadata | Project | belongs to Project; used by Analyses; 0—1 layer in MapConfiguration | `uploading → processing → ready \| failed`; `ready → deleting → deleted` | project members read; member+ upload/delete per role |
| `DatasetUpload` | Nested business resource | Upload session (initiate → bytes → complete) | Project | creates exactly one Dataset on complete | `initiated → receiving → completed \| failed \| expired` | member+ create; creator/project-admin complete |
| `Conversation` | Standard nested under Project | Assistant thread (one default per project in v1; multiple allowed) | Project | 1—n ChatMessage | `active → archived` | project members read/send per role |
| `ChatMessage` | Nested | User turn or assistant reply (+ optional proposed Workflow) | Conversation/Project | embeds Workflow proposal when assistant+workflow | immutable once created | send: member+; read: viewers+ |
| `Workflow` (proposal) | Embedded value object, server-persisted | Proposed GIS plan awaiting approval | ChatMessage | references dataset ids; executed → Analysis | `proposed → executed \| dismissed \| superseded` | read in message; execute via Analysis creation only |
| `Analysis` | Standard nested under Project | Async geoprocessing execution + results summary | Project | belongs to Project; uses Datasets (n—n via datasets_used); 1—1 Job; 1—n Report/Output | `queued → running → completed \| failed \| cancelled` | member+ create/cancel/retry; viewers+ read |
| `AnalysisResult` (summary) | Read-only sub-resource | stats/charts/methodology/datasets_used/disclaimer | Analysis | child of Analysis | available only when Analysis completed | viewers+ |
| `AnalysisRow` | Read-only paginated collection | Tabular result rows | Analysis | child of Analysis | as Analysis | viewers+ |
| `OutputFile` | Read-only nested + download | Produced artefact (geojson/csv/pdf/geotiff, …) | Analysis | child of Analysis | ready when Analysis completed | viewers+ download |
| `Job` | Read-only standard resource | Async execution tracker (single source of truth for progress) | Project/User who triggered | polymorphic owner: Analysis/Report/Dataset processing/SatelliteIndex | `queued → running → completed \| failed \| cancelled` | owner-project members read; admin all |
| `Report` | Standard nested under Project | Exported report artefact | Project | belongs to Project + Analysis | `queued/generating → ready \| failed` | member+ generate; viewers+ read/download |
| `MapConfiguration` | Singleton nested under Project | Map centre/zoom/basemap/layer visibility+opacity stack | Project | references Datasets + Analysis outputs as layers | always exists with Project (defaults seeded) | viewers+ read; member+ patch own view prefs / admin-member patch shared (U-03) |
| `Layer` | Relationship sub-resource (derived view) | Visible map layer derived from Dataset/Analysis output | Project | references Dataset or OutputFile | heights: follows source readiness | read-only derived; visibility in MapConfiguration |
| `SatelliteScene` | Read-only external read model | Provider scene metadata (never stored as owned truth in v1) | — (external) | searched via SceneSearch; input to satellite-index Analysis | provider lifecycle out of scope | authenticated; project member for index runs |
| `SceneSearch` | Business/query resource | One satellite catalogue search (bbox+dates+mission+cloud) | User/Project context | returns pag paginated scenes (snapshot ids) | `created → completed \| failed` (provider call) | authenticated |
| `Notification` | Standard (per-user) | Async-event inbox item | User (recipient) | optional link to Analysis/Job/Report | `unread → read` | self only |
| `Health` / `Readiness` | Read-only operational | Liveness/readiness probes | — | — | — | public health; readiness unauthenticated in infra only |
| `AuditEvent` | Internal, not exposed in v1 | Security/domain audit trail | — | — | append-only | **not an API resource in v1** (Phase 4 may add admin endpoint; U-07) |

Explicit non-resources: password hashes, refresh tokens, provider keys, raw storage paths/URLs, DB ids of internal join tables, queue payloads — never exposed.

State-machine rule: clients never write `status` directly except via declared transitions (archive project, cancel/retry analysis, mark notifications read). All other status fields are server-derived/read-only.
