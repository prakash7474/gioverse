# 01 — Frontend Architecture Overview (Deliverables 1–2)

## 1.1 Purpose

This document defines the target frontend architecture for GeoVerse v1, aligned to the Phase 3 REST contract and Phase 4 backend design. It is **design only**. The existing frontend codebase is inspected evidence; it is not modified by this phase.

## 1.2 Design principles

1. **Contract-first:** UI renders Phase 3 resources/DTOs; no invented endpoints/fields. Breaking frontend assumptions (BC-1…BC-7, Phase 3) are migration items, not silent backend changes.
2. **Feature-oriented modularity:** code is organised by domain feature (`projects`, `datasets`, `assistant`, `analysis`, `reports`, `maps`, `satellite`, `admin`) plus shared platform layers (`app`, `components`, `api`, `store`, `lib`).
3. **Server-state / UI-state split:** remote data is server state (TanStack Query target); ephemeral view state stays local; only small cross-route context is global.
4. **Secure-by-default UI:** tokens never in persistent storage; route/element gating is UX only; backend enforces authz/existence hiding (`404` for non-member project resources).
5. **Progressive disclosure for heavy work:** async jobs (`202 + Job`) render as tracked operations with polling (SSE only if later approved, ADR-B-09).
6. **Geospatial truthfulness:** observations, forecasts, satellite estimates, historical data, predictions, and simulated data are visually distinct labels; unavailable provider data is shown as unavailable, never fabricated or shown as live.
7. **Accessible, responsive, calm UI:** desktop-first research workspace, fully usable on tablet/mobile; keyboard/screen-reader support for non-map workflows; map has accessible alternatives.
8. **Preserve existing work:** ReqForge prototype routes/components remain in place until an approved migration plan replaces them; GeoVerse target routes are additive in design.

## 1.3 Technology stack (evaluation)

| Area | Decision (target) | Purpose | Alternatives | Benefit | Limitation / constraint | Integration note |
|---|---|---|---|---|---|---|
| Framework | React 19 + TypeScript | Component UI, typed contracts | Vue, Svelte | Matches existing repo; strong typing for OpenAPI DTOs | Requires discipline to avoid prop-drill/giant contexts | Keep TS strict; generate/hand-map DTO types from Phase 3 |
| Build | Vite (existing) | Dev server, build | Next.js, CRA | Already in repo; simple SPA | No SSR; SEO irrelevant for authenticated app | Keep `/api` proxy for dev; prod uses same-origin or configured API origin |
| Styling | Tailwind CSS 4 (existing) | Utility styling, tokens | CSS Modules, MUI | Already in repo; fast consistent UI | Class noise; needs design tokens | Centralise tokens in `styles/tokens.css` / Tailwind theme |
| Routing | React Router 7 (existing) | Nested routes, guards | TanStack Router | Already in repo | Type-safe params weaker than TanStack Router | Use data-router layout routes for shell/guards |
| Server state | TanStack Query (React Query) | Fetch/cache/retry/polling/invalidation | SWR, manual fetch | Natural fit for Phase 3 resources + Job polling | New dep; cache key discipline required | Use only for server state; polling for `/jobs/:id` |
| Local/global UI state | Zustand (small stores) | UI/map/chat ephemeral state | Redux Toolkit, Context only | Minimal boilerplate; avoids large context rerenders | Another dep; must not duplicate server state | Stores: auth session, ui shell, map view, chat composer; *not* resource caches |
| Forms | React Hook Form | Complex project/dataset forms | Formik, uncontrolled only | Good perf, easy validation | Learning curve small | Use for create/edit project, dataset upload metadata, profile |
| Validation | Zod | Client-side schema validation | Yup, manual | Typed schemas align with DTOs | Must mirror Phase 3 constraints, not replace backend validation | Share constraints (lengths/enums) with generated contract types where possible |
| Maps | Leaflet (+ react-leaflet) **or** MapLibre GL JS | Interactive map/layers | OpenLayers, Cesium | Leaflet is lightweight (already implied by existing components); MapLibre for vector tiles | Leaflet weaker for vector tiles; MapLibre heavier | **Decision pending (P-F05):** Leaflet for v1 GeoJSON/WMS-style overlays if sufficient; MapLibre if vector basemap/tiles needed. Do not add both. |
| Charts | Recharts (existing components reference charts; dep not in package.json) | Dashboard/analysis charts | ECharts, Chart.js | Simple React charts | Limited for very large datasets | Lazy-load chart routes; use for summaries, not giant point clouds |
| Icons | lucide-react (existing) | Consistent icons | Heroicons | Already in repo | none | Keep |
| HTTP client | Typed `fetch` wrapper (existing pattern) evolved | Auth header/cookie refresh/error mapping | axios | No extra dep; full control | Must implement refresh/retry carefully | Single client owns 401 refresh, envelope unwrap, error normalisation |

**Not added blindly:** Redux (unneeded), heavy UI kit (conflicts with existing Tailwind), SSR framework (no need), map+chart libs beyond one chosen map lib + Recharts.

## 1.4 Overall frontend architecture (required diagram)

```mermaid
flowchart TB
    subgraph Browser["Browser (GeoVerse SPA)"]
        Shell["App Shell<br/>Sidebar + Topbar + Breadcrumb + Outlet"]
        Guards["Route Guards (UX only)<br/>AuthGuard / RoleGuard / ProjectGuard"]
        Pages["Route Pages / Feature Screens"]
        Features["Feature Modules<br/>projects · datasets · maps · assistant · analyses · reports · satellite · notifications · admin"]
        Shared["Shared UI Components<br/>common · layout · forms · tables · feedback"]
        Viz["Visualization Layer<br/>MapCanvas/LayerPanel · Charts · Document/Report Viewer"]
        State["State Layer<br/>TanStack Query (server state) + Zustand (UI state) + RHF (form state)"]
        Api["API Client Layer<br/>request builder · auth refresh · error normaliser · cancellation · typed DTOs"]
    end

    subgraph Backend["Phase 4 Backend (trusted authority)"]
        API["/api/v1 REST API<br/>Auth · Projects · Datasets · Assistant · Analyses · Reports · Jobs · Notifications · Users · Admin"]
        Jobs["Async Jobs (202 + Job)"]
        Providers["External providers via backend only<br/>LLM / Satellite / Storage"]
    end

    User((User)) --> Shell
    Shell --> Guards --> Pages --> Features
    Features --> Shared
    Features --> Viz
    Features --> State
    State --> Api
    Api -->|"HTTPS JSON + cookies"| API
    API --> Jobs
    API --> Providers
    Api -->|"401 -> refresh once -> retry"| API
    Api -->|"normalised ApiError"| State
```

**Explanation.** The SPA renders a single app shell with guarded routes. Feature modules own screens and feature components; they consume shared UI primitives and visualisation components. TanStack Query owns server state (fetch/cache/invalidate/poll); Zustand owns small UI state (map viewport, layer toggles, chat draft, shell state). A single API client handles base URL, credentials/cookie refresh, JSON envelope parsing, RFC7807-like Phase 3 error normalisation, cancellation, and typed DTOs. The backend remains the security/integrity authority: the frontend never calls LLM/satellite providers directly and never treats client-side permission checks as enforcement.

## 1.5 Backend/API compatibility constraints (must hold)

| Constraint | Source | Frontend implication |
|---|---|---|
| Base `/api/v1`, snake_case, UUID ids | Phase 3 ADR-001/004 | New typed client + DTO mappers; do not keep ReqForge `/api` shape for GeoVerse resources |
| Error envelope `{success:false,error:{code,message,details?,request_id}}` | Phase 3 §07 | Normalise to `ApiError {status,code,message,details,requestId}` for UI |
| List envelopes `{data,pagination}` / `{data,meta}` | Phase 3 §07 / BC-1 | Generic list hooks; no bare-array assumption |
| Auth: access JWT 15m + refresh HttpOnly cookie; logout revokes; reuse detection | Phase 3 ADR-003, Phase 4 §04 | Access token in memory; `credentials: include` for refresh/logout; silent refresh on 401 once |
| Existence hiding: non-member project resource → `404` | Phase 3 §06.4 | UI treats 404 as "not found/no access" without leaking existence |
| Async jobs: analysis `202 Job`, report `202 Job` | Phase 3 OP-01/OP-07 | Job tracker/polling UI; no fake synchronous completion |
| Analysis/satellite requests validated server-side (dataset belongs to project; bbox/limit) | Phase 3 §05/07 | Client pre-validates for UX, server is authoritative |
| No provider/LLM calls from browser | Phase 4 §05/06 | All AI/geospatial actions go through GeoVerse API |
| SSE not adopted by default | Phase 4 ADR-B-09 | Polling first; `EventSource` adapter only behind feature flag after approval |
| No weather/rainfall/flood/environmental observation endpoints in v1 contract | Phase 3 gap / Phase 4 §06.5 | Those categories are "not available in v1 contract" UI states, not fabricated data panels |

## 1.6 Existing-frontend reconciliation (evidence, no code change)

| Existing item | Evidence | Target GeoVerse action |
|---|---|---|
| ReqForge routes/pages (`/projects/:id/database`, `/srs`, discovery/SRS/domain/rules/risks) | `App.tsx`, `services/api.ts`, `types/index.ts` | Preserve untouched. Map to "Software Engineering Workspace (legacy ReqForge)" only if product decision keeps it; otherwise isolate under legacy namespace in migration plan (P-F01). |
| GeoVerse-shaped pages/services present but unrouted (`MapWorkspacePage`, `AssistantPage`, `AnalysisPage`, `SatellitePage`, `DataExplorerPage`, `ReportsPage`, `services/maps|assistant|analysis|satellite`) | `frontend/src/pages/*`, `services/*` | Primary candidates for Phase 6 alignment to Phase 3 contracts; do not assume they match contract until reconciled. |
| Auth stores token in localStorage (`services/client.ts` pattern implied by `api.ts` bearer use) | existing auth context/service style | Target moves to memory + refresh cookie (breaking change; migration note in §04). |
| `/api` base and `{data}` envelope | `services/api.ts` | Target `/api/v1` + Phase 3 envelopes. |
| Missing deps for preferred stack (TanStack Query, Zustand, RHF, Zod, Leaflet/MapLibre, Recharts) | `frontend/package.json` has none | Phase 6 installs only approved deps; Phase 5 records decision rationale. |
