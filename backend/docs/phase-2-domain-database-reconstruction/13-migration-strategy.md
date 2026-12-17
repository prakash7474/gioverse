# Phase 2 — Database Migration Strategy (Reconstructed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

## 1. Preconditions (must hold before any migration)
- P-01 resolved: original Phase 1/2 supplied or reconstruction explicitly ratified by a human.
- Schema reviewed against ratified requirements.
- No migrations created or run until Phase 6 is approved to start.

## 2. Strategy (reconstructed from Phase 4 §07.4)
- Prisma migrate workflow.
- Migrations reviewed like code.
- Destructive changes flagged (never auto-executed).
- Expand/contract for destructive changes.
- Seed only demo data clearly labelled simulated.
- Environments never share databases.
- PostGIS extension enabled via migration.

## 3. Versioning
- Migration files versioned in source control.
- Schema changes linked to ADRs/requirements.

## 4. Assumptions
- [ASSUMPTION] Original Phase 2 migration strategy is missing. This is a proposed strategy consistent with Phase 4 guidance.