# Phase 3 — REST API Contract Design: Index & Reading Guide

| Item | Value |
|---|---|
| Project | Gioverse — AI GIS Platform (natural-language GIS / remote-sensing) |
| Phase | 3 of 4+ — REST API Architecture & Contracts (**design only, no implementation**) |
| Status | **PROVISIONAL — RECONSTRUCTED CONTRACT; PENDING REVIEW – NOT APPROVED** (original approved Phase 3 contract not found in repo; do not treat as approved; do not proceed to implementation) |
| API version designed | `v1` (URL versioning, ADR-001) |
| Contract format | OpenAPI 3.1 (`openapi.yaml` in this folder) |
| Stack evidence in repo | React/Vite frontend (commit `7563b12` on `main`, `frontend/`); new empty Express/TypeScript backend skeleton at repo root (`package.json` → `express ^5.3.0`, `tsx`, `typescript`); `src/` is empty |

## How to review (suggested order)

| # | File | Brief § | Deliverable(s) |
|---|---|---|---|
| 1 | `01-architecture-overview.md` | §1–2, §10, §17 | D1 API Architecture Overview; D13 Versioning; Phase 1/2 reconstruction & gap analysis |
| 2 | `02-resource-inventory.md` | §2 | D2 Resource Inventory |
| 3 | `03-endpoint-catalogue.md` | §3, §4, §6 | D3 Endpoint Catalogue; D4 Method/Status Matrix; D6 CRUD Matrix |
| 4 | `04-contracts.md` | §5 | D5 Request/Response Contracts (field tables + examples) |
| 5 | `05-business-operations.md` | §4 | D7 Business Operation Specifications |
| 6 | `06-auth-and-rbac.md` | §7 | D8 Auth API Design; D9 Role–Permission–Endpoint Matrix |
| 7 | `07-validation-errors-pagination.md` | §8, §9 | D10 Validation; D11 Error Handling; D12 Pagination/Filtering/Sorting |
| 8 | `08-security-integrations-relationships.md` | §11–13 | D14 Security; D15 Relationships; D16 External Integrations |
| 9 | `openapi.yaml` | §14 | D17 OpenAPI 3.1 Specification (Swagger-UI-ready) |
| 10 | `09-traceability-and-adrs.md` | §15, §17 | D18 Traceability Matrix; D19 ADRs |
| 11 | `10-completion-report.md` | §18 | Phase 3 completion report, unresolved decisions, risks, Phase 4 recommendation |

## Conventions used throughout

- **Base URL:** `/api/v1` (dev proxy already forwards `/api` → `http://localhost:8000`; see §10/ADR-001 for the `v1` migration note).
- **JSON:** snake_case fields (`project_id`, `created_at`) — see ADR-004 for the deliberate rename from the frontend's camelCase mock types, and the migration table in `04-contracts.md` §9.
- **IDs:** opaque string UUIDs in the real API. The mock's prefixed ids (`prj_101`, `ds_102`, …) are **not** carried over.
- **Errors:** single envelope `{ success:false, error:{ code, message, details?, request_id } }` (§8 / `07-…md`). No stack traces, ever.
- **Success envelope:** bare resource for single items; `{ data[], pagination|meta }` for collections (`07-…md` §5). The legacy mock returned bare arrays — flagged as breaking change BC-1.
- **No implementation code** is produced in Phase 3: no controllers, services, routes, DB code or frontend code. The OpenAPI file and examples are contracts, not runnable backend code.

## ⚠ Critical prerequisite finding (read first)

No Phase 1 or Phase 2 deliverable documents exist in this repository (working tree contains only `package.json`, `tsconfig.json`, an empty `src/`, and the committed `frontend/` app from commit `7563b12`). This Phase 3 design therefore **reconstructs** the domain from the only approved artefact available — the frontend's domain types (`frontend/src/types/index.ts`), its service layer (`frontend/src/services/*.ts`) and its mock store (`frontend/src/services/mock/store.ts`). Every reconstructed requirement is tagged `FR-*` in `09-traceability-and-adrs.md` and is **provisional** until the real Phase 1/2 documents are supplied or these reconstructions are ratified. Unresolved items are listed in `10-completion-report.md` §3 (U-01…U-10). See `01-architecture-overview.md` §2 for the full inconsistency/gap catalogue (G-01…G-12).

**Repair audit note (2026-04-10):** Repository search found no original approved Phase 3 contract and no Phase 1/2 source documents. See `../missing-source-report.md` for evidence and required recovery information. This contract remains **PROVISIONAL — NOT APPROVED**.
