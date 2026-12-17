# 01 — Backend Architecture Overview (Deliverables 1–2)

## 1.1 Purpose and scope boundary

Phase 4 defines **how the backend is organised internally** so that Phase 6 can implement the Phase 3 contract without redesign: runtime topology, module boundaries, service/repository rules, middleware, AI orchestration, geospatial/provider integration, jobs, caching, database access, security, logging, and scalability. It introduces **no new endpoints, fields, or requirements**, creates **no source files or configuration**, and modifies **no approved Phase 3 contract or database schema** (there is no approved relational schema in-repo to modify — see §1.5).

## 1.2 Architectural principles

1. **Contract-first, domain-first.** Phase 3 OpenAPI is the authority. Internals serve resources (`Project`, `Dataset`, `Analysis`, `Job`…), never table shapes (Phase 3 ADR-002).
2. **Modular monolith with bounded contexts** `BC-A…BC-H` (Phase 3 §1.3), wrapped in a layered `routes → controllers → services → repositories` structure. One deployable API process plus worker processes from the same codebase (ADR-B-01/02). Microservices are explicitly rejected for v1: the domain is one product, teams are small, and cross-context transactions (e.g. workflow → analysis + job + notification) are frequent.
3. **Async-first for heavy compute.** Dataset processing, analysis execution, report generation, satellite indexing and email send are `Job`s enqueued on Redis (§07). The API process never runs GIS/Python raster work inline.
4. **Least privilege by default.** Every project-scoped operation checks membership server-side; `404` hides existence from non-members (Phase 3 `06` §6.5).
5. **Validate AI output before use.** LLM/tool output is untrusted data: schema-validated, permission-checked against real dataset ids, and never executed verbatim (see `05-ai-orchestration-architecture.md`). The server-persisted workflow is the only executable plan (Phase 3 G-07/ADR-006).
6. **Never fabricate geospatial facts.** Observations, forecasts, satellite estimates, historical data, predictions and simulations are distinct, labelled types; missing provider data is an explicit unavailable state, never invented values (`06-geospatial-provider-ingestion-architecture.md` §6.2).
7. **Provider-independent adapters.** Satellite, email and (future) weather/environment providers sit behind interfaces with normalised DTOs, timeouts, retries, circuit breaking and provenance (ADR-B-07).
8. **Observable by construction.** Every request carries `X-Request-Id`; structured logs, audit events and job/provider metrics are first-class outputs (`08-api-mapping-errors-logging-scalability.md` §8.4), not afterthoughts.
9. **Preserve existing work.** The ReqForge server's proven patterns (Zod-validated routes, `ApiError` taxonomy, project-access helper, AI provider interface with heuristic fallback, audit service) are adopted where they agree with the contract; where they conflict (envelope, auth mechanism, URLs) the Phase 3 contract wins and the conflict is documented (ADR-B-02, §1.5).

## 1.3 Runtime topology (target, for Phase 6/8 — not deployed in Phase 4)

```mermaid
flowchart LR
    Client[Browser / API client]
    LB[Reverse proxy / TLS terminator<br/>Phase 8 decision]
    subgraph App["GeoVerse backend (one codebase, two process roles)"]
        API[API process<br/>Express 5 + TypeScript]
        W1[Worker process<br/>job queues: analysis]
        W2[Worker process<br/>job queues: dataset / report / email / ingest]
    end
    PG[(PostgreSQL + PostGIS<br/>system of record)]
    RD[(Redis<br/>queues + cache + rate-limit store)]
    FS[(Object/file storage<br/>datasets · outputs · reports<br/>outside web root)]
    SAT[Satellite provider<br/>STAC catalogue - TBD P-06]
    MAIL[Email provider - TBD P-06]
    LLM[LLM provider<br/>OpenAI-compatible - TBD P-06]
    Client --> LB --> API
    API --> PG
    API --> RD
    API --> FS
    W1 --> PG & RD & FS
    W2 --> PG & RD & FS
    W1 -. provider calls via adapters .-> SAT
    W2 -. SMTP/API .-> MAIL
    API -. planning only .-> LLM
    API -. scene search .-> SAT
```

Notes: (a) API and workers share modules; role selected by entrypoint/env (Phase 6). (b) Storage technology (local disk vs S3-compatible) is a pending decision `P-06` — the architecture only mandates *outside web root, served via authorised download endpoints* (Phase 3 `08` §8.4). (c) No provider is called from a controller; only adapters/services call out (ADR-B-07).

## 1.4 Diagram 1 — Overall backend architecture (Deliverable 2)

```mermaid
flowchart TB
    subgraph Edge["Edge / middleware (§04)"]
        RL[Rate limiting] --> SEC[Helmet · CORS · body limits]
        SEC --> REQ[Request-id · logging · metrics]
    end
    subgraph API["API layer — routes + controllers (§08 mapping)"]
        R_AUTH["/auth/* · /users/*"] 
        R_PROJ["/projects/* · members · map-configuration · layers"]
        R_DATA["datasets · uploads · preview"]
        R_CHAT["conversations · messages"]
        R_ANAL["analyses · results · rows · outputs · jobs"]
        R_REP["reports · download"]
        R_SAT["/satellite/scene-searches · scenes"]
        R_NOTIF["/notifications/*"]
        R_OPS["/health · /ready · /meta"]
    end
    subgraph Svc["Service layer — business rules, state machines, transactions (§02–03)"]
        S_ID[IdentityService]
        S_PROJ[ProjectService]
        S_DATA[DatasetService]
        S_AI[AssistantService → AI Orchestrator §05]
        S_ANAL[AnalysisService]
        S_REP[ReportService]
        S_SAT[SatelliteService → Provider adapters §06]
        S_MAP[MapConfigService]
        S_NOTIF[NotificationService]
        S_JOB[JobService]
        S_AUDIT[AuditService]
    end
    subgraph Repo["Repository layer — Prisma/PostGIS only here (§03, §07)"]
        REPO[(User · Session · Project · Member · Dataset · Upload<br/>Conversation · Message · Workflow · Analysis · Job<br/>Report · MapConfig · Notification · AuditEvent)]
    end
    subgraph Async["Async plane (§07)"]
        Q[(Redis queues)] --> WK[Workers: analysis · dataset · report · email · ingestion · retention]
        WK --> EXT[GIS processing adapters<br/>pure workers, no HTTP]
    end
    Edge --> R_AUTH & R_PROJ & R_DATA & R_CHAT & R_ANAL & R_REP & R_SAT & R_NOTIF & R_OPS
    R_AUTH --> S_ID; R_PROJ --> S_PROJ; R_DATA --> S_DATA; R_CHAT --> S_AI
    R_ANAL --> S_ANAL; R_REP --> S_REP; R_SAT --> S_SAT; R_NOTIF --> S_NOTIF
    S_MAP --> S_PROJ
    S_ID & S_PROJ & S_DATA & S_AI & S_ANAL & S_REP & S_NOTIF & S_JOB --> REPO
    S_DATA & S_ANAL & S_REP -. enqueue .-> Q
    S_AI -. tool plans only .-> EXT
    S_AUDIT --> REPO
    S_SAT -. HTTPS + timeouts .-> SATP[(Satellite catalogue)]
    S_ID -. async email jobs .-> Q
```

**Explanation.** Requests flow strictly downward: middleware (§04) → route/controller (thin: parse, validate, shape response) → service (authorisation second check, business rules, state transitions, transactions) → repository (the *only* layer issuing Prisma/SQL). Cross-context references are by id only (Phase 3 §1.3). Heavy work is enqueued, never executed inline; workers may call GIS/provider adapters but never HTTP from clients. Satellite search is the one synchronous provider call in v1 (Phase 3 OP-09) and therefore goes through the adapter with timeout/circuit-breaker (`06-geospatial-provider-ingestion-architecture.md`).

## 1.5 Diagram 2 — Module dependencies (Deliverable 3, §11(2))

```mermaid
flowchart LR
    AUTH[BC-A Identity & Access] --> PROJ[BC-B Project Workspace]
    PROJ --> DATA[BC-C Dataset Catalogue]
    PROJ --> CHAT[BC-D Assistant & Workflows]
    DATA --> CHAT
    CHAT --> ANAL[BC-E Analysis & Jobs]
    DATA --> ANAL
    SAT[BC-G Satellite read model] --> ANAL
    ANAL --> REP[BC-F Reporting]
    PROJ --> MAP[MapConfiguration / Layers]
    DATA --> MAP
    ANAL --> MAP
    ANAL --> NOTIF[BC-H Notifications]
    DATA --> NOTIF
    REP --> NOTIF
    AUTH --> NOTIF
    JOB[ProcessingJob - shared infra] -. used by .-> DATA & ANAL & REP
    AUDIT[Audit logging - shared infra] -. observes .-> AUTH & PROJ & DATA & ANAL & REP
```

**Explanation.** Arrows mean "depends on / references by id". `BC-A` is foundational (every other module needs the caller identity and, for project scope, membership). `BC-E Analysis` is the integration hub: it consumes persisted workflows (BC-D), ready datasets (BC-C) and external scenes (BC-G), and produces outputs consumed by Reporting (BC-F) and Map layers. `Job` and `Audit` are shared infrastructure used *by* contexts, owning no domain rules of their own. No context embeds another's aggregate (Phase 3 §1.3); deletion/cascade rules are enforced in services per Phase 3 OP-01…OP-12, not by DB cascade surprises across contexts.

## 1.6 Existing-codebase reconciliation (inspection §2–3 of the brief)

| Existing artefact | Relationship to GeoVerse v1 | Phase 4 treatment |
|---|---|---|
| `backend/docs/phase-3-api/` (11 files + `openapi.yaml`) | **Approved contract set — source of truth** | Frozen; mapped in `08-api-mapping-errors-logging-scalability.md` |
| Repo-root `package.json`/`tsconfig.json`, empty `src/` | Intended GeoVerse backend skeleton | Target location for Phase 6; folder design in `03-service-repository-and-folder-structure.md` presented as a tree only — **no files created in Phase 4** |
| `frontend/` (React/Vite, mock services) | Client simulating the contract; breaking migration BC-1…BC-7 pending | Not modified; migration is Phase 5/6 work (§11(3) of Phase 3 report) |
| `frontend/server/` ("ReqForge", Prisma/SQLite, 18 models) | Separate product (requirement engineering); patterns reusable, contract incompatible | Pattern reference only (ADR-B-02). Its SQLite schema is **not** the GeoVerse Phase 2 schema and must not be copied as one |
| Standalone Phase 1/Phase 2 GeoVerse documents | **Missing from repo** (also missing in Phase 3) | Gap `G-01` carried forward; pending decision `P-01`; requirements remain the reconstructed `FR-01…FR-20` |

**Conflicts requiring a ruling (documented, not silently resolved):** (i) GeoVerse `Project` (Phase 3: GIS workspace with datasets/analyses) vs ReqForge `Project` (brief → SRS workspace) — same word, different aggregates; GeoVerse v1 follows Phase 3. (ii) Auth: Phase 3 mandates cookie-refresh/JWT; ReqForge uses `Authorization: Bearer` only and the frontend mock stores tokens in `localStorage` — Phase 3 ADR-003 wins. (iii) Weather/rail/flood/organisation modules named in the brief have **no Phase 3 endpoints** — designed as provider-adapter *extension points* in `06-geospatial-provider-ingestion-architecture.md`, explicitly out of v1 scope until requirements are approved.

## 1.7 Quality attributes (targets — to be validated in Phase 7, not claimed here)

| Attribute | Design target (measure in Phase 7) |
|---|---|
| Correctness of authorisation | 100% of project-scoped routes membership-checked; automated cross-project tests |
| Async honesty | No request holds a connection for dataset/analysis/report work; `202` + poll per Phase 3 §7.5 |
| Data integrity (geospatial) | Zero fabricated observations; every external value carries `source`, `observed_at/forecast_at`, quality metadata |
| Availability | Graceful degradation: provider/LLM/cache failure degrades features, never corrupts state (`08-api-mapping-errors-logging-scalability.md` §8.6) |
| Scalability | Stateless API processes; workers scale per-queue; PostGIS indexes (§8.5) |
| Maintainability | One bounded-context module per folder; repositories isolate Prisma; ADRs record every consequential choice |
