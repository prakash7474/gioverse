# 03 — Service & Repository Design and Folder Structure (Deliverables 5–6)

> ⚠️ This file is a **design tree only**. Per brief §10/§16 no implementation files are created in Phase 4; the tree below is the target layout for Phase 6 (repo-root backend, ADR-B-02).

## 3.1 Layering rules

```
Route (URL, method, authz gate) → Controller (thin) → Service (rules + transactions) → Repository (Prisma/PostGIS)
        ↑ validators (Zod schemas per endpoint)          ↑ adapters only at service/worker edges (LLM, satellite, email, storage, GIS)
```
Icons of the existing ReqForge server that already follow this shape — `*.routes.ts` / `*.schemas.ts` / `*.service.ts`, `http/{errors,respond,validate}.ts`, `middleware/auth.ts`, `services/projectAccess.ts` — are adopted as patterns. GeoVerse changes: versioned `/api/v1` mounting, cookie-refresh auth, snake_case DTO mapping at controllers, PostGIS repository extensions.

## 3.2 Folder structure (design)

```
backend/                                  (repo root package.json — Express 5 + TS)
├─ prisma/
│  ├─ schema.prisma                       ← Phase 6: realises Phase 3 resources + U-01-ratified Phase 2 schema (NOT created in Phase 4)
│  └─ migrations/
├─ src/
│  ├─ index.ts          entrypoint: API process (workers: src/workers/main.ts)
│  ├─ app.ts            createApp(): middleware chain + /api/v1 router (cf. ReqForge createApp)
│  ├─ config.ts         env-validated config (fail fast on missing secrets)
│  ├─ server.ts         listen, graceful shutdown (drain queues, close Prisma/Redis)
│  ├─ http/             errors.ts (ApiError + catalogue) · respond.ts (envelope/pagination) · validate.ts (Zod helpers)
│  ├─ middleware/       requestId · securityHeaders · cors · jsonLimits · authenticate · requireProjectRole
│  │                    · rateLimit (per-route profiles) · idempotency · auditContext · errorHandler
│  ├─ modules/
│  │  ├─ identity/      auth.routes/schemas/service · users.routes/service · sessions · tokens
│  │  ├─ projects/      projects.* · members.* · mapConfiguration.* · layers (read model)
│  │  ├─ datasets/      datasets.* · uploads.* · preview
│  │  ├─ assistant/     conversations.* · messages.*  (+ ai/ orchestrator §05)
│  │  ├─ analyses/      analyses.* · results/rows/outputs · jobs (read) · reports.* (or modules/reports/)
│  │  ├─ satellite/     sceneSearches.* · scenes (read-through adapter)
│  │  └─ notifications/ notifications.*
│  ├─ domain/           shared types/enums (status machines), constants (extension map, limits)
│  ├─ repositories/     one per aggregate (+ spatial extensions §07.4); Prisma client here only
│  ├─ ai/               provider interface · openai-compatible adapter · heuristic fallback adapter
│  │                    · planner · intentClassifier · contextBuilder · workflowValidator · tools registry (§05)
│  ├─ geospatial/       geometry validation (bbox/CRS/coordinate) · provider adapters (satellite v1; weather/…)
│  │                    · normalisers · provenance types (§06)
│  ├─ integrations/     email adapter · storage adapter (local/S3 interface) · llm adapter reuse from ai/
│  ├─ jobs/             queues.ts (names) · enqueue helpers · workers/{analysis,dataset,report,email,ingestion,retention}
│  ├─ queues/           Redis connection factory, BullMQ-style queue definitions (library = ADR-B-06 pending P-06)
│  ├─ cache/            Redis cache-aside helpers, key taxonomy, TTL policy (§07.3)
│  ├─ services/         audit.ts · projectAccess.ts (membership loader) · notifications emit helpers
│  ├─ utils/            ids (UUID) · dates · pagination · hashing (sha256) · download disposition
│  └─ types/            Express augmentation (authed user, request context), DTO ↔ API mapping types
├─ tests/               (Phase 7) unit · contract (OpenAPI) · integration (Testcontainers PG+PostGIS+Redis)
└─ docs/phase-3-api/    (existing, untouched) · docs/phase-4-backend-architecture/ (this set)
```

**Naming/mapping rule:** internal code may use camelCase; controllers map to snake_case wire DTOs exactly as Phase 3 `04` §9 prescribes (legacy camelCase→snake_case table). No repository returns wire DTOs; no controller touches Prisma.

## 3.3 Service design rules

1. **One service per aggregate** (Identity, Project, Dataset, Assistant, Analysis, Report, Satellite, MapConfig, Notification, Job-read). Services own: state-transition validation, authorisation *second* check (defence in depth beyond route middleware), transaction boundaries, audit emission, job enqueueing.
2. **Controllers** only: parse+validate (Zod), call service, shape response (envelope/pagination/download headers), map `ApiError` → Phase 3 catalogue codes. No business rules, no Prisma.
3. **Cross-service calls by id**, through the owning service's public methods; a context's repository is never injected into another context (Phase 3 §1.3). Composition (e.g. Analysis creation needs Workflow + Datasets + Job) happens in the owning service or a thin application service in the same module.
4. **State machines are code, not strings:** each aggregate exposes allowed transitions (e.g. Analysis `queued→running→terminal`; Dataset `processing→ready|failed`) and rejects illegal jumps with 409 `CONFLICT`-family codes (§08.2).

## 3.4 Repository & transaction rules

- **Repository per aggregate** wrapping Prisma queries; all `where: { projectId }` scoping lives here (tenancy cannot be forgotten by a service).
- **Transactions:** Prisma interactive transactions for multi-write operations: chat turn (user+assistant messages + workflow atomically, OP-04), analysis creation (Analysis+Job+workflow-executed, OP-05), membership last-owner guard (check-and-write inside one transaction, OP-08), report creation (Report+Job, OP-10). Audit event written **in the same transaction** as its mutation where feasible.
- **Idempotency:** `Idempotency-Key` store (Redis, 24 h, keyed `(user,method,path,key-hash)`) checked in middleware, executed in service; same key+different body → 409 `IDEMPOTENCY_CONFLICT` (Phase 3 `08` §8.2). Replay returns original status/body + `Idempotent-Replay: true`.
- **Concurrency:** optimistic locking via `updated_at`/version on editable aggregates (Project, MapConfiguration); unique constraints enforced by DB (email, `(project,member)`) with 409 mapping — never check-then-insert without the constraint. Job claim via Redis/DB atomic dequeue (§07.2) prevents double-execution.
- **Errors:** Prisma errors mapped in repositories to domain errors (`P2002→409`, `P2025→404`); raw driver messages never surface (§08).

## 3.5 Tech choices inside this design (justified, pending P-06 where noted)

| Concern | Choice | Why / trade-off |
|---|---|---|
| Validation | Zod schemas per endpoint (already proven in ReqForge server) | Runtime + types from one schema; unknown-field rejection (mass-assignment guard) via `.strict()` |
| Password hashing | Argon2id (ADR-B-05) | Modern default; `bcryptjs` in ReqForge is acceptable fallback if native deps are a blocker (Phase 6 decides) |
| JWT signing | RS256/ES256 with key from env/KMS (`P-06`); HS256 only for single-instance dev | Phase 3 allows Phase 4 to pick; KMS rotation needs `kid` support — design includes it |
| Queue library | Redis-backed queue (BullMQ-style) — `P-06` confirms library | Delayed/repeated ingestion jobs, backoff, dead-letter; alternatives (pg-boss) trade Redis dependency for DB load |
| Logging | Structured JSON logger (pino-style) | `request_id` correlation; secrets redacted (§08.4) |

No additional technology is adopted silently: each row is either already in the repo's evidence or explicitly pending `P-06`.
