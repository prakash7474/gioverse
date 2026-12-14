# 01 — API Architecture Overview (Deliverable 1)

## 1.1 Purpose & scope boundary

Phase 3 defines **what the HTTP contract is**: resources, endpoints, verbs, status codes, request/response schemas, authn/authz, validation, errors, pagination, versioning, security, uploads/integrations, and a machine-readable OpenAPI 3.1 spec. It deliberately does **not** choose controllers/services/module layout, ORM, worker/queue technology, or any code — that is Phase 4 (Backend Architecture & System Design), which must not start before approval of this phase.

## 1.2 System context (as evidenced in repo)

Gioverse is an AI-powered natural-language GIS platform: a user creates a **project**, uploads **geospatial datasets**, asks questions in an **assistant chat**, reviews a proposed **workflow**, executes it as an asynchronous **analysis**, inspects results on a **map** and in charts/tables, searches **satellite scenes** and runs spectral-index jobs, and exports **reports**. Notifications and background **jobs** surface progress. The frontend already exists and talks to a (not-yet-built) backend through `frontend/src/services/`; today it falls back to a labelled mock when `VITE_API_BASE_URL` is unset. This Phase 3 contract is the target that mock is simulating — the mock's shapes are treated as *draft* contracts to be corrected, not as authority (see §1.5).

## 1.3 Reconstructed bounded contexts (Phase 2, provisional)

Derived only from frontend types/services/mock behaviour; subject to ratification (U-01):

| # | Bounded context | Aggregate root(s) | Owns | Internal entities / value objects |
|---|---|---|---|---|
| BC-A | Identity & Access | `User` | accounts, credentials, tokens, sessions, roles | `Role`, `RefreshToken/Session`, `PasswordResetToken`, `EmailVerificationToken` |
| BC-B | Project Workspace | `Project` | project lifecycle, membership | `ProjectMember`, `ProjectStatus`, bounding box/centre+zoom, `MapConfig` |
| BC-C | Dataset Catalogue | `Dataset` | file ingestion, format/format-errors, CRS, fields, coverage | `DatasetField`, `Bbox`, upload session, processing state |
| BC-D | Assistant & Workflows | `Conversation` (chat thread per project) | natural-language turns, proposed workflows | `ChatMessage`, `Workflow`, `WorkflowStep` |
| BC-E | Analysis & Jobs | `Analysis` | async execution, results, outputs | `WorkflowStep` execution state, `AnalysisStat/Category/Series`, `FeatureRow`, `OutputFile`, `ProcessingJob` |
| BC-F | Reporting | `Report` | generated report artefacts | `ReportFormat` |
| BC-G | Satellite Imagery | — (read model over external catalogue) | scene search, index computation requests | `SatelliteScene` (external), `SatelliteIndex` |
| BC-H | Notifications | `Notification` | per-user notifications | — |

Cross-context references are by **id only** (e.g. `Analysis.project_id`, `Report.analysis_id`); no context embeds another context's aggregate. Cascades/retention rules are specified per endpoint in `03-`/`05-`.

## 1.4 API style decisions (summary; justifications in ADRs, `09-…md`)

1. **Versioning:** URL prefix `/api/v1` (ADR-001). Header/query versioning rejected for cacheability/tooling reasons.
2. **Resource model:** domain resources, not DB tables (ADR-002). Async work is a first-class resource (`Analysis`, `Job`); business operations are noun-addressed sub-action endpoints only where a verb is genuinely a state transition (`POST /analyses/{id}/cancel`, `…/retry`) — never `POST /executeWorkflow`-style RPC.
3. **Async-first for heavy compute:** dataset processing, analysis execution, report generation and satellite indexing return **202 Accepted** with a `Job`/`Analysis`/`Report` resource in `queued|running` state; clients poll (contract in `07-…md` §6). No synchronous long-running request is allowed to hold a connection.
4. **Auth:** short-lived Bearer access token (JWT, 15 min) + rotating opaque refresh token in an `HttpOnly; Secure; SameSite=Lax` cookie, with reuse detection (ADR-003). RBAC + project-scoped ownership (matrix in `06-…md`).
5. **Collections:** page-based pagination by default (`?page=&page_size=`), `sort=field,-field`, field filters, `search=` full-text, `include=` allow-listed expansions (`07-…md`).
6. **Errors:** one envelope, stable machine `code`s, field-level `details[]`; 401 ≠ 403 (§8).

## 1.5 Inconsistencies & gaps found in the previous-phase evidence (brief §1)

These must be resolved or ratified at Phase 3 approval. Severity: **C**ritical (blocks contract), **M**ajor (contract assumes a decision), **m**inor.

| ID | Sev | Finding | Phase 3 resolution (assumption tagged) |
|---|---|---|---|
| G-01 | C | **No Phase 1/2 documents in repo.** Requirements, roles and domain model were not available to review. | Domain reconstructed from `frontend/src/types/index.ts` + services + mock. All `FR-*` provisional. Approval of Phase 3 = ratification or correction of this reconstruction. (U-01) |
| G-02 | C | **No authentication model at all** in frontend types/mock — yet `client.ts` sends `Authorization: Bearer <gioverse.token>` from localStorage, and Settings shows a disabled "Auth token • Stored in localStorage" field. No register/login/refresh flows exist. | Full auth API designed in `06-…md` (register/login/refresh/logout/password-reset/verify-email/me). Token-in-localStorage is **rejected** as the refresh-token store (XSS); ADR-003. (U-02) |
| G-03 | C | **Legacy endpoint shapes in frontend services are mutually inconsistent & unversioned:** `/projects`, `/datasets/upload` (file field `project_id` as form field), `/analysis` (singular), `/reports`, `/assistant/query`, `/assistant/execute`, `/satellite/search`, `/satellite/index`, `/jobs`, `/notifications`, `/notifications/read`, `/maps/{id}` — no `/api/v1` prefix in service paths (base comes from `VITE_API_BASE_URL`), no pagination, bare-array responses, mixed snake/camel (`project_id` in, `projectId`/`createdAt` out). | All normalised in `03-endpoint-catalogue.md`; legacy→target mapping + breaking changes BC-1…BC-7 in `01` §1.6 / `04` §9. Frontend service layer must be migrated in Phase 5+, not now. |
| G-04 | C | **`GET /maps/{id}` is semantically broken in the mock:** it looks up a *project* by the map id and returns `layers[].datasetId = dataset.layerId` (swapped with `id`). There is no Map entity in Phase 2 evidence. | `MapConfiguration` modelled as a real per-project resource (`GET/PATCH /projects/{id}/map-configuration`; `GET /projects/{id}/layers`). The `/maps/{id}` route is retired. (ADR-002, U-03) |
| G-05 | M | **Dataset upload conflates transfer + processing:** mock flips `uploading→processing→ready` inside one blocking call with client progress via XHR; no resume, no checksum, no error state contract beyond `error?:string`. Zip shapefiles (`.shp` inside `.zip`) are accepted by extension only. | Two-step contract: `POST /projects/{id}/datasets/uploads` initiates an upload session (declared size/ext/checksum) → file bytes → `…/complete` → async processing → `ready|failed`. Single-shot small-file upload kept as the same 3 calls, not a separate verb endpoint. (`05` OP-01) |
| G-06 | M | **`Analysis` and `ProcessingJob` duplicate state** (`queued/running/completed/failed` + progress on both; satellite index creates a bare job with no owning resource; report generation has its own `generating` state, pages mutated by timer). | Single source of truth: every async unit is a `Job`; `Analysis`/`Report` carry `status` derived from their job but are the domain-facing resources. Satellite index produces an `Analysis` of kind `satellite_index` (or a standalone `Job` if U-04 decides otherwise). (`02`, ADR-006) |
| G-07 | M | **Assistant execute takes the whole client-side `Workflow` object back** (`POST /assistant/execute {project_id, workflow}`) — client can tamper with steps/datasets; mock maps required-dataset *names* back to ids (fragile, `unknown` fallback). | Server persists the proposed workflow at query time; execute references it by id: `POST /projects/{id}/analyses { source_workflow_id }` (or `conversation_message_id`). Client-supplied steps are rejected (mass-assignment). (`05` OP-05, ADR-006) |
| G-08 | M | **No users/roles/membership anywhere:** mock has a single implicit user; projects have no owner/members; notifications/jobs are global, not per-user. | Roles `owner/admin/member/viewer` + platform `admin` defined in `06`; `ProjectMembership` as first-class nested resource. (U-02) |
| G-09 | M | **Counts denormalised onto Project** (`datasetCount/analysisCount/reportCount`) with no contract for consistency; mock increments/decrements by hand. | Counts are read-model fields computed at read time (or materialised by Phase 4 write path); never client-writable. |
| G-10 | m | **Untyped/free-form fields:** `crs:string`, `geometryType:string|null`, `progress?:number`, `error?:string`, output `format:string`, chat `workflow?` embedded, `rows: FeatureRow[]` unbounded inline in analysis payload. | Enumerated/validated in `04-contracts.md`; results split into `GET /analyses/{id}/results` summary + paginated `…/rows` and downloadable `…/outputs/{name}`. |
| G-11 | m | **No delete semantics:** project delete doesn't exist in services (only dataset/analysis delete); no archive; no cascade rules (what happens to analyses/reports/chats when a dataset/project is deleted?). | Defined per resource in `02` §lifecycle + `03`; project = archive/soft-delete, hard delete restricted to owner + confirmed-empty or cascading with explicit rules. (U-05) |
| G-12 | m | **Satellite search is `POST` returning a bare provider-filtered array** with mock filtering by mission/cloud/date only (bbox ignored in mock), no pagination, no scene detail/download contract, no provider identified. | `POST /projects/{id}/satellite-searches`? — No: provider search modelled as a **query resource** `POST /satellite/scene-searches` → 201 + paginated scenes (search is not idempotent-safe as GET due to bbox body; justification in `05` OP-09). Provider choice deferred to Phase 4 (U-06). |

### 1.6 Legacy → target endpoint migration (breaking changes)

| # | Legacy (frontend services today) | Target v1 | Breaking? |
|---|---|---|---|
| BC-1 | Bare-array list responses | `{ data, pagination }` envelope | **Yes** |
| BC-2 | camelCase fields (`projectId, createdAt, sizeBytes…`) | snake_case (`project_id, created_at, size_bytes…`) | **Yes** |
| BC-3 | `GET /datasets?project_id=` | `GET /projects/{id}/datasets` (nested) + `GET /datasets?project_id=` kept as alias filter | No (alias retained in v1, deprecated) |
| BC-4 | `POST /datasets/upload` (multipart w/ `project_id` field) | `POST /projects/{id}/datasets/uploads` + `PUT …/content` + `POST …/complete` | **Yes** |
| BC-5 | `POST /assistant/query`, `POST /assistant/execute` | `POST /projects/{id}/conversations/messages` + `POST /projects/{id}/analyses` | **Yes** |
| BC-6 | `GET /analysis`, `/analysis/{id}`, `/analysis/{id}/results` (singular) | `/analyses`, `/analyses/{id}`, `/analyses/{id}/results` | **Yes** |
| BC-7 | `GET /maps/{id}`, `POST /satellite/search`, `POST /satellite/index`, `POST /notifications/read`, fire-and-forget report `POST /reports` | Map config under project; scene-searches resource; analyses of kind `satellite_index`; `PATCH /notifications` bulk-read; report download endpoint | **Yes** |

All BC items are **v1-internal** (nothing is in production against the mock), so no v0 compatibility shim is required — but the frontend service layer (`frontend/src/services/*`) must be rewritten against v1 in a later phase; this Phase 3 doc lists the exact mapping so that work is mechanical.

## 1.7 Cross-cutting principles

Domain-first (no table exposure) · least-privilege responses (field-level authorisation) · idempotent-safe retries for payments-like operations (here: analysis/report creation via `Idempotency-Key`) · explicit state machines, never free-form status strings from clients · every list is paginated · every error is enveloped · every mutating endpoint is authorised server-side by role **and** project membership.
