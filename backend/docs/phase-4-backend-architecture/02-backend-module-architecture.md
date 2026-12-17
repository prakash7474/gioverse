# 02 — Backend Module Architecture (Deliverables 3–4)

The brief mandates 15 modules. Phase 4 maps each to the Phase 3 bounded contexts — and says plainly where a mandated module has **no approved v1 contract** (§2.3), instead of inventing one.

## 2.1 Module catalogue

| # | Module (brief §4) | Phase 3 context | v1 status |
|---|---|---|---|
| 1 | Authentication & Authorization | BC-A | ✅ Contracted (A1–A15) — §04 |
| 2 | User Management | BC-A | ✅ Contracted (A10–A15) |
| 3 | Organization Management | — | ⛔ **No `Organization` resource/entity/endpoint in Phase 3.** Multi-tenancy is `U-01`-contingent. Designed as an *extension boundary only* (§2.3); v1 tenancy = `Project` membership |
| 4 | Project Management | BC-B | ✅ Contracted (P1–P11, M1–M3) |
| 5 | AI Orchestration | BC-D (+ tools into BC-C/E/G) | ✅ Contracted surface (C1–C7, N2); internals §05 |
| 6 | Requirement Engineering | — (ReqForge product only) | ⛔ Not a GeoVerse v1 contract module. Exists in `frontend/server` (separate product). Boundary noted §2.3 |
| 7 | Domain Modeling | — ("domain" = BC-A…BC-H here) | ⚠️ Two meanings collide (§2.3). GeoVerse v1: domain modelling = the BC model itself (`03-service-repository-and-folder-structure.md` §3.2); ReqForge domain module is out of scope |
| 8 | Document Generation | BC-F Reporting | ✅ Contracted (R1–R5) as reports; SRS-document generation is ReqForge-only |
| 9 | API Management | Cross-cutting | ✅ Versioning/rate-limit/idempotency per Phase 3 `08`; §04/§08 here |
| 10 | Geospatial Research | BC-G + BC-C metadata | ✅ Contracted narrowly (S1–S3, D11, M3); wider research providers are extension points §06 |
| 11 | Map Data Management | BC-B/C derived layers | ✅ Contracted (M1–M3, D1–D11) |
| 12 | External Data Integrations | BC-G adapters + email + LLM | ✅ Satellite/email/LLM in v1 (provider TBD `P-06`); weather/rainfall/flood/environment = adapter pattern only §06 |
| 13 | Background Jobs | BC-E `Job` + workers | ✅ Contracted read model (N11–N13); engine §07 |
| 14 | Notifications | BC-H | ✅ Contracted (T1–T5) |
| 15 | Audit Logging | Internal (not exposed v1) | ✅ Internal `AuditEvent` per Phase 3 `02`; admin exposure deferred `U-07` |

## 2.2 Per-module design (condensed; depth in later files)

### Module 1–2 · Identity & Access (`BC-A`) — auth, users, sessions, audit subject
- **Purpose:** accounts, credentials, refresh-session families, platform roles, self-service profile. **Responsibilities:** register/verify/login/refresh/logout/password-reset (Phase 3 `06` §6.2 flows); password hashing (Argon2id — ADR-B-05); token issuance/revocation; `User` lifecycle `pending_verification → active ⇄ suspended`.
- **Business logic:** generic `INVALID_CREDENTIALS`; reuse-of-rotated-refresh revokes family; password change/reset revokes sessions; suspended users rejected per-request (status checked DB-side, never trusted from JWT claims alone).
- **I/O:** in: credentials/tokens/cookies; out: access token + `Set-Cookie`, `User`/`UserLimited`/`UserPublic` shapes (field-level shaping, §04.4). **Dependencies:** Repository (User/Session/Token), Notification (security events), Audit, Email job queue. **Boundary:** owns credentials & sessions; knows nothing about projects beyond issuing identity. **Errors:** 401 vs 403 vs 410 per Phase 3 `06` §6.4 (normative). **Security:** §04; rate-limit + lockout; no token in URL/log/localStorage.

### Module 4 · Project Workspace (`BC-B`) — projects, members, map configuration
- **Purpose:** workspace aggregate; membership/roles; `MapConfiguration` singleton + derived `Layer` read model. **Responsibilities:** lifecycle `active → archived → active`, soft-delete (OP-03); member invite/role-change with last-owner guard (OP-08); counts as computed read-model (G-09, never client-writable).
- **Dependencies:** BC-A (caller + membership), Dataset/Analysis/Notification for cascade & counts. **Boundary:** owns `Project/ProjectMember/MapConfiguration`; references other contexts by id. **Errors:** `PROJECT_ARCHIVED` 409 on writes; cross-project → 404. **Security:** membership loaded once per request into request context (§04.3); owner-only archive/delete.

### Module 11 · Dataset Catalogue & Map Data (`BC-C`) — uploads, metadata, preview, layers
- **Purpose:** upload sessions (D3→D4→D5), format sniffing/metadata extraction, preview, layer derivation. **Responsibilities & rules:** OP-01 (extension map, 512 MiB default cap `P-06`, checksum verify, zip-shapefile inspection at processing), OP-02 delete semantics (`DATASET_IN_USE` while running; snapshot names retained after delete). Metadata fields (`crs`, `bbox`, `feature_count`, `fields`) are **server-derived read-only** — client writes → 422.
- **Dependencies:** storage adapter (§07.5), dataset-processing workers (§07.2), PostGIS for geometry storage/spatial queries (§07.4) *where the Phase 2 schema (when supplied) requires it* — v1 processing extracts and stores metadata; spatial query surface is limited to bbox/coverage in v1 contract. **Errors:** 413/415/400-checksum/409-not-ready per catalogue.

### Module 5 · AI Orchestration (`BC-D` + tool plane) — see `05-ai-orchestration-architecture.md` for full design
- **Purpose:** conversation turns → validated, server-persisted workflow proposals; tool selection/execution happens only via `Analysis` creation (N2), never inside chat. **Dependencies:** LLM provider adapter, DatasetService (ready-dataset validation), Repository (Conversation/Message/Workflow), usage accounting (§05.7). **Boundary:** chat *proposes*, analysis *executes* — the trust boundary from Phase 3 G-07/ADR-006.

### Module 13/8 · Analysis & Jobs, Reporting (`BC-E`, `BC-F`)
- **Purpose:** `Analysis` (kind `workflow_execution|satellite_index`) + polymorphic `Job` (single source of truth for progress, ADR-006); `Report` generation/downloads. **Responsibilities:** state machines (`queued→running→completed|failed|cancelled`; report `generating→ready|failed`), cancel/retry semantics (OP-07: retry mints a **new** Analysis id, `U-09` default), results split (summary N4 / paginated rows N5 / outputs N6–N7 — never unbounded inline rows, G-10).
- **Dependencies:** Redis queues + GIS workers (§07), storage, NotificationService on terminal states, Audit. **Errors:** 409 not-ready/not-cancellable; provider failures mapped 502 (`PROVIDER_ERROR`).

### Module 10/12 · Geospatial Research & External Integrations (`BC-G` + adapters) — see `06-geospatial-provider-ingestion-architecture.md`
- **Purpose:** provider-independent satellite catalogue search (S1–S3, OP-09) + adapter pattern for future weather/rainfall/flood/environment/historical providers. **Hard rule:** no fabricated live data; every value labelled observation/forecast/estimate/historical/prediction/simulated with provenance.

### Module 14/15 · Notifications & Audit (shared infra)
- **Notifications:** per-user inbox (T1–T5); created by services on terminal job/report/dataset states, membership & security events (Phase 3 `08` §8.5). Never user-to-user free-form messaging in v1.
- **Audit:** append-only internal `AuditEvent` (actor, action, entity, request_id, project scope) written in the same transaction as the mutation (§03.4). Not an API resource in v1 (`U-07`).

## 2.3 Modules with no v1 contract — honest boundaries (brief §2: "do not invent requirements")

- **Organization Management:** No organisation entity, hierarchy, billing or multi-tenancy exists in Phase 3 evidence. *Design:* v1 tenancy boundary = `Project` + `ProjectMember`; if `P-01` ratifies organisations later, BC-B gains an `Organization` aggregate above `Project` and membership gains an org role — an additive v2 change, assessed then. Phase 4 reserves only the dependency direction (`Org → Project`) in diagrams; it does not add tables or endpoints.
- **Requirement Engineering / Domain Modeling (as product features):** These are the *ReqForge* product inside `frontend/server` and the subject of GeoVerse *Phases 1–2 of this roadmap*, not GeoVerse v1 runtime modules. Conflating them would silently import a second product's contract (SRS generation, dbdesign…) into GeoVerse. Phase 4 records them as **out of v1 scope**, with `frontend/server/src/modules/{discovery,requirements,domain,rules,risks,documents,dbdesign}` as pattern evidence only.
- **Weather / rainfall / flood / disaster / environmental providers:** Named in brief §6 but **absent from Phase 3 contracts** (no endpoints, no DTOs). `06-geospatial-provider-ingestion-architecture.md` specifies the adapter pattern, provenance model and integrity rules ready for when requirements + a licensed provider are approved (`P-07`); no fields or endpoints are invented now.

## 2.4 Module Responsibility Matrix (Deliverable 4)

| Module | Owns (writes) | Reads | Emits jobs/events | Never does |
|---|---|---|---|---|
| Identity & Access | User, Session, tokens | — | email jobs, security notifications, audit | project authorisation decisions |
| Project Workspace | Project, Member, MapConfiguration | counts (computed) | audit, notifications | dataset/analysis content |
| Dataset Catalogue | Dataset, DatasetUpload, fields | storage objects | processing jobs | execute analyses |
| AI Orchestration | Conversation, Message, Workflow(proposed) | ready datasets, history | audit, usage records | execute tools directly; present unvalidated output |
| Analysis & Jobs | Analysis, Job, steps, outputs meta | datasets, workflows, scenes | worker jobs, notifications | chat replies |
| Reporting | Report | completed analyses | report jobs | mutate analyses |
| Geospatial/Providers | SceneSearch snapshot (TTL), provider adapters | external catalogues | — (sync read) | store provider data as owned truth; fabricate values |
| Notifications | Notification | — | — | free-form user messaging |
| Audit | AuditEvent (append-only) | — | — | serve as v1 API resource |
