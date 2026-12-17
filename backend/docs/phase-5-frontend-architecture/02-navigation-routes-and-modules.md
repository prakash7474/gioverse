# 02 — Navigation, Routes & Frontend Module Architecture (Deliverables 3–6a)

## 2.1 Application shell (layout)

The GeoVerse target shell (desktop first, responsive down to mobile):

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Top bar: brand · project selector · global search (optional) · jobs/    │
│          notifications · help · user profile menu                        │
├──────────────┬───────────────────────────────────────────────────────────┤
│ Sidebar      │ Breadcrumbs                                               │
│ (role-aware) │ Main content area (route outlet)                          │
│ - Dashboard  │                                                           │
│ - Projects   │  [page header + actions]                                  │
│ - Workspace  │  [content / map / chat / tables / forms]                  │
│ - Data       │                                                           │
│ - Assistant  │                                                           │
│ - Reports    │                                                           │
│ - Admin*     │  (toasts/notifications overlay)                           │
│ - Settings   │                                                           │
└──────────────┴───────────────────────────────────────────────────────────┘
* admin only
```

Rules:
- **Sidebar** shows only routes the current role may use; hidden items are not security.
- **Project selector** sets active project context for project-scoped workspaces (datasets/maps/assistant/analyses/reports). Project-scoped routes also carry `:projectId` in URL (source of truth).
- **Organization switcher** is **not rendered in v1** because Phase 3 has no organisation resource/endpoint (P-01/P-07). Reserve a slot only as an extension point.
- **Notification area**: bell + unread count from `/notifications/unread-count`; panel lists `/notifications`.
- **Breadcrumbs**: `Home / Projects / {project} / Datasets / {dataset}` (ids resolved to names from cached server state).
- **Mobile**: sidebar collapses to drawer; top bar keeps project selector + menu; map/chat use full-height panels.

## 2.2 Route structure (Deliverable 4)

| Route | Page | Auth | Role/permission (UX gate) | Primary Phase 3 APIs |
|---|---|---:|---|---|
| `/login` | Login | public | none | `POST /auth/login` |
| `/register` | Register | public | none | `POST /auth/register` |
| `/password/forgot` | Forgot password (if supported) | public | none | *no v1 endpoint* — hidden unless approved |
| `/` | Dashboard | yes | any authenticated | `GET /projects` (summary), `GET /notifications/unread-count`, recent jobs via project-scoped `/jobs` when project selected |
| `/projects` | Project list | yes | any (create: authenticated) | `GET/POST /projects` |
| `/projects/:projectId` | Project overview | yes | project member (404 otherwise) | `GET /projects/{project_id}` |
| `/projects/:projectId/members` | Members & roles | yes | `member.manage` (owner/admin) | `GET/POST/PATCH/DELETE /projects/{project_id}/members` |
| `/projects/:projectId/datasets` | Dataset catalogue | yes | `dataset.read` | `GET/POST /projects/{project_id}/datasets` |
| `/projects/:projectId/datasets/:datasetId` | Dataset detail + preview | yes | `dataset.read` | `GET /datasets/{dataset_id}`, `GET /datasets/{dataset_id}/preview`, `GET .../download` |
| `/projects/:projectId/map` | Interactive map workspace | yes | `project.read` + dataset read | `GET /map-config`, `PUT /map-config`, `GET /map/layers`, `POST /map/layers`, `PATCH/DELETE /map/layers/{layer_id}`, dataset geojson/preview |
| `/projects/:projectId/assistant` | AI chat assistant | yes | `chat.*` | `GET/POST /assistant/conversations`, `GET /conversations/{id}`, `GET/POST /conversations/{id}/messages` |
| `/projects/:projectId/analyses` | Analyses list | yes | `analysis.read` | `GET/POST /projects/{project_id}/analyses` |
| `/projects/:projectId/analyses/:analysisId` | Analysis detail/result | yes | `analysis.read` | `GET /analyses/{id}`, `GET /analyses/{id}/result`, `POST /analyses/{id}/retry` |
| `/projects/:projectId/reports` | Reports | yes | `report.read` | `GET/POST /projects/{project_id}/reports` |
| `/projects/:projectId/reports/:reportId` | Report viewer | yes | `report.read` | `GET /reports/{id}`, `GET /reports/{id}/download` |
| `/projects/:projectId/satellite` | Satellite search | yes | `dataset.read`/project member | `POST /projects/{project_id}/satellite/search` |
| `/projects/:projectId/jobs` | Project jobs | yes | `job.read` | `GET /projects/{project_id}/jobs`, `GET /jobs/{job_id}` |
| `/projects/:projectId/activity` | Audit/activity (project) | yes | `owner/admin` | `GET /projects/{project_id}/audit-events` (admin/system per Phase 3) — see P-F02 |
| `/notifications` | Notifications | yes | self | `GET /notifications`, `POST /notifications/{id}/read`, `POST /notifications/read-all` |
| `/settings/profile` | Profile & sessions | yes | self | `GET/PATCH /users/me`, `GET/DELETE /users/me/sessions`, `POST /auth/logout` |
| `/admin` | Admin area | yes | `system_admin` | `GET /admin/users`, `GET /admin/jobs`, `GET/PATCH /admin/settings` |
| `/admin/audit` | Audit log viewer | yes | `system_admin` (or project owner where allowed) | `GET /admin/audit-events` |
| `/help` | Help/docs | yes/public | none | static content / local docs |
| `/forbidden` | 403 UX page | yes | n/a | none (client-only; real 403 is rare because 404 hiding) |
| `*` | Not found | any | n/a | none |

**Legacy ReqForge routes (existing, preserved):** `/database`, `/projects/:id/database`, `/srs`, current project-detail tabs. They are **not** the GeoVerse v1 contract routes. Migration decision P-F01 decides keep-as-legacy-namespace / adapt / remove.

## 2.3 Navigation by role (UX)

| Area | anonymous | authenticated user | project viewer | project member | project admin/owner | system_admin |
|---|---:|---:|---:|---:|---:|---:|
| Login/Register | ✓ | — | — | — | — | — |
| Dashboard / own projects | — | ✓ | ✓ | ✓ | ✓ | ✓ |
| Project content read | — | — | ✓ | ✓ | ✓ | ✓ |
| Create dataset/upload | — | — | — | ✓ | ✓ | ✓ |
| Create analysis/report/chat msg | — | — | — | ✓ (per matrix) | ✓ | ✓ |
| Manage members/map config destructive ops | — | — | — | — | ✓/owner | ✓ |
| Admin/settings/audit global | — | — | — | — | — | ✓ |

Backend remains authoritative (Phase 3/4). UI uses `/users/me` role + project membership role from project payload/members list.

## 2.4 Application navigation flow (required diagram)

```mermaid
flowchart TD
    A[Entry URL] --> B{Has session?}
    B -- No --> L[Public routes: /login /register /help]
    L --> C[Login/Register form]
    C -->|POST /auth/login| D{Success?}
    D -- No --> E[Show ApiError message]
    D -- Yes --> F[Store access token in memory\nuser context loaded]
    B -- Yes --> F
    F --> G[App Shell]
    G --> H{Route requires project?}
    H -- No --> I[Global pages\nDashboard/Projects/Notifications/Settings/Admin]
    H -- Yes --> J[Load project context\nGET /projects/:id]
    J --> K{200?}
    K -- 200 member --> M[Project workspace tabs\nOverview/Datasets/Map/Assistant/Analyses/Reports/Satellite/Jobs]
    K -- 404 hidden/non-member --> N[Not found / no access page]
    K -- 401 --> O[Silent refresh]
    O -->|refresh ok| J
    O -->|refresh fail| L
```

**Explanation.** Unauthenticated users see public routes only. Successful auth loads user context and enters the shell. Project routes resolve project context first; a `404` is rendered as not-found/no-access (existence hiding). `401` triggers one silent refresh attempt; failure returns to login with local session cleared.

## 2.5 Frontend module architecture (Deliverable 5)

| # | Module | Purpose | Responsibilities | Key components | Routes | States | Permissions | API dependencies | User interactions |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Auth UI | Sign in/up/out/session recovery | login/register forms, refresh handling, session-expired UX | `LoginForm`, `RegisterForm`, `SessionExpiredDialog` | `/login`,`/register` | idle/submitting/error/success | public | `/auth/login`,`/auth/register`,`/auth/refresh`,`/auth/logout`,`/users/me` | submit credentials, logout |
| 2 | User Profile & Settings | Manage own profile/sessions | profile edit, session list/revoke, theme prefs | `ProfileForm`, `SessionsTable` | `/settings/profile` | loading/saving/error | self | `/users/me`, `/users/me/sessions` | edit name/email, revoke session |
| 3 | Organization Management UI | *Extension placeholder* | show "not in v1 contract" only if route ever exposed; no fake org data | `EmptyContractState` | none v1 | n/a | n/a | none (P-01/P-07) | none |
| 4 | Project Management Dashboard | List/create/manage projects | project cards/table, create modal, status/filters | `ProjectList`, `ProjectCard`, `CreateProjectDialog` | `/`,`/projects`,`/projects/:id` | loading/empty/error/paginated | authenticated/member | `/projects*` | create, open, archive |
| 5 | AI Chat Interface | Natural-language GIS assistant | conversation list, message thread, composer, result renderers | `ConversationList`,`ChatThread`,`ChatComposer`,`MessageRenderer` | `/projects/:id/assistant` | loading/streaming/polling/error | `chat.*` | `/assistant/*` | ask question, view result |
| 6 | AI Software Engineering Workspace | Project engineering artefacts (GeoVerse-aligned) | read-only views over project reports/metadata; ReqForge legacy tabs isolated | `ProjectOverview`,`ArtefactCards` | `/projects/:id` (+ legacy) | loading/empty | project member | `/projects/{id}`, reports/docs where supported | browse artefacts |
| 7 | Requirement Engineering Workspace | *Legacy ReqForge only / extension* | if kept: existing SRS/requirements UI; not GeoVerse v1 API | existing ReqForge components | legacy routes | existing | existing | ReqForge `/api` (legacy) | edit requirements |
| 8 | Domain Modeling Workspace | *Legacy ReqForge / extension* | existing domain/ER UI; no GeoVerse v1 contract | existing | legacy | existing | existing | legacy | model entities |
| 9 | Database Design Visualization | *Legacy ReqForge* | existing DB design workspace preserved | existing dbdesign components | `/projects/:id/database` legacy | existing | existing | legacy | design schema |
| 10 | API Management Workspace | Admin/dev API visibility | read OpenAPI/docs link, health/status; no contract editing | `ApiInfoPanel` | `/help` or `/admin` | static/loading | admin/authenticated | `/openapi.json` only if exposed (P-10), `/health` | view docs/status |
| 11 | Geospatial Research Workspace | Research by location/layer/time | coordinate search, bbox/AOI tools, dataset/layer context, source/time metadata | `ResearchPanel`,`SourceBadge` | `/projects/:id/map` | loading/empty/error | project member | map/layers/datasets/satellite | search, filter |
| 12 | Interactive Map Interface | Render map & features | basemap, zoom/pan, feature click, draw/select AOI | `MapCanvas`,`CoordinateReadout` | map route | map loading/idle/drawing | project member | layer/dataset GeoJSON | pan/zoom/select |
| 13 | Map Layer Management | Manage layer list/style/visibility | toggle/order/edit/remove layers | `LayerPanel`,`LayerStyleEditor` | map route | syncing/dirty/error | `map.*` | `/map-config`, `/map/layers*` | toggle/reorder/style |
| 14 | Data Source Management | Dataset upload & metadata | upload, list, preview, status, download | `DatasetTable`,`UploadDialog`,`DatasetPreview` | datasets routes | uploading/processing/ready/error | `dataset.*` | `/datasets*` | upload/preview/download |
| 15 | Charts and Visualization | Charts for analysis/report summaries | bar/line/area/donut/time-series | `TrendChart`,`CategoryChart` | analysis/report/dashboard | loading/empty/error | same as parent | analysis result/report payloads | inspect values |
| 16 | Document and Report Viewer | View/export report artefacts | metadata, sections, download, provenance | `ReportViewer`,`DownloadButton` | report routes | loading/ready/failed | `report.read` | `/reports*` | view/download |
| 17 | Notifications UI | In-app notifications | list, unread badge, mark read | `NotificationBell`,`NotificationList` | `/notifications` | loading/empty | self | `/notifications*` | mark read |
| 18 | Audit Log Viewer | Admin/project audit trail | filterable table, detail drawer | `AuditTable` | `/admin/audit` | paginated/loading | system_admin | `/admin/audit-events` | filter/review |
| 19 | Application Settings | App-level settings | theme, map defaults (user pref), admin system settings | `SettingsPage`,`AdminSettingsForm` | `/settings/*`,`/admin` | loading/saving | self/admin | `/users/me`, `/admin/settings` | change settings |
| 20 | Help and Documentation | User help | static help, glossary, data-source disclaimers | `HelpPage` | `/help` | static | public/auth | none | read docs |

## 2.6 Component hierarchy (required diagram)

```mermaid
flowchart TB
    App[App]
    App --> Providers[Providers\nRouter · QueryClient · AuthProvider · ThemeProvider]
    Providers --> Routes[Route tree]
    Routes --> Public[PublicLayout]
    Routes --> Guard[AuthGuard]
    Guard --> Shell[AppShell]
    Shell --> Topbar[Topbar\nProjectSelector · NotificationBell · UserMenu]
    Shell --> Sidebar[Sidebar\nRoleAwareNav]
    Shell --> Main[MainOutlet]
    Main --> Page[Page component]
    Page --> Feature[Feature module components]
    Feature --> Shared[Shared UI\nButton/Input/Table/Modal/Tabs/States]
    Feature --> Viz[Viz components\nMapCanvas · Charts · ReportViewer]
    Feature --> Hooks[Feature hooks\nuseProjects/useDatasets/useJobs/...]
    Hooks --> Query[TanStack Query]
    Hooks --> Store[Zustand UI store]
    Query --> ApiClient[Typed API client]
```

**Explanation.** Providers mount once. Routes split public vs guarded shell. Pages compose feature components, which use shared primitives and viz components. Data access is through feature hooks backed by TanStack Query/Zustand, not ad-hoc fetches in views.
