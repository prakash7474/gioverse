# Phase 1 — Security and Privacy Requirements (Reconstructed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

## 1. Security requirements (reconstructed from Phase 3/4)
- SR-01: Bearer access token (JWT, 15 min) + rotating opaque refresh token in HttpOnly/Secure/SameSite=Lax cookie (ADR-003).
- SR-02: Refresh token reuse detection revokes family.
- SR-03: Passwords hashed with Argon2id (bcrypt fallback if build blocks).
- SR-04: RBAC + project-scoped ownership; membership checked server-side.
- SR-05: Existence hiding: non-members get 404 on project-scoped resources.
- SR-06: 401 ≠ 403.
- SR-07: Error envelope only; no stack traces.
- SR-08: Rate limiting, Helmet, CORS, body limits.
- SR-09: CSRF mechanism (custom header vs token) pending ruling (P-02/P-F04).
- SR-10: Access token stored in memory only (not localStorage) per Phase 3/4; frontend migration required (BC breaking change).
- SR-11: Audit events for sensitive actions; audit API exposure pending (U-07/P-10).

## 2. Privacy requirements (reconstructed)
- PR-01: User data scoped to projects and memberships.
- PR-02: No fabricated geospatial data.
- PR-03: Data classification/retention/audit requirements not defined in any source; required for Phase 2 ratification (missing-source-report §4).
- PR-04: Regions and retention periods TBD.

## 3. Open decisions
- Password strength, invite-accept flow, verified-gating, CSRF mechanism, key custody, lockout numbers: pending (`U-02`, `P-02`, `P-09`).