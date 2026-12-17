# 03 — Component Architecture, UI/UX Design System & Folder Structure (Deliverables 6–8)

## 3.1 Component architecture (Deliverable 6)

### Layers

| Layer | Responsibility | Examples | May depend on |
|---|---|---|---|
| `app/` | App bootstrap, providers, router, global error boundary | `App.tsx`, `providers.tsx`, `router.tsx` | all layers |
| `routes/` | Route objects, guards, lazy loading | `AuthGuard`, `AdminGuard`, `ProjectGuard` | app, features, layouts |
| `layouts/` | Shells and page frames | `AppShell`, `AuthLayout`, `PageHeader` | components, hooks |
| `pages/` | Route-level screens (thin composition) | `ProjectsPage`, `MapWorkspacePage` | features, layouts |
| `features/<domain>/` | Domain UI + hooks + local types + adapters | `features/datasets/components/UploadDialog.tsx` | components, api, store, lib |
| `components/` | Reusable presentational/shared UI | `Button`, `DataTable`, `EmptyState`, `JobStatusBadge` | lib, styles only |
| `viz/` (or `components/maps|charts|documents`) | Visual renderers | `MapCanvas`, `TrendChart`, `ReportViewer` | components, lib |
| `api/` | Typed endpoint clients, DTOs, query keys | `projects.api.ts`, `queryKeys.ts` | lib/types |
| `store/` | Small global UI stores | `authStore`, `mapUiStore` | lib/types |
| `hooks/` | Cross-feature hooks | `useDebounce`, `useMediaQuery` | lib |
| `lib/` | Pure utilities | `formatDate`, `errorMap`, `geo` | none/domain-light |
| `types/` | Shared DTO/domain UI types | `api.ts`, `project.ts` | none |
| `schemas/` | Zod form schemas | `project.schema.ts` | types |

### Component rules

- Pages do not call `fetch` directly; they use feature hooks.
- Feature components own domain rendering; shared components have no domain knowledge.
- Map/chart/document renderers receive typed data; they do not fetch.
- Every async view has explicit `loading`, `empty`, `error`, `success` (and `partial` where needed) states.
- Forms use RHF + Zod for UX validation; server validation errors (`details[]`) map to fields.

### Reuse categories

- **Primitives:** Button, IconButton, Input, Textarea, Select, Checkbox, Switch, Badge, Avatar, Tooltip.
- **Composites:** Modal/Dialog, Drawer, Tabs, DataTable, Pagination, Toolbar, FilterBar, SearchInput, ConfirmDialog.
- **Feedback:** Toast, InlineError, EmptyState, Skeleton, Spinner/Progress, JobStatusPill.
- **Domain-shared:** ProjectSelector, RoleBadge, DatasetStatusBadge, SourceKindBadge, TimestampLabel.

## 3.2 UI/UX design system (Deliverable 7)

### Visual direction

Modern, calm, research-grade. High information density where needed (tables/maps) but clear hierarchy. No decorative clutter. GIS/data provenance is always visible.

### Color tokens (semantic)

| Token | Use | Notes |
|---|---|---|
| `--bg` / `--bg-surface` / `--bg-elevated` | app/surface layers | neutral slate/stone scale |
| `--text` / `--text-muted` / `--text-subtle` | typography | >= WCAG AA contrast |
| `--primary` | primary actions/active nav | one strong accent (blue/teal) |
| `--success` / `--warning` / `--danger` / `--info` | status | never color-only; pair with icon/text |
| `--border` / `--ring` | separation/focus | visible focus ring always |
| `--map-observation` / `--map-forecast` / `--map-estimate` / `--map-historical` / `--map-simulated` | geospatial provenance | distinct palette + legend labels |

Dark mode: supported via existing theme toggle pattern; tokens switch by theme.

### Typography

| Token | Size/line | Use |
|---|---|---|
| `text-xs` | 12/16 | metadata, timestamps, badges |
| `text-sm` | 14/20 | body/table/default UI |
| `text-base` | 16/24 | main body |
| `text-lg/xl/2xl` | 18–24+ | page/section headings |

Font: clean sans (system/Inter-like). Monospace for ids, coordinates, SQL/code blocks.

### Spacing & layout grid

- Spacing scale: 4px base (`1=4,2=8,3=12,4=16,6=24,8=32`).
- Desktop: 12-column content grid; map/chat can go full-bleed within content area.
- Sidebar width: 240px expanded / 72px collapsed / drawer on mobile.
- Content max widths: forms 720px; tables/maps full width.

### Core component styles

| Component | Spec |
|---|---|
| Buttons | variants: primary/secondary/ghost/danger; sizes sm/md; loading spinner replaces label area; disabled has reduced contrast + cursor-not-allowed |
| Inputs | label above, help text below, error text + red border on invalid; 40px height default |
| Dropdowns/Select | keyboard navigable, visible selected state, clear option where appropriate |
| Modals/Drawers | focus trap, Esc closes (unless destructive confirm), overlay click configurable, title + body + actions |
| Cards | surface bg, border, radius 12px, header/body/footer slots |
| Tables | sticky header for long lists, sortable columns where API supports, row actions menu, empty state |
| Tabs | underline/pill variant; keyboard arrow navigation; selected uses `aria-selected` |
| Tooltips | short text only; not for critical info; accessible via focus |
| Notifications/Toasts | success/error/info; auto-dismiss except errors requiring action; `aria-live=polite` |
| Loading indicators | skeleton for first load; spinner for actions; progress bar for uploads/jobs |
| Empty states | icon + plain-language reason + primary action |
| Error states | message, request id (small), retry action; never show stack traces |

## 3.3 Folder structure (Deliverable 8 — design only, no files created)

```text
frontend/
  src/
    app/
      App.tsx                 # provider composition + router mount (existing file preserved)
      providers.tsx           # QueryClientProvider, AuthProvider, ThemeProvider
      router.tsx              # route definitions / lazy routes
      error-boundary.tsx
    routes/
      guards/
        AuthGuard.tsx
        GuestGuard.tsx
        RoleGuard.tsx
        ProjectGuard.tsx
      paths.ts                # typed route builders
    pages/                    # route-level screens (thin)
      auth/
      dashboard/
      projects/
      datasets/
      map/
      assistant/
      analyses/
      reports/
      satellite/
      jobs/
      notifications/
      settings/
      admin/
      help/
      legacy/                 # preserved ReqForge screens during migration (P-F01)
    features/
      auth/
        components/
        hooks/
        api.ts
        types.ts
        schemas.ts
      projects/
      members/
      datasets/
      map-layers/
      assistant/
      analyses/
      reports/
      satellite/
      jobs/
      notifications/
      admin/
      profile/
      legacy-reqforge/        # isolated existing SRS/domain/dbdesign feature adapters
    components/
      common/                 # Button, Input, Modal, Table, Tabs, Badge, Spinner...
      layout/                 # AppShell, Sidebar, Topbar, Breadcrumbs, PageHeader
      forms/                  # FormField, FieldError, FormActions
      feedback/               # EmptyState, ErrorState, Skeleton, Toast
      data-display/           # KeyValue, StatCard, StatusPill, Timeline
    viz/
      maps/                   # MapCanvas, LayerPanel, Legend, CoordinateReadout
      charts/                 # chart wrappers + theme
      documents/              # ReportViewer, JsonPreview, ArtifactViewer
    api/
      client.ts               # fetch wrapper, auth refresh, envelope/error normaliser
      queryKeys.ts
      endpoints/
        auth.api.ts
        projects.api.ts
        datasets.api.ts
        assistant.api.ts
        analyses.api.ts
        reports.api.ts
        jobs.api.ts
        notifications.api.ts
        users.api.ts
        admin.api.ts
        map.api.ts
        satellite.api.ts
    store/
      auth.store.ts           # access token in memory + user/session status
      ui.store.ts             # sidebar/theme/mobile nav
      map.store.ts            # viewport, selected feature, draw mode (UI state)
      chat.store.ts           # composer draft / pending UI state
    hooks/
      useDebouncedValue.ts
      useMediaQuery.ts
      usePagination.ts
      useJobPolling.ts
    types/
      api.ts                  # ApiError, envelopes, pagination
      auth.ts
      project.ts
      dataset.ts
      analysis.ts
      report.ts
      job.ts
      notification.ts
      map.ts
    schemas/
      auth.schema.ts
      project.schema.ts
      dataset.schema.ts
      layer.schema.ts
    lib/
      format.ts
      dates.ts
      geo.ts
      download.ts
      guards.ts
      logger.ts
    assets/
    styles/
      index.css
      tokens.css
    config/
      env.ts                  # VITE_API_BASE_URL etc.
```

**Design notes (no implementation):** this is a target structure; Phase 6 would migrate incrementally. Existing files are preserved. `legacy-reqforge/` isolates current SRS/DB-design UI so GeoVerse v1 routes can follow Phase 3 without deleting work. The `services/` folder currently present may be migrated into `api/endpoints/` by an approved plan.
