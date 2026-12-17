# Phase 2 — PostgreSQL Database Architecture (Reconstructed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

## 1. Database choice
- PostgreSQL as system of record; PostGIS extension for spatial data (Phase 4 ADR-B-03).
- Prisma ORM for CRUD/transactions; quarantined raw SQL for spatial queries (Phase 4 §07.4).

## 2. Architecture (reconstructed)
- Single PostgreSQL instance/cluster as system of record.
- Redis is not the system of record (queues/cache/rate-limit/idempotency only).
- Object/file storage outside web root for datasets/outputs/reports.

## 3. Connection management (Phase 4 §07.4)
- Prisma connection pool sized per process role (API vs worker); numbers TBD in Phase 7.
- `DATABASE_URL` from env.
- Readiness probe checks DB + Redis reachability.
- Graceful shutdown drains transactions then closes pools.

## 4. Consistency and concurrency (Phase 4 §03.4)
- Transactions for chat-pair, analysis+job, last-owner guard, report+job.
- DB unique constraints backstop application checks.
- Optimistic version on editable aggregates.

## 5. Multi-environment
- Environments never share databases.
- Migrations reviewed like code; destructive changes flagged, never auto-executed.

## 6. Assumptions
- [ASSUMPTION] Hosting/topology details (managed Postgres, HA, backups) are not specified in any source and require Phase 8 decisions. No values invented.