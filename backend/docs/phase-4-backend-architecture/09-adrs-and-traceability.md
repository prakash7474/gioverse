# 09 — Architecture Decision Records & Traceability (Deliverables 21–22; brief §14–15)

Status legend: **Proposed** = designed in Phase 4, takes effect only on Phase 4 approval. Phase 3 ADRs 001–008 (`../phase-3-api/09-adrs-and-traceability.md`) remain in force and are not re-decided.

## ADR-B-01 Modular monolith, layered by bounded context
- **Context:** One product, frequent cross-context flows (workflow→analysis+job+notification), small team, no scaling evidence demanding service distribution.
- **Decision:** Single codebase/deployable (API + worker roles), modules = BC-A…BC-H, layers routes→controllers→services→repositories (§01–03).
- **Alternatives:** microservices per BC (rejected: network failure modes + distributed transactions for tiny team/no evidence); single-layer Express app (rejected: unmaintainable at 77 operations).
- **Consequences:** (+) simple transactions/deploy, boundaries enforceable in code; (−) module discipline must be policed (repo imports), scaling granularity is process-level not service-level (sufficient: workers split by queue).
- **Status:** Proposed.

## ADR-B-02 Target codebase = repo-root backend; ReqForge server = pattern reference only
- **Context:** Two existing backends/conflicting contracts: root Express 5 skeleton (empty `src/`) and `frontend/server` ReqForge (Express+Prisma/SQLite, incompatible envelope/auth/URLs, different product).
- **Decision:** GeoVerse v1 implements Phase 3 contract at repo root; ReqForge patterns (module layout, Zod schemas, ApiError, AI adapter+fallback, audit/projectAccess) adopted where compatible; its schema/routes are **not** carried over.
- **Alternatives:** extend ReqForge server (rejected: wrong contract/product, SQLite→PostGIS conflict); new FastAPI service (rejected: brief-mandated Node/Express/TS direction; frontend FastAPI assumption already flagged wrong in Phase 3 §5).
- **Consequences:** (+) one contract, no dual-tenancy confusion (`Project` meanings differ — §01.6 ruling needed `P-01`); (−) no running GeoVerse code yet — Phase 6 starts from skeleton.
- **Status:** Proposed.

## ADR-B-03 Prisma + PostgreSQL/PostGIS, repositories as sole DB talkers
- **Context:** Brief mandates Prisma/PostGIS "where appropriate"; no ratified GeoVerse schema in-repo (`G-01`).
- **Decision:** Prisma for CRUD/transactions; quarantined bound-parameter raw SQL only for PostGIS spatial queries; schema ratification (`P-01`) precedes Phase 6 migrations. No geometry columns invented by Phase 4.
- **Alternatives:** raw SQL everywhere (rejected: loses type safety/transactions); ORM-only without PostGIS (rejected: brief requires PostGIS strategy; bbox/spatial correctness needs it when schema includes geometry).
- **Consequences:** (+) tenancy scoping centralised, testable; (−) spatial features wait on schema ratification — honestly exposed as `P-01`.
- **Status:** Proposed.

## ADR-B-04 AI: single planner pass, closed tool registry, execute only via Analysis
- **Context:** C5 produces proposals; G-07 forbids client-tampered execution; brief requires validation before factual presentation.
- **Decision:** §05 design — structured-output planner, 1 repair retry, validator, persisted workflow, tools execute only in Analysis workers.
- **Alternatives:** autonomous multi-agent/tool-calling chat (rejected v1: no requirement, unsafe unsupervised surface, untestable); template-only NL parsing (rejected: brittle for open GIS phrasing, though heuristic planner retained as no-provider fallback).
- **Consequences:** (+) every execution authorised/audited/capped; (−) chat cannot stream partial results (sync ≤30 s contract) — `P-08` option preserved.
- **Status:** Proposed.

## ADR-B-05 Auth mechanics: Argon2id, JWT `kid`, hashed rotating refresh families
- **Context:** Phase 3 ADR-003 fixes mechanism, leaves algorithms/keys (`U-02/U-06`).
- **Decision:** Argon2id password hashing; ES256/RS256 access JWT with `kid` rotation path (HS256 dev-only); refresh tokens hashed server-side per family with reuse revocation (§04.2).
- **Alternatives:** bcrypt (acceptable fallback if native build blocks Phase 6 — decision at `P-06`); opaque access tokens (rejected: DB lookup per request already needed for roles; JWT keeps edge verification cheap — either is defensible, JWT matches existing client expectations).
- **Consequences:** (+) revocation immediacy via DB-side status/role checks; (−) one membership lookup per project request (mitigated §07.3 invalidation-aware cache).
- **Status:** Proposed.

## ADR-B-06 Redis-backed queues (BullMQ-style), jobs table as truth
- **Context:** ADR-006 (Phase 3) mandates Job-as-truth, engine deferred; brief mandates Redis "where required".
- **Decision:** Redis queues for execution; PostgreSQL `Job` rows for client-visible truth/progress; payloads = ids only (§07.2).
- **Alternatives:** pg-boss/DB polling (viable; rejected as default only because Redis already required for rate-limit/idempotency/cache — revisit `P-06` if ops prefers single-store); in-process timers (rejected: ReqForge mock precedent is exactly the anti-pattern Phase 3 removed).
- **Consequences:** (+) backoff/DLQ/concurrency per kind; (−) two stores to operate (Phase 8 concern, recorded).
- **Status:** Proposed.

## ADR-B-07 Provider adapters behind interfaces, normalised provenance DTOs
- **Context:** Satellite contracted, provider TBD (`U-06`); future weather/etc. named but uncontracted.
- **Decision:** §06.4 adapter+normaliser pattern; no provider selected in Phase 4; licence verification gate before any adapter is enabled.
- **Alternatives:** provider SDKs sprinkled in services (rejected: untestable, leaks keys/payloads); selecting a provider now (rejected: no pricing/licence evidence gathered — inventing one would violate brief §2).
- **Consequences:** (+) swap/degrade per provider; (−) adapter boilerplate per provider (accepted, security-relevant).
- **Status:** Proposed.

## ADR-B-08 Async-first with polling; SSE/chunked-upload/direct-DSL as additive options
- **Context:** Phase 3 ADR-005 + `U-08/U-09`: polling contracted; SSE, chunked upload, direct DSL deferred to Phase 4 judgement.
- **Decision:** Adopt none now; design seams so each can be added additively without breaking v1 (`P-05`, `P-08`). Uploads v1 = Phase 3 D3–D5 single-PUT.
- **Alternatives:** adopt SSE for jobs/chat (deferred: transport change without measured need); chunked now (deferred until Phase 6/7 evidence on file sizes).
- **Consequences:** (+) contract stability; (−) polling chattiness remains — measured in Phase 7 before revisiting.
- **Status:** Proposed.

## ADR-B-09 Error/logging core adopted from proven pattern, contract-shaped
- **Context:** ReqForge `http/errors.ts` + audit service are tested patterns; Phase 3 envelope/codes differ.
- **Decision:** Keep the *pattern* (typed ApiError, central handler, request-id logging, same-tx audit), adopt Phase 3 codes/envelope (§08.2–08.4).
- **Alternatives:** per-route error handling (rejected); framework-default errors (rejected: leaks + inconsistent codes).
- **Consequences:** (+) frontend BC-migration has one mapping table; (−) ReqForge frontend error parsing still breaks (already documented BC item, Phase 5/6 work).
- **Status:** Proposed.

## ADR-B-10 No organisation/requirement-engineering/weather modules in v1
- **Context:** Brief §4/§6 names modules with no Phase 3 contract (§02.3).
- **Decision:** Boundaries/reserved dependency directions only; zero endpoints/tables/config for them in v1.
- **Alternatives:** invent complete designs now (rejected: violates "do not invent requirements", brief §2); ignore silently (rejected: hides the gap — hence explicit §02.3 + traceability flags).
- **Consequences:** (+) approval surface stays honest/small; (−) if `P-01` ratifies such features, additive v2 design needed.
- **Status:** Proposed.

## 9.2 Requirement traceability matrix (Deliverable 22; brief §14)

Chain: **Phase 1 requirement (reconstructed FR, provisional `P-01`) → Phase 2 domain model (reconstructed BC/entity) → Phase 3 API contract → Phase 4 module/service.**

| FR | Phase 2 model (BC / aggregate) | Phase 3 API | Phase 4 module · service |
|---|---|---|---|
| FR-01 Register/verify | BC-A · User | A1, A8, A9 | Identity · IdentityService |
| FR-02 Login/session/logout | BC-A · Session family | A2–A5 | Identity · IdentityService (+§04.2) |
| FR-03 Password reset | BC-A · User | A6, A7, A12 | Identity · IdentityService |
| FR-04 Projects CRUD | BC-B · Project | P1–P4 | Project Workspace · ProjectService |
| FR-05 Archive/delete lifecycle | BC-B · Project | P5–P7 (OP-03) | Project Workspace · ProjectService |
| FR-06 Membership & roles | BC-A/B · ProjectMember | P8–P11, A13–A15 (OP-08) | Identity + Project · member ops in tx |
| FR-07 Dataset upload+processing | BC-C · DatasetUpload→Dataset | D3–D6 (OP-01) | Dataset Catalogue · DatasetService + workers |
| FR-08 Datasets list/meta/delete | BC-C · Dataset/Field | D1, D2, D8–D11 (OP-02) | Dataset Catalogue · DatasetService |
| FR-09 Assistant chat/history | BC-D · Conversation/Message | C1–C4, C6 | AI Orchestration · AssistantService |
| FR-10 NL→proposed workflow | BC-D · Workflow (server-persisted) | C5, C7 (OP-04) | AI Orchestration · planner+validator (§05) |
| FR-11 Execute workflow async | BC-E · Analysis+Job | N2, N3, N8, N9 (OP-05/07) | Analysis & Jobs · AnalysisService + workers |
| FR-12 Results/rows/outputs | BC-E · Result/Row/Output | N4–N7 | Analysis & Jobs · result read paths |
| FR-13 Job progress | BC-E · Job | N11–N13 | Analysis & Jobs · JobService (read) |
| FR-14 Reports | BC-F · Report | R1–R5 (OP-10) | Reporting · ReportService + workers |
| FR-15 Map config/layers | BC-B/C · MapConfiguration/Layer | M1–M3 | Project Workspace · MapConfigService |
| FR-16 Satellite search | BC-G · SceneSearch/Scene | S1–S3 (OP-09) | Geospatial · SatelliteService + adapter |
| FR-17 Satellite index | BC-E/G · Analysis(satellite_index) | N2 (OP-06) | Analysis & Jobs + adapter |
| FR-18 Notifications | BC-H · Notification | T1–T5 (OP-12) | Notifications · NotificationService |
| FR-19 Dashboard counts | BC-B · counts read-model | P2/P3 `include`/counts | Project Workspace (computed, §02) |
| FR-20 Settings profile/prefs | BC-A · User.preferences | A10, A11 | Identity · IdentityService |
| — (ops, no FR) | — | O1–O4 | Platform · health/readiness/meta (§08.4) |
| — (internal) | BC-A…H audit | *(none in v1, `U-07`)* | Audit Service (§02, §08.4) |

### Requirements that cannot currently be mapped (explicit, per brief §14)

| Brief item | Why unmappable | Where handled | Needed to map |
|---|---|---|---|
| Organization Management / multi-tenancy | No org entity/endpoint in Phase 3; `U-01`-contingent | §02.3, ADR-B-10 | Requirement + contract amendment (v2) |
| Requirement Engineering & Domain Modeling *as product features* | ReqForge product only (`frontend/server`); not GeoVerse v1 runtime contract | §02.3, ADR-B-02/B-10 | Explicit scope ruling `P-01` (merge products?) |
| Weather / rainfall / flood / disaster / environmental / historical-dataset providers | Named in brief §6; zero Phase 3 endpoints/DTOs | §06.5 adapter template | Approved requirements + licensed provider `P-07` |
| Real Phase 1 FR/NFR baseline | **Document missing from repo** (`G-01`) — FR-01…20 are Phase 3 reconstruction | §00 finding, `P-01` | Supply documents or ratify reconstruction |
| Real Phase 2 relational schema | **Document missing**; ReqForge SQLite schema is a different product | §07.4, ADR-B-03 | Supply/ratify schema before Phase 6 migrations |
| Direct (non-chat) analysis DSL | Explicitly deferred out of v1 schema (`U-09`) | §05.7, ADR-B-08 | v2 contract decision |
