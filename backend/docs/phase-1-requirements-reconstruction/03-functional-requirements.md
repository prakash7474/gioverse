# Phase 1 — Functional Requirements (Reconstructed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

Functional requirements are reconstructed from Phase 3 traceability matrix (`FR-01..FR-20`) and endpoint groups. Each FR is provisional (`U-01`). IDs are kept as in Phase 3 so traceability holds.

## FR-01 — Register and verify account
- Description: A user can register an account and verify email.
- Source: Phase 3 A1, A8, A9; Phase 4 IdentityService.
- Acceptance: registration creates user; verification token flow exists; unverified users cannot log in (Phase 3 U-02 default).

## FR-02 — Login, session, logout
- Description: A user can log in, maintain a session, and log out.
- Source: Phase 3 A2–A5; Phase 4 §4.2.
- Acceptance: access JWT 15 min + rotating refresh cookie; reuse detection revokes family.

## FR-03 — Password reset
- Description: A user can request and complete a password reset.
- Source: Phase 3 A6, A7, A12.

## FR-04 — Projects CRUD
- Description: Create, list, view, update projects.
- Source: Phase 3 P1–P4.
- Fields include name, description, problem statement, target audience, objectives, expected outcomes, tech preferences, constraints, status.

## FR-05 — Project archive/delete lifecycle
- Description: Archive or delete a project with defined cascade rules.
- Source: Phase 3 P5–P7 (OP-03); `G-11`.
- Acceptance: soft-delete + confirm_name; cascade rules defined per resource.

## FR-06 — Membership and roles
- Description: Manage project members and roles.
- Source: Phase 3 P8–P11, A13–A15 (OP-08); Phase 4 member ops in transaction.

## FR-07 — Dataset upload and processing
- Description: Upload a dataset and process it asynchronously.
- Source: Phase 3 D3–D6 (OP-01); Phase 4 DatasetService + workers.
- Acceptance: two-step upload session → bytes → complete → async processing → ready/failed.

## FR-08 — Datasets list, metadata, delete
- Description: List, view metadata, preview, download, delete datasets.
- Source: Phase 3 D1, D2, D8–D11 (OP-02).

## FR-09 — Assistant chat and history
- Description: Create/list/get conversations and messages.
- Source: Phase 3 C1–C4, C6.

## FR-10 — Natural language to proposed workflow
- Description: Submit a natural-language request and receive a proposed workflow.
- Source: Phase 3 C5, C7 (OP-04); Phase 4 AI orchestrator.

## FR-11 — Execute workflow as analysis (async)
- Description: Execute a proposed workflow as an asynchronous analysis.
- Source: Phase 3 N2, N3, N8, N9 (OP-05/OP-07).

## FR-12 — Results, rows, outputs
- Description: View analysis results summary, paginated rows, and downloadable outputs.
- Source: Phase 3 N4–N7.

## FR-13 — Job progress
- Description: Track background job progress.
- Source: Phase 3 N11–N13.

## FR-14 — Reports
- Description: Create, list, get, and download reports.
- Source: Phase 3 R1–R5 (OP-10).

## FR-15 — Map configuration and layers
- Description: View and update map configuration and layers.
- Source: Phase 3 M1–M3.

## FR-16 — Satellite search
- Description: Search satellite scenes for a project/area.
- Source: Phase 3 S1–S3 (OP-09).

## FR-17 — Satellite index
- Description: Run a spectral-index computation on satellite scenes.
- Source: Phase 3 N2 (OP-06).

## FR-18 — Notifications
- Description: List and mark notifications read.
- Source: Phase 3 T1–T5 (OP-12).

## FR-19 — Dashboard counts
- Description: Show project and system counts.
- Source: Phase 3 P2/P3 counts.

## FR-20 — Settings, profile, preferences
- Description: View and update user profile and preferences.
- Source: Phase 3 A10, A11.

## Additional functional items present in frontend types but not in v1 contract
The ReqForge prototype (`frontend/src/types/index.ts`) includes requirement-engineering features (functional/non-functional requirements, domain entities, business rules, risks, assumptions, discovery sessions, SRS documents). These are **not** GeoVerse v1 functional requirements and are not mapped to Phase 3 endpoints. They are tracked as out-of-scope / separate product (ADR-B-02/B-10, P-F01).

## FR coverage note
Phase 3 states every reconstructed FR has API coverage against the reconstruction (not against the missing Phase 1 doc). See `backend/docs/phase-3-api/10-completion-report.md` §2.