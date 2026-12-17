# Missing Source / Provisional Contract Report (GeoVerse)

**Status:** REPAIR SUPPORT DOCUMENT — NOT A PHASE 1/2 SOURCE, NOT AN APPROVAL  
**Date:** 2026-04-10  
**Scope:** Documentation audit/repair support only. No requirements, contracts, schemas, or approvals are invented.

## 1. Repository search performed (evidence)

Searched the repository (including `docs/`, `backend/`, `frontend/`, and `*.md` files) for Phase 1/2 requirement/domain-model deliverables and for an original approved Phase 3 REST API contract.

Observed:
- `docs/` is empty.
- `backend/docs/` contains only `phase-3-api/`, `phase-4-backend-architecture/`, and `phase-5-frontend-architecture/`.
- No files matched Phase 1/2 / requirement-analysis / domain-model naming patterns outside node_modules.
- The only Phase 3 contract artefacts found are `backend/docs/phase-3-api/*` (including `openapi.yaml`) and they explicitly state the domain was reconstructed from frontend evidence because Phase 1/2 docs are absent (see `phase-3-api/00-INDEX.md`, `01-architecture-overview.md` §2 G-01, `10-completion-report.md` U-01).
- No separate "original approved Phase 3 REST API contract" document was found.

## 2. Missing source documents

| Missing document | Status | What was found instead | Why it cannot be treated as the source |
|---|---|---|---|
| Phase 1 – Requirement Analysis (approved) | PENDING SOURCE DOCUMENT | Phase 3 reconstruction `FR-01..FR-20` and frontend/domain evidence references | Reconstruction is provisional and explicitly unratified; it is not an approved Phase 1 deliverable. |
| Phase 2 – Domain Modeling and Database Architecture (approved) | PENDING SOURCE DOCUMENT | Phase 3 reconstructed bounded contexts `BC-A..BC-H` and entity notes; ReqForge Prisma/SQLite schema in `frontend/server/prisma/schema.prisma` (different product) | Reconstructed BC model is provisional; ReqForge schema is a different product/contract and must not be treated as GeoVerse Phase 2 approval. |

## 3. Exact information required to recover Phase 1

To recover/approve Phase 1 without invention, provide the original approved artefact(s) containing at minimum:
- Project scope statement and explicit out-of-scope list.
- Functional requirements (with IDs) for: identity/auth/profile, project workspace, dataset upload/management, map/layers, AI assistant/GIS workflow, analysis/jobs/results, reports, satellite search/indexing, notifications, admin/audit/settings.
- Non-functional requirements: security, privacy, performance/SLO targets, availability, scalability, accessibility, compliance/licensing constraints.
- User roles/personas and permission rules.
- External system constraints (providers, data licences, regions, retention, audit requirements).
- Acceptance criteria / approval record (who approved, when, version).

## 4. Exact information required to recover Phase 2

To recover/approve Phase 2 without invention, provide the original approved artefact(s) containing at minimum:
- Domain model / bounded-context model with entity definitions and relationships.
- Authoritative glossary (especially `Project`, `Analysis`, `Job`, `Dataset`, `Layer`, `Workflow`, `Organization` if in scope).
- Relational/database schema (tables, columns, types, keys, constraints, indexes) including PostGIS geometry decisions.
- State machines/lifecycle rules for Project, DatasetUpload/Dataset, Analysis, Job, Report, Notification.
- Multi-tenancy/organization model decision (in-scope or explicitly out-of-scope).
- Data classification/retention/audit requirements.
- Migration/versioning strategy and approval record.

## 5. Phase 3 contract status (original approved contract not found)

| Item | Status | Evidence | Repair action taken |
|---|---|---|---|
| Original approved Phase 3 REST API contract | PENDING SOURCE DOCUMENT | Only reconstructed Phase 3 docs found under `backend/docs/phase-3-api/`; no other approved contract found. | No API spec changes made. Phase 3 docs were marked PROVISIONAL / NOT APPROVED where safe. |
| `backend/docs/phase-3-api/openapi.yaml` | PROVISIONAL — NOT APPROVED | Contract content is reconstruction-based (U-01). | **Not modified** (API contract/spec changes prohibited by this repair task). |
| Phase 3 markdown docs (`00-INDEX.md`, `10-completion-report.md`) | PROVISIONAL — NOT APPROVED | Already contained reconstruction caveats; status banner was not explicit. | Minimal status-banner clarification added; contract content preserved. |

## 6. Safe handling rule

Until Phase 1/2 sources are supplied or the reconstruction is explicitly ratified by a human:
- Do not treat FR/BC reconstruction as approved requirements.
- Do not treat the Phase 3 OpenAPI/endpoint catalogue as an originally approved contract.
- Do not silently modify API contracts or schemas to "fit" missing requirements.
- Keep Phase 4/5 architecture designs as PENDING REVIEW – NOT APPROVED.
