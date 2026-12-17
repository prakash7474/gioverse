# Phase 4 — Backend Architecture Design: Index & Reading Guide

| Item | Value |
|---|---|
| Project | GeoVerse (spelled *Gioverse* in Phase 3 docs) — AI-Powered Software Engineering and Geospatial Intelligence Platform |
| Phase | 4 of 8 — Backend Architecture (**design only**) |
| Status | **PENDING REVIEW – NOT APPROVED** |
| Approval gate | No Phase 5 (Frontend Architecture) or Phase 6 (Implementation) work may start until a human explicitly approves this design or requests changes. See `10-risks-and-completion-report.md` §3 for the specific rulings required. |
| Stack (approved direction) | Node.js · Express.js · TypeScript · PostgreSQL + PostGIS · Prisma ORM where appropriate · Redis where required |
| Primary source of truth | Phase 3 deliverables in `../phase-3-api/` (OpenAPI 3.1 `openapi.yaml`, endpoint catalogue, contracts, auth/RBAC, business operations) |
| Scope restriction | Documentation and diagrams only. No implementation files, no packages installed, no configuration changed, no schema/contract modified, no completed deliverable overwritten. |

## ⚠ Critical prerequisite finding (read first — carried forward from Phase 3)

**No standalone Phase 1 or Phase 2 deliverable documents exist in this repository.** Phase 3 reconstructed requirements `FR-01…FR-20` and bounded contexts `BC-A…BC-H` from the committed frontend (`frontend/src/types/index.ts`, `frontend/src/services/*`, mock store) and flagged this as gaps `G-01…G-12` and unresolved decisions `U-01…U-10` (`../phase-3-api/01-architecture-overview.md` §1.5, `10-completion-report.md` §3).

**Repair audit note (2026-04-10):** A repository-wide search confirmed no original approved Phase 1/2 source documents and no original approved Phase 3 contract were found; Phase 3 is marked **PROVISIONAL — NOT APPROVED** (reconstruction). See `../missing-source-report.md`. No backend code/config/schema/API contract was changed by this repair.

Two *implementation-shaped* artefacts also exist and were inspected as evidence only:

1. **`frontend/server/` — "ReqForge"** (Express 5 + TypeScript + Prisma/SQLite): a requirement-engineering platform Phases 1–2 *inside that product* (Discovery, Requirements, Domain, Business Rules, Risks, SRS documents, Database Design). It is **not** the GeoVerse v1 backend: its API (`/api`, `{data}` envelope, FastAPI-on-:8000 assumptions in frontend docs) conflicts with the Phase 3 GeoVerse contract (`/api/v1`, snake_case, error envelope). Phase 4 treats its module patterns (`modules/*`, `http/errors.ts`, `middleware/auth.ts`, `ai/` provider abstraction, `services/projectAccess.ts`, `services/audit.ts`) as reusable *patterns*, not as the GeoVerse codebase. See ADR-B-02.
2. **Repo-root skeleton** (`package.json`: Express 5.3, TypeScript, `tsx`; empty `src/` per Phase 3): the intended future home of the GeoVerse backend, currently unimplemented.

This Phase 4 design therefore remains consistent with the same provisional reconstruction Phase 3 used. **Approving Phase 4 without supplying/ratifying real Phase 1/2 documents ratifies the reconstruction a second time** — decision `U-01` is re-listed as pending decision `P-01` in `10-risks-and-completion-report.md`.

## How to review (suggested order)

| # | File | Brief § | Deliverables covered |
|---|---|---|---|
| 1 | `01-backend-architecture-overview.md` | §9 D1–D2, §11(1–2), §13 | Architecture overview, principles, runtime topology, overall + module-dependency diagrams |
| 2 | `02-backend-module-architecture.md` | §4 | All 15 mandated modules: purpose, responsibilities, boundaries, dependencies; module responsibility matrix (D4); honest "not in v1 contract" rows |
| 3 | `03-service-repository-and-folder-structure.md` | §7, §9 D5–D6, §10 | Folder structure (design only, no files created), service/repository design, transaction & tenancy rules |
| 4 | `04-middleware-auth-security.md` | §8, §12, §11(7) | Middleware chain, authn/authz flow + diagram, RBAC enforcement, full security architecture (D7, D8, D18) |
| 5 | `05-ai-orchestration-architecture.md` | §5, §11(3–4) | AI request lifecycle, intent/context/conversation, agent & tool orchestration, validation, failure/retry, usage tracking |
| 6 | `06-geospatial-provider-ingestion-architecture.md` | §6, §11(5–6) | Provider-independent geospatial layer, ingestion, spatial processing, **data-integrity rules (no fabrication)** |
| 7 | `07-jobs-cache-database-architecture.md` | §7, §13, §11(8–9) | Background jobs, Redis caching strategy, Prisma/PostGIS integration, pooling, migrations |
| 8 | `08-api-mapping-errors-logging-scalability.md` | §8, §13, §9 D16–D20 | API-to-service mapping for every Phase 3 endpoint group, error strategy, logging/monitoring, scalability/performance |
| 9 | `09-adrs-and-traceability.md` | §14–15 | ADRs (context/decision/alternatives/consequences/status), requirement traceability matrix, risks summary |
| 10 | `10-risks-and-completion-report.md` | §17, §9 D21–D23 | Phase 4 review report: consistency/security/integrity/scalability reviews, risks, missing information, pending decisions, completion checklist |

Machine contract (unchanged, not modified by this phase): `../phase-3-api/openapi.yaml` — 58 paths / 77 operations (per Phase 3 report §1).

## Conventions inherited from Phase 3 (not re-decided here)

- Base URL `/api/v1`; snake_case JSON; UUID ids; single error envelope `{success:false,error:{code,message,details?,request_id}}`.
- Async-first: heavy work returns `202` + `Job` resource; clients poll (SSE is an *option evaluated* in ADR-B-09, not adopted silently).
- Access JWT 15 min + rotating opaque refresh cookie (`HttpOnly; Secure; SameSite=Lax`), reuse revokes family (Phase 3 ADR-003). Project roles evaluated DB-side per request.
- Non-members get `404` (existence hiding) on project-scoped resources; `401` ≠ `403` (Phase 3 `06-geospatial-provider-ingestion-architecture.md` §6.4).
- No endpoint, schema, or contract in Phase 3 is changed by Phase 4. Where Phase 4 needs a future extension point (chunked upload, SSE, direct analysis DSL, providers beyond satellite), it is recorded as an *additive candidate requiring approval*, never silently introduced.
