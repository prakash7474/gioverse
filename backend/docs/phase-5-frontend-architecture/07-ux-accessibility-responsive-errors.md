# 07 — Error/Loading, Responsive & Accessibility Strategy (Deliverables 16–18)

## 7.1 Error and loading state strategy (Deliverable 16)

### Loading states

| Context | Pattern |
|---|---|
| Initial route/page load | skeleton or page spinner (max one primary indicator) |
| Background refetch | subtle inline "Updating…" indicator; keep stale data visible |
| Button/mutation submit | button loading + disabled; prevent double submit |
| File upload | progress bar + percent + cancel where possible |
| Async job | status pill (`queued/running/succeeded/failed/cancelled`) + polling + timestamp |
| Map tiles/layers | map-level loading indicator; layer-level error badge |
| Chat assistant response | pending assistant bubble / typing state; no fake streamed text unless real SSE approved |

### Error taxonomy (mapped from Phase 3)

| HTTP/code class | UX |
|---|---|
| 400/422 validation | inline field errors from `details[]`; form summary at top |
| 401 unauthenticated | attempt silent refresh once; if fails, session-expired message and redirect to login |
| 403 forbidden | forbidden state (rare because 404 hiding) |
| 404 not found / hidden | "Not found or you don't have access" (no existence leak) |
| 409 conflict | explain conflict (e.g. duplicate member, invalid state transition) |
| 429 rate limited | calm retry-later message; respect `Retry-After` when present |
| 5xx/network | retryable error block; show request id; preserve user input |

### Error UI rules

- Never show stack traces or raw internal errors.
- Show `request_id` in a small "Details" area for support/debug.
- Provide a primary recovery action: Retry, Back to projects, Sign in again, Edit input.
- Mutations show toast on success/failure; page-level fetch failures show inline error state.
- Partial data: render available sections and isolate failed section (e.g. map loads but layer preview fails).

### Empty states

Every list/workspace has an empty state with: what this area is, why empty, and one allowed next action (e.g. "Create project", "Upload dataset"). No empty state should imply missing data is "live but zero" for geospatial observations.

## 7.2 Responsive design strategy (Deliverable 17)

### Breakpoints (Tailwind-aligned)

| Breakpoint | Target |
|---|---|
| `<640px` | mobile |
| `640–1023px` | tablet |
| `>=1024px` | desktop |
| `>=1280px` | wide desktop |

### Layout behaviour

| Area | Desktop | Tablet | Mobile |
|---|---|---|---|
| Sidebar | fixed/collapsible | collapsed rail or drawer | drawer/hamburger |
| Top bar | full | compact | compact, actions in menu |
| Project selector | visible | visible | compact selector |
| Data tables | full columns | horizontal scroll + priority columns | card/list view or horizontal scroll |
| Map workspace | map + side panels | stacked/collapsible panels | map full height, panels as bottom drawer |
| Chat | split pane | stacked | full-screen thread + composer sticky bottom |
| Forms | 2-col where sensible | 1-col | 1-col |
| Modals | centered dialog | centered | full-screen sheet for complex forms |

### Rules

- No horizontal page scroll except data tables/map canvases.
- Touch targets >= 44px on mobile.
- Map and chart containers must have explicit heights/min-heights.
- Do not hide critical actions only on hover for touch devices.

## 7.3 Accessibility strategy (Deliverable 18)

### Baseline

Target WCAG 2.2 AA for non-map application flows. Map canvas has practical limitations; provide alternatives.

### Keyboard navigation

- All interactive controls reachable by Tab/Shift+Tab.
- Visible focus ring (`:focus-visible`) on all controls.
- Modals/drawers trap focus; Esc closes; focus returns to trigger.
- Sidebar/menu supports arrow keys where appropriate.
- Dropdowns/tabs follow WAI-ARIA patterns.

### Screen reader support

- Semantic landmarks: `header`, `nav`, `main`, `aside`, `footer` as applicable.
- Page title updates on route change.
- Icon-only buttons have `aria-label`.
- Form inputs have labels; errors linked via `aria-describedby`.
- Toast/status updates use `aria-live="polite"` (assertive only for urgent errors).
- Tables use proper headers/captions.

### Forms

- Required fields indicated visually and in accessible text.
- Validation errors announced and focused on submit.
- File upload announces selected file name/size.

### Color/contrast

- Text contrast >= 4.5:1 normal, 3:1 large/UI components.
- Status never conveyed by color alone (icon + label).
- Data-kind/provenance badges use text labels.

### Map accessibility (practical)

- Map container has label/description.
- Provide keyboard-accessible layer toggles, filters, and feature list/table alternative.
- Selected feature details available as text panel.
- Coordinate/readout available as text.
- Provide "Skip map" link.

### Motion

- Respect `prefers-reduced-motion` for transitions/spinners where feasible.

## 7.4 Responsive/accessibility acceptance checklist (Phase 7 input)

- Login/register/profile/projects/datasets/jobs/notifications usable keyboard-only.
- Map layer toggles and feature details operable without pointer-only drag.
- 404/401/422/500 states readable and actionable.
- Mobile layout has no clipped primary actions.
- Charts/tables have text alternatives/summaries where needed.
