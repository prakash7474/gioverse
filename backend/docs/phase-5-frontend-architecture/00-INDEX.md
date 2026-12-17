# Phase 5 — Frontend Architecture Design: Index & Reading Guide

| Item | Value |
|---|---|
| Project | GeoVerse (spelled *Gioverse* in Phase 3 docs) — AI-Powered Software Engineering and Geospatial Intelligence Platform |
| Phase | 5 of 8 — Frontend Architecture (**design only**) |
| Status | **PENDING REVIEW – NOT APPROVED** |
| Approval gate | No Phase 6 (Implementation), no frontend code generation, no package installs, no config changes, and no test/deployment work may start until a human explicitly approves this design or requests changes. See `08-adrs-traceability-and-completion-report.md`. |
| Primary sources of truth | Phase 3 API contract (`../phase-3-api/`, especially `openapi.yaml`, `03-endpoint-catalogue.md`, `04-contracts.md`, `06-auth-and-rbac.md`, `07-validation-errors-pagination.md`) and Phase 4 backend architecture (`../phase-4-backend-architecture/`, especially `00-INDEX.md`, `01-...md`, `04-...md`, `05-...md`, `06-...md`, `08-...md`, `10-...md`). |
| Scope restriction | Documentation and diagrams only. No React components, no production source code, no package installs, no existing application code modified, no backend/API/schema changes. |

## ⚠ Prerequisite / approval finding (must be read first)

1. **Phase 4 is not approved.** `../phase-4-backend-architecture/00-INDEX.md` and `10-risks-and-completion-report.md` state **PENDING REVIEW – NOT APPROVED**. This Phase 5 design is therefore **provisional** and must not be treated as approved or as authorisation for implementation. Any Phase 4 change required by review propagates into this design.
2. **Phase 1 and Phase 2 GeoVerse deliverable documents are still missing from the repository** (carried forward G-01 / P-01). Phase 3 reconstructed requirements `FR-01…FR-20` and bounded contexts `BC-A…BC-H`; Phase 4/5 inherit that reconstruction. Approving Phase 5 without supplying/ratifying real Phase 1/2 ratifies the reconstruction again.
3. **Existing frontend is a ReqForge-oriented prototype, not the approved GeoVerse v1 contract surface.** Evidence inspected: `frontend/package.json` (React 19, Vite 8, React Router 7, Tailwind 4, lucide-react only), `frontend/src/App.tsx` (routes: dashboard/projects/project detail/database/SRS/settings), `frontend/src/services/api.ts` (`/api` base, bearer token, `{data}` style, SRS/domain/DB-design endpoints), `frontend/src/types/index.ts` (SRS/domain/rules/risks types), and the presence of GeoVerse-shaped-but-unrouted components/pages/services (`frontend/src/components/maps/*`, `charts/*`, `chat/*`, `datasets/*`; `frontend/src/pages/MapWorkspacePage.tsx`, `AssistantPage.tsx`, `AnalysisPage.tsx`, `SatellitePage.tsx`, `DataExplorerPage.tsx`, `ReportsPage.tsx`; `frontend/src/services/maps.ts`, `assistant.ts`, `analysis.ts`, `satellite.ts`). This is a **conflict to resolve by decision**, not silently: Phase 5 defines the target GeoVerse frontend architecture aligned to Phase 3/4; existing ReqForge code remains preserved and untouched.

**Repair audit note (2026-04-10):** Repository search confirmed Phase 1/2 source docs and an original approved Phase 3 contract are missing (`../missing-source-report.md`). Phase 3 is explicitly marked **PROVISIONAL — NOT APPROVED**. Architecture-decision evidence was reconciled where safe (see `08-adrs-traceability-and-completion-report.md` §1/§5): MapLibre GL JS is the evidence-based map-library candidate because existing GeoVerse-shaped map code imports `maplibre-gl` (`frontend/src/components/maps/MapCanvas.tsx`) though the dependency is not declared in `frontend/package.json`; CSRF/upload/SSE defaults are aligned to Phase 3/4 evidence. No decision is human-approved by this repair.

## How to review (suggested order)

| # | File | Deliverables covered |
|---|---|---|
| 1 | `01-frontend-architecture-overview.md` | D1 overview, D2 overall architecture diagram, technology stack decisions, principles, backend/API compatibility constraints |
| 2 | `02-navigation-routes-and-modules.md` | D3 navigation, D4 page/route structure, D5 module architecture, navigation + component-hierarchy diagrams |
| 3 | `03-component-design-system-and-folder-structure.md` | D6 component architecture, D7 UI/UX design system, D8 folder structure (design only) |
| 4 | `04-state-api-and-security.md` | D9 state management, D10 API integration, D15 auth/authz UI flow, D19 frontend security, state/API diagrams |
| 5 | `05-ai-chat-workspace-architecture.md` | D11 AI chat interface, D13 software-engineering workspace, AI chat flow diagram |
| 6 | `06-geospatial-workspace-map-chart-architecture.md` | D12 geospatial workspace, D14 map/chart/document visualization, geospatial flow diagram |
| 7 | `07-ux-accessibility-responsive-errors.md` | D16 error/loading states, D17 responsive design, D18 accessibility |
| 8 | `08-adrs-traceability-and-completion-report.md` | D20 traceability matrix, D21 ADRs, reviews, risks, missing info, pending decisions, completion checklist |

## Conventions inherited (not re-decided here)

- Phase 3 API: base `/api/v1`, snake_case JSON, UUID ids, single error envelope `{success:false,error:{code,message,details?,request_id}}`, collection envelopes `{data, pagination|meta}` / cursor `{data, meta}`, async `202 + Job` (OP-01). No endpoint/contract change.
- Phase 4 backend: access JWT in memory (not localStorage) + refresh via `HttpOnly; Secure; SameSite=Lax` cookie; non-member project resources return `404` (existence hiding); RBAC enforced server-side; SSE optional only if later approved (ADR-B-09); no geospatial fact fabrication.
- Frontend rule: **backend enforces real authorization**. Frontend route guards and role-based rendering are UX only.

## Diagram index (8 required)

| Required diagram | Location |
|---|---|
| Overall Frontend Architecture | `01-frontend-architecture-overview.md` §1.4 |
| Application Navigation Flow | `02-navigation-routes-and-modules.md` §2.4 |
| Component Hierarchy | `02-navigation-routes-and-modules.md` §2.6 |
| Authentication Flow | `04-state-api-and-security.md` §4.6 |
| AI Chat Interaction Flow | `05-ai-chat-workspace-architecture.md` §5.4 |
| Geospatial Workspace Flow | `06-geospatial-workspace-map-chart-architecture.md` §6.4 |
| Frontend-to-Backend API Communication | `04-state-api-and-security.md` §4.5 |
| State Management Architecture | `04-state-api-and-security.md` §4.2 |
