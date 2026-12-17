# Phase 1 — Project Vision, Problem Statement, Objectives, Scope

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

## 1. Project identity
- Project name in repository: **GeoVerse** (spelled *Gioverse* in some Phase 3 docs; treated as the same project).
- Product type: AI-powered natural-language GIS platform for geospatial analysis and remote sensing workflows.
- Source of identity: `backend/docs/phase-3-api/01-architecture-overview.md` §1.2; `backend/docs/phase-4-backend-architecture/00-INDEX.md`.

## 2. Problem statement (reconstructed)
Users who need geospatial analysis often face three problems:
1. GIS tools require specialist knowledge and steep learning curves.
2. Data is spread across files, catalogues, and providers with no single workspace.
3. Running analyses and producing reports is slow and manual.

[ASSUMPTION] The above problem statement is reconstructed from system-context descriptions in Phase 3/4. The original Phase 1 problem statement is missing.

## 3. Project vision (reconstructed)
Provide a single web workspace where a user can create a project, upload geospatial datasets, ask questions in natural language, review a proposed workflow, run it as an analysis, inspect results on a map and in charts/tables, search satellite scenes, run spectral-index jobs, and export reports. Background jobs and notifications surface progress.

Source: `backend/docs/phase-3-api/01-architecture-overview.md` §1.2.

## 4. Objectives (reconstructed)
- O-01: Let non-specialists perform GIS workflows through natural language.
- O-02: Keep datasets, analyses, results, and reports in one project workspace.
- O-03: Make heavy compute asynchronous with visible progress.
- O-04: Preserve geospatial truthfulness (no fabricated observations).
- O-05: Enforce role-based, project-scoped access.
- O-06: Keep the system auditable and reproducible.

[ASSUMPTION] Objective wording is reconstructed; original Phase 1 objectives are missing.

## 5. Scope — in scope (reconstructed, aligned to FR-01..FR-20)
- Identity, authentication, sessions, password reset, email verification.
- User profiles and settings.
- Projects and project lifecycle (draft/active/in_review/approved/archived).
- Project membership and roles (owner/admin/member/viewer; platform admin).
- Dataset upload, processing, metadata, fields, preview, download, delete.
- Map configuration and layers.
- Assistant conversations and messages.
- Natural-language to proposed workflow.
- Analysis execution (async) and results (summary, rows, outputs).
- Job progress tracking.
- Report generation and download.
- Satellite scene search.
- Satellite index computation.
- Notifications.
- Dashboard counts.
- Admin operations (users, jobs, settings) for platform admin.

Source for scope list: Phase 3 traceability `FR-01..FR-20` and endpoint groups in `backend/docs/phase-3-api/03-endpoint-catalogue.md`.

## 6. Scope — out of scope for v1 (reconstructed from Phase 3/4/5)
- Organisation / multi-tenancy management (no org entity or endpoint in Phase 3; `U-01`/`P-01` contingent).
- Weather, rainfall, flood, disaster, environmental, historical-dataset provider features (no Phase 3 endpoints; adapter templates only).
- Requirement engineering and domain modelling as GeoVerse runtime features (these belong to the separate ReqForge product; see ADR-B-02/B-10).
- Direct (non-chat) analysis DSL (deferred beyond v1; `U-09`).
- Real-time streaming (SSE) for jobs/assistant (deferred; `U-08`/`P-08`).
- Chunked/resumable uploads (deferred; additive only; `P-05`).
- Public dataset sharing links (not in Phase 3 contract; `G-01` risk note).
- Billing, subscriptions, payments (not in any phase doc).
- Mobile native apps (web SPA only).
- Offline mode.

## 7. Constraints (reconstructed)
- Design-only phases so far; no implementation started.
- Original Phase 1/2 documents missing; reconstruction is provisional.
- Stack direction: Node.js/Express/TypeScript backend; React/Vite frontend; PostgreSQL + PostGIS; Redis (`backend/docs/phase-4-backend-architecture/00-INDEX.md`).
- No provider selected yet for satellite, email, LLM, storage (pending `P-06`).

## 8. Approval status
This document is **RECONSTRUCTED – PENDING HUMAN APPROVAL**. It does not represent an approved Phase 1 deliverable.