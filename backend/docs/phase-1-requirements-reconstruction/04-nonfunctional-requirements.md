# Phase 1 — Non-Functional Requirements (Reconstructed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

NFR categories are reconstructed from `missing-source-report.md` §3 and Phase 3/4/5 quality attributes. Numeric targets are not available in source evidence and are marked `[ASSUMPTION / TBD]`.

## 1. Security
- NFR-SEC-01: Authentication required for all non-public endpoints.
- NFR-SEC-02: Short-lived access tokens (15 min) + rotating refresh tokens in HttpOnly/Secure/SameSite cookie.
- NFR-SEC-03: Passwords hashed (Argon2id recommended; bcrypt fallback if build blocks).
- NFR-SEC-04: RBAC + project-scoped ownership enforced server-side.
- NFR-SEC-05: Non-members receive 404 (existence hiding).
- NFR-SEC-06: No stack traces in error responses.
- NFR-SEC-07: Secrets never in logs or client bundles.

## 2. Privacy
- NFR-PRIV-01: User data scoped to projects and memberships.
- NFR-PRIV-02: Audit events recorded for sensitive actions.
- NFR-PRIV-03: Data retention periods TBD (`P-05`).

## 3. Performance and scalability
- NFR-PERF-01: No request holds a connection for heavy compute; async 202 + poll.
- NFR-PERF-02: Stateless API processes; workers scale per queue.
- NFR-PERF-03: Response time targets TBD (measure in Phase 7).
- NFR-SCAL-01: PostGIS indexes where geometry columns exist (Phase 6, after schema ratification).

## 4. Availability and reliability
- NFR-AVAIL-01: Graceful degradation when provider/LLM/cache fails.
- NFR-AVAIL-02: Readiness probes for DB + Redis.
- NFR-REL-01: Retries with backoff for transient failures; dead-letter visibility.

## 5. Accessibility
- NFR-A11Y-01: WCAG 2.2 AA for non-map flows (Phase 5).
- NFR-A11Y-02: Keyboard and screen-reader support; map has accessible alternatives.

## 6. Maintainability and observability
- NFR-MAINT-01: Modular monolith by bounded context; repositories isolate Prisma.
- NFR-OBS-01: Request id on every request; structured logs; audit events; job/provider metrics.

## 7. Compliance and licensing
- NFR-COMP-01: Satellite/provider data licence verification gate before any adapter is enabled (`P-07`).
- NFR-COMP-02: No fabricated geospatial observations.

## 8. Open items
Numeric SLOs, retention periods, and regions are not defined in any source document and require human ruling (`P-01..P-10`). No values are invented here.