# Phase 1 — Assumptions and Open Questions

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

## 1. Assumptions (reconstructed, not verified)
- A-01: GeoVerse is a single web SPA for geospatial analysis; no mobile native app.
- A-02: One user can own multiple projects.
- A-03: Datasets are project-scoped.
- A-04: Analyses are project-scoped and derived from a persisted workflow.
- A-05: Reports are project/analysis-scoped.
- A-06: Notifications are per-user.
- A-07: Supported dataset formats include GeoJSON, Shapefile (zip), GeoTIFF, CSV (from frontend evidence).

## 2. Open questions / unresolved decisions
Carried from Phase 3/4/5:
- U-01/P-01: Supply or ratify Phase 1/2 documents.
- U-02/P-02: Auth policy details (password strength, invite flow, verified gating, CSRF).
- U-03/P-03: MapConfiguration shared vs per-user.
- U-04/P-04: Satellite index as Analysis kind vs standalone Job.
- U-05/P-05: Project hard-delete/retention, invite acceptance, audit endpoint.
- U-06/P-06: Provider and limit selections (satellite, email, LLM, storage, queue, pool sizes).
- U-07/P-10: Security notifications, audit exposure.
- U-08/P-08: Assistant sync vs async/streaming.
- U-09: Direct (non-workflow) analysis DSL deferred.
- U-10: OpenAPI/docs exposure in production.
- P-F01..P-F10: Product split, audit scope, password reset contract, CSRF, map library, sanitiser, upload UX, SSE, notification delivery, weather providers.

## 3. Inconsistencies recorded (not silently resolved)
- G-01: No Phase 1/2 docs in repo; domain reconstructed from frontend.
- G-02: No auth model in frontend types/mock; token in localStorage rejected as refresh store.
- G-03: Legacy unversioned endpoint shapes in frontend services.
- G-04: Broken `GET /maps/{id}` mock; no Map entity in Phase 2 evidence.
- G-05: Dataset upload conflates transfer + processing.
- G-06: Analysis and ProcessingJob duplicate state.
- G-07: Assistant execute takes whole client-side Workflow object.
- G-08: No users/roles/membership anywhere in mock.
- G-09: Counts denormalised onto Project.
- G-10: Untyped/free-form fields.
- G-11: No delete semantics.
- G-12: Satellite search is POST returning bare provider-filtered array.

Source: `backend/docs/phase-3-api/01-architecture-overview.md` §1.5.