# GeoVerse — Phase 2 Domain Modeling and Database Architecture (RECONSTRUCTED)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

**Date:** 2026-04-10 (reconstruction pass)  
**Scope:** Read-only reconstruction from existing repo evidence. No source code, schema, migration, or existing document modified. No historical approval fabricated.

## 1. Why this document exists
The original approved Phase 2 Domain Modeling and Database Architecture document is missing. See:
- `backend/docs/phase-1-2-recovery-report.md`
- `backend/docs/missing-source-report.md`

This folder is a **controlled reconstruction** of Phase 2 from available evidence. It is **not** an original and **not** approved. There is no ratified GeoVerse relational schema in-repo; the `frontend/server` Prisma/SQLite schema belongs to ReqForge and must not be treated as GeoVerse Phase 2 (ADR-B-02/B-03).

## 2. Source evidence used
- Phase 3 reconstructed bounded contexts `BC-A..BC-H` and resource inventory.
- Phase 4 module architecture, job/cache/database integration, ADRs.
- Phase 5 frontend architecture and traceability.
- `frontend/src/types/index.ts` and services (as draft contracts).
- Recovery and missing-source reports.

## 3. What is verified vs assumed
- **Verified facts:** BC-A..BC-H names/roots as in Phase 3 §1.3; Phase 3 resource list; role names; the absence of a ratified schema.
- **Assumptions:** entity field lists, table/column proposals, indexing strategy, state machines, multi-tenancy decisions, retention periods. All labelled `[ASSUMPTION]` or `[PROPOSED — NOT APPROVED]`. No schema is approved by this reconstruction.

## 4. Reading order
| # | File | Content |
|---|---|---|
| 1 | `01-domain-model-bounded-contexts.md` | Domain model and bounded contexts |
| 2 | `02-glossary.md` | Domain glossary |
| 3 | `03-entity-definitions.md` | Entity definitions |
| 4 | `04-entity-relationships.md` | Entity relationships |
| 5 | `05-er-diagram.md` | ER diagram (Mermaid) |
| 6 | `06-postgresql-architecture.md` | PostgreSQL database architecture |
| 7 | `07-postgis-spatial-design.md` | PostGIS spatial data design |
| 8 | `08-tables-columns-keys-constraints.md` | Tables, columns, types, keys, constraints (proposed) |
| 9 | `09-indexing-strategy.md` | Indexing strategy |
| 10 | `10-lifecycle-state-machines.md` | Entity lifecycle and state machines |
| 11 | `11-multi-tenancy.md` | Multi-tenancy decisions |
| 12 | `12-retention-audit.md` | Data retention and audit design |
| 13 | `13-migration-strategy.md` | Database migration strategy |
| 14 | `14-traceability-consistency.md` | Traceability and cross-phase consistency |
| 15 | `15-review-checklist.md` | Review checklist |

## 5. Status of all documents in this folder
Every file is **RECONSTRUCTED – PENDING HUMAN APPROVAL**. No schema is approved. No migrations are created. Phase 6 has not started.