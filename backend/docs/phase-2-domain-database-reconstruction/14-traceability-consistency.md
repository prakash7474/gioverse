# Phase 2 — Traceability and Cross-Phase Consistency (Reconstructed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

## 1. Traceability chain
Reconstructed FR (Phase 1) → reconstructed BC/entity (Phase 2) → Phase 3 API → Phase 4 module/service → Phase 5 UI module.

Reference: Phase 4 `09-adrs-and-traceability.md` §9.2 (full matrix).

## 2. Architectural inconsistencies recorded (not silently resolved)
- I-01: ReqForge `Project` vs GeoVerse `Project` — same word, different aggregates; GeoVerse follows Phase 3.
- I-02: Auth: Phase 3 mandates cookie-refresh/JWT; ReqForge uses Bearer only; frontend mock stores tokens in localStorage — Phase 3 ADR-003 wins.
- I-03: Weather/rail/flood/organisation modules named in brief have no Phase 3 endpoints — designed as provider-adapter extension points, out of v1 scope.
- I-04: MapConfiguration: shared project config vs per-user view prefs — Phase 3 default shared (U-03).
- I-05: Satellite index as Analysis kind vs standalone Job — Phase 3 default Analysis kind (U-04).
- I-06: Project hard-delete/retention, invite acceptance, audit endpoint — TBD (U-05).
- I-07: No ratified schema to check against — consistency vs real Phase 2 schema is P-01-blocked (Phase 4 §07.4).
- I-08: Frontend BC-1..BC-7 breaking migration still pending (Phase 3 §1.6).

## 3. Unresolved requirements
- Original Phase 1/2 documents missing; reconstruction unratified.
- Original approved Phase 3 contract missing; provisional.
- Provider selections, retention periods, regions, SLOs, multi-tenancy decision, cascade rules all unresolved.

## 4. Decisions requiring human approval
All P-01..P-10 (Phase 4) and P-F01..P-F10 (Phase 5), plus U-01..U-10 (Phase 3). See `backend/docs/phase-4-backend-architecture/10-risks-and-completion-report.md` §3.