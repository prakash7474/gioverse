# 08 — ADRs, Traceability, Reviews & Completion Report (Deliverables 20–21, §19)

**Status: PENDING REVIEW – NOT APPROVED.**

This report closes Phase 5 design work only. It does **not** approve implementation. Phase 4 is also **PENDING REVIEW – NOT APPROVED**; Phase 5 inherits that blocker.

## 1. Architecture Decision Records (Deliverable 21)

| ID | Decision | Context | Alternatives | Consequences | Status |
|---|---|---|---|---|---|
| ADR-F-01 | Use React + TypeScript + Vite SPA (existing) | Repo already uses React/Vite/TS; authenticated research app, no SEO need | Next.js SSR, Remix | Simple alignment with existing code; no SSR complexity; requires client-side route guards and API bootstrapping | Proposed |
| ADR-F-02 | TanStack Query for server state; Zustand for small UI state | Phase 3 has many resource + async job flows; existing app has ad-hoc fetch/state | Redux Toolkit, SWR, Context-only | Clear server/UI separation; query invalidation fits jobs/mutations; adds deps (Phase 6) | Proposed |
| ADR-F-03 | Access token in memory; refresh via HttpOnly cookie | Phase 3 ADR-003/Phase 4 require cookie refresh + rotation; existing frontend stores token in localStorage | localStorage token (current), cookie-only access token | Better XSS token exposure posture; requires silent-refresh/single-flight logic; breaking change from ReqForge prototype | Proposed |
| ADR-F-04 | Typed API client with envelope/error normalisation | Phase 3 defines envelopes + single error shape; current client assumes `{data}` | per-page fetch, axios interceptors | One place for auth/retry/cancel/error mapping; migration needed for BC-1/BC-7 | Proposed |
| ADR-F-05 | Polling-first for async jobs (SSE adapter later if approved) | Phase 4 ADR-B-09 defers SSE; Phase 3 gives Job polling endpoints | SSE now, WebSockets | Simpler v1; no EventSource auth complexity now; near-real-time updates limited to poll interval | Proposed |
| ADR-F-06 | Map library: **MapLibre GL JS recommended (evidence-based default), pending human approval** | Existing GeoVerse-shaped code imports `maplibre-gl` in `frontend/src/components/maps/MapCanvas.tsx` and the map workspace composes it; `frontend/package.json` does not declare the dependency; no human approval exists | Leaflet (simpler GeoJSON/raster scope), support both (rejected: bundle/maintenance duplication), OpenLayers | Aligns with existing code evidence and supports GeoJSON/vector rendering; requires adding approved dependency in Phase 6 only after approval; Leaflet remains fallback if scope is reduced — P-F05 remains pending human approval | Proposed — **PENDING HUMAN APPROVAL** |
| ADR-F-07 | Feature-based folder structure with legacy ReqForge isolation | Existing code mixes GeoVerse-shaped and ReqForge-shaped UI | big-bang rewrite, flat structure | Preserves work; enables incremental migration; temporary duplication until P-F01 resolved | Proposed |
| ADR-F-08 | React Hook Form + Zod for form UX validation | Project/dataset/member forms need consistent validation and server-error mapping | manual state, Formik/Yup | Typed schemas, good perf; must not diverge from Phase 3 server rules | Proposed |
| ADR-F-09 | No direct provider/LLM calls from browser; provenance-first geospatial rendering | Phase 4 integrity rules; no weather/flood contracts in v1 | client-side provider calls | Prevents key leakage/fabrication; some categories unavailable until contracts exist | Proposed |
| ADR-F-10 | Route/role guards are UX only; backend is authorization authority | Phase 3/4 existence hiding and RBAC | frontend-only enforcement | Prevents false security; UI may briefly render loading then 404/403/401 | Proposed |

## 2. Requirement traceability matrix (Deliverable 20)

Traceability is against Phase 3 reconstructed `FR-01…FR-20` / BC-A…BC-H (provisional, P-01). "UI" means target Phase 5 design.

| FR | Requirement (reconstructed) | BC | Primary UI module/route | Key components/state | Phase 3 API dependency | Notes |
|---|---|---|---|---|---|---|
| FR-01 | Register account | A | Auth `/register` | RegisterForm, auth store | `POST /auth/register` | no invented fields |
| FR-02 | Login / session | A | Auth `/login` | LoginForm, session bootstrap | `POST /auth/login`, `GET /users/me` | memory token + cookie refresh |
| FR-03 | Logout / refresh | A | profile menu / bootstrap | SessionExpiredDialog | `POST /auth/refresh`, `/auth/logout` | single-flight refresh |
| FR-04 | View/update profile | A | `/settings/profile` | ProfileForm | `GET/PATCH /users/me` | self only |
| FR-05 | Create/list/view/update projects | B | `/projects`, `/projects/:id` | ProjectList/Card/Form | `/projects*` | pagination/filter |
| FR-06 | Manage project members/roles | B | `/projects/:id/members` | MembersTable, RoleSelect | `/projects/{id}/members*` | 404 hiding |
| FR-07 | Upload dataset | C | `/projects/:id/datasets` | UploadDialog, progress | `POST /projects/{id}/datasets` | multipart |
| FR-08 | List/get dataset/preview/download | C | datasets pages | DatasetTable, Preview, Download | `/datasets*` | status badges |
| FR-09 | Map config/layers CRUD | C | `/projects/:id/map` | MapCanvas, LayerPanel | `/map-config`, `/map/layers*` | server-owned config |
| FR-10 | Create/list/get assistant conversations/messages | D | `/projects/:id/assistant` | ChatThread, Composer | `/assistant/*` | sync v1 |
| FR-11 | Submit message / get AI result | D | assistant | MessageResultRenderer, JobResultCard | messages endpoint (+jobs) | no LLM direct call |
| FR-12 | Create/list/get analysis | E | `/projects/:id/analyses` | AnalysisForm/List/Detail | `/analyses*` | 202 job |
| FR-13 | Get analysis result / retry | E | analysis detail | Result view, Retry action | `/analyses/{id}/result`, `/retry` | job polling |
| FR-14 | Create/list/get/download report | F | `/projects/:id/reports` | ReportViewer | `/reports*` | async generation |
| FR-15 | List/get jobs | E | jobs/project views | JobStatusList | `/jobs*` | poll terminal states |
| FR-16 | Satellite search | G | `/projects/:id/satellite` | AoiForm, ResultsTable, Map preview | `/satellite/search` | provenance labels |
| FR-17 | Notifications list/read | H | bell + `/notifications` | NotificationList | `/notifications*` | unread count |
| FR-18 | Admin users/jobs/settings | A/H | `/admin/*` | Admin tables/forms | `/admin/*` | system_admin only |
| FR-19 | Audit events (admin/project scope) | H | `/admin/audit` | AuditTable | `/admin/audit-events`, project audit if allowed | P-F02 scope |
| FR-20 | Health/openapi/docs (support) | platform | `/help`, ops | ApiInfoPanel | `/health`, `/openapi.json` (if exposed) | P-10 |

### Brief modules with no v1 contract mapping (explicit)

| Brief module | Status | Action |
|---|---|---|
| Organization Management UI | No Phase 3 resource/endpoint | Placeholder only; no fake org switcher data (P-01) |
| Requirement Engineering / Domain Modeling / DB Design Visualization workspaces (GeoVerse-native) | No GeoVerse v1 Phase 3 endpoints | Existing ReqForge workspace preserved as legacy; not presented as GeoVerse contract implementation (P-F01) |
| Weather/rainfall/flood/disaster/environment/air-quality/water/urban/coastal provider panels | No Phase 3 provider endpoints; integrity risk | Show unavailable/not-contracted state; never fabricate (P-07) |

## 3. Reviews (§19)

### 3.1 Completed frontend architecture deliverables
All 21 deliverables are produced in `00`–`08` (see index). All 8 required Mermaid diagrams are included.

### 3.2 Backend compatibility review
Compatible with Phase 4 target: same `/api/v1` contract, same auth/session model, same async job model, same RBAC/existence-hiding rules, same no-direct-provider rule. Polling-first aligns with ADR-B-09. No backend changes requested.

### 3.3 API contract consistency review
All mapped UI actions reference Phase 3 endpoint groups. No new endpoints/fields invented. BC-1…BC-7 migration impacts are called out (envelope, snake_case, id format, auth mechanism, project detail shape). Legacy ReqForge `/api` usage is flagged as non-conformant for GeoVerse v1.

### 3.4 UI/UX design review
Design system defines tokens, typography, spacing, core components, and states. Interaction patterns are consistent (list/detail/form/map/chat). Provenance labels are mandatory for geospatial results.

### 3.5 Responsive design review
Desktop/tablet/mobile behaviours defined for shell, tables, map, chat, and forms. Touch target/focus rules included. No mobile-clipped primary action allowed.

### 3.6 Accessibility review
WCAG 2.2 AA baseline for non-map flows; keyboard/focus/labels/live regions defined; map alternatives (text panel/table/skip link) defined. Full audit is Phase 7 work.

### 3.7 Security review
Memory-only access token, HttpOnly refresh cookie, no provider keys in frontend, XSS-safe rendering rules, file upload UX limits, request-id-only error display, backend-enforced authz. Frontend guards are UX only.

## 4. Identified risks

| Risk | Impact | Mitigation |
|---|---|---|
| Phase 4/Phase 1-2 not approved (P-01) | Frontend may be designed against wrong reconstruction | Keep status PENDING; do not implement |
| ReqForge vs GeoVerse product split unresolved (P-F01) | Route/component confusion, duplicate effort | Isolate legacy workspace; single product decision before Phase 6 |
| Existing frontend uses localStorage token + `/api` + `{data}` | Security/contract mismatch | ADR-F-03/F-04 migration plan in Phase 6 |
| Map library not human-approved (P-F05) | Bundle/feature mismatch if wrong package is installed | Use **MapLibre GL JS as evidence-based default recommendation** (matches existing `frontend/src/components/maps/MapCanvas.tsx` import) but do not install/implement until human approval; Leaflet fallback only by explicit decision |
| No weather/flood/etc. contracts | Pressure to fake panels | Keep unavailable/extension-only; provenance rules |
| Large GeoJSON/map performance | UI freeze on big datasets | server-side simplification/pagination; warnings; lazy load |
| Accessibility gaps in map canvas | Non-pointer users blocked | text alternatives, keyboard controls for panels/layers |
| Async jobs without SSE | stale status perception | polling intervals + manual refresh + clear status timestamps |

## 5. Missing information / pending decisions

| ID | Decision / missing info | Needed before | Evidence-based default (NOT approved) |
|---|---|---|---|
| P-01 | Ratify/supply real Phase 1/2 docs (carried) | Phase 6 schema/implementation | None — source documents missing (`../missing-source-report.md`). |
| P-F01 | Product direction: keep ReqForge workspace as legacy module, migrate, or separate product | Phase 6 routing/code decisions | None — human product decision required. |
| P-F02 | Project-level audit endpoint availability for non-admin owners (Phase 3 allows admin/system) | audit UI scope | None — contract/permission ruling required. |
| P-F03 | Password reset/forgot-password contract exists? | auth UI | None — Phase 3 contract coverage must be confirmed by human. |
| P-F04 | CSRF mechanism chosen (custom header vs token) per Phase 4 P-02 | refresh/logout implementation | Custom-header/same-origin check is the Phase 3 U-02 / Phase 4 P-02 default; **PENDING HUMAN APPROVAL**. |
| P-F05 | Map library: Leaflet or MapLibre | Phase 6 dependency/install | **MapLibre GL JS recommended** because existing GeoVerse-shaped code imports `maplibre-gl` (`frontend/src/components/maps/MapCanvas.tsx`); `frontend/package.json` lacks dependency; **PENDING HUMAN APPROVAL**. |
| P-F06 | Markdown/rich-text sanitiser choice for AI/report content | Phase 6 rendering | No evidence-based selection; **PENDING HUMAN APPROVAL**. |
| P-F07 | File upload progress/chunking UX (depends P-05 backend) | dataset upload UI | Single PUT per Phase 3 D3–D5 for v1; chunked/resumable additive only after backend decision (P-05); **PENDING HUMAN APPROVAL**. |
| P-F08 | SSE adoption for jobs/assistant (ADR-B-09) | real-time UI | Polling-first per Phase 3 OP-01/Job model and Phase 4 ADR-B-08/B-09; SSE additive only after approval; **PENDING HUMAN APPROVAL**. |
| P-F09 | Notification delivery model (polling interval vs SSE) | notifications UI | Polling-first consistent with P-F08/Phase 4 ADR-B-09; no SSE contract approved; **PENDING HUMAN APPROVAL**. |
| P-F10 | Any approved weather/flood/environmental provider contracts | geospatial category panels | No provider/licence/contract evidence found; unavailable in v1; **PENDING HUMAN APPROVAL**. |
| P-10 | `/openapi.json` exposure in non-prod/prod | API docs UI | Phase 3 U-10 recommends internal/authenticated only in prod; **PENDING HUMAN APPROVAL**. |

## 6. Phase 5 completion checklist

- [x] Existing project structure inspected (frontend + backend docs + Phase 3/4).
- [x] Phase 3 and Phase 4 deliverables read and treated as source of truth.
- [x] Missing Phase 1/2 GeoVerse docs reported (not invented).
- [x] Phase 4 not-approved status reported (not treated as approved).
- [x] All 21 required deliverables documented.
- [x] All 8 required Mermaid diagrams included with explanations.
- [x] Frontend stack evaluated with rationale/alternatives/limitations.
- [x] Routes/modules mapped to Phase 3 API groups; no endpoints invented.
- [x] Auth/accessibility/responsive/error/security strategies defined.
- [x] Geospatial provenance/no-fabrication rules defined.
- [x] Folder structure designed only; no implementation files created.
- [x] No backend/API/schema/config/code changes made.
- [ ] Human review and explicit approval of Phase 5 — **PENDING**.
- [ ] Human rulings on P-01, P-F01..P-F10 and carried P-02..P-10 as applicable — **PENDING**.

## 7. Final gate

**PENDING REVIEW – NOT APPROVED**

Do not proceed to Phase 6. Do not implement frontend code. Do not install packages. Do not modify existing application code or backend/API/schema. Wait for explicit human approval.
