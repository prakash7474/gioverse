# 07 — Background Jobs, Redis Caching & Database Integration (Deliverables 13–15; brief §7, §13)

## 7.1 Job model (Phase 3 ADR-006, enforced here)

Every async unit is a `Job` row (kinds: `dataset_processing|analysis|report|satellite_index|email|other` — Phase 3 §4.6) created **in the same transaction** as its domain resource; the domain resource's `status` is derived from its job. Clients never write job state. Queue payload = ids + minimal params only (never file contents, secrets, or provider keys).

## 7.2 Diagram 8 — Background job processing

```mermaid
flowchart TD
    SVC[Service creates domain row + Job<br/>same DB transaction] --> ENQ[Enqueue Redis<br/>kind queue · jobId]
    ENQ --> WK[Worker claims job atomically<br/>queued → running · heartbeat]
    WK --> RUN{Execute<br/>caps: time/size/rows · cancel checks}
    RUN -->|progress| PROG[Job.progress 0-100<br/>detail user-safe]
    RUN -->|transient provider/IO failure| RETRY[Backoff + jitter<br/>max attempts P-06]
    RETRY -->|exhausted| FAIL[Job failed · domain failed<br/>user-safe error · notify · audit]
    RUN -->|cancel requested| CANC[Job cancelled<br/>domain cancelled · notify]
    RUN -->|success| VAL[Validate outputs<br/>provenance · counts · files stored]
    VAL --> DONE[Job completed · domain ready/completed<br/>notify creator · audit]
    WK -. heartbeat lost .-> STALE[Sweeper: requeue or fail<br/>per P-06 policy]
```

**Policies:** separate queues per kind (analysis / dataset / report / email / ingestion / retention) so a raster backlog cannot starve email; concurrency per queue configured in Phase 6 (`P-06`); retries only for transient classes, exponential backoff with jitter, max attempts + dead-letter visibility in Job `error`; cancellation cooperative between steps (OP-07: queued always cancellable, running at next checkpoint); workers idempotent — re-execution overwrites outputs atomically (write-temp-then-rename/commit) so a retry never corrupts a completed artefact. Polling cadence/`Retry-After` per Phase 3 §7.5; SSE transport is option `P-08`, not adopted.

## 7.3 Redis caching strategy (Deliverable 14)

Redis serves queues, rate-limit counters, idempotency store, and **cache-aside** reads. It is never the system of record.

| Keyspace | Contents | TTL / invalidation |
|---|---|---|
| `rl:{profile}:{subject}` | rate-limit windows (§04) | window-bound; counters expire naturally |
| `idem:{user}:{method}:{path}:{keyHash}` | first response snapshot | 24 h (Phase 3 contract) |
| `scene-search:{id}` / provider reads | normalised provider DTOs **with `fetched_at`** | short, per-adapter (`P-06`); **no stale-if-error for observations** (§06.4) |
| `projctx:{user}:{project}` | membership/role lookup | invalidated on member/role change; short max TTL backup |
| `job:{id}` progress hot-reads (optional) | progress mirror | DB remains truth; cache is read-through only |

**Invalidation rules:** write-through invalidation on mutation (delete key in same service op); TTL as backstop only; no negative invention — cache misses go to DB/provider and may return honest `unavailable`. Cache stampede guard (single-flight) for expensive provider reads is an adapter option (`P-06`).

## 7.4 Database integration (Deliverable 15) — Prisma + PostgreSQL/PostGIS

**Constraints honoured:** Phase 3 resources are the model (§03.2); there is **no ratified GeoVerse relational schema in-repo** (`G-01`): the `frontend/server` Prisma/SQLite schema belongs to ReqForge and is **not** adopted. Phase 6 must first obtain/ratify the Phase 2 schema (`P-01`); until then this section fixes *how* Prisma/PostGIS will be integrated, not new columns.

- **Prisma strategy:** single Prisma schema targeting PostgreSQL; repositories are the only Prisma callers (`03` §3.4); enums for status/kind fields (never free strings); snake_case DB columns mapped to wire DTOs only at controllers (internal models may keep Prisma defaults). `prisma migrate` workflow: migrations reviewed like code, destructive changes flagged (ReqForge dbdesign precedent: destructive statements marked, never auto-executed).
- **PostGIS:** `postgis` extension enabled via migration; spatial columns/indexes (`USING GIST`) **only where the ratified schema defines geometry**; spatial queries as bound-parameter raw SQL confined to `repositories/spatial/*`; `ST_EnvIntersects`/bbox predicates mirror wire validation (§06.6).
- **Connection management:** Prisma connection pool sized per process role (API vs worker, `P-06` numbers — sized in Phase 7 load tests, not asserted here); `DATABASE_URL` from env; readiness probe (§08.4) checks DB+Redis reachability; graceful shutdown drains transactions then closes pools.
- **Indexing guidance for Phase 6 schema ratification:** FK columns, `(project_id, created_at)` on project-scoped collections, `(status, created_at)` on jobs, unique `(email)`, unique `(project_id, user_id)` membership, partial indexes for terminal-state sweeps. Query plans verified in Phase 7.
- **Consistency/concurrency:** §03.4 (transactions for chat-pair, analysis+job, last-owner guard, report+job; DB uniques backstop application checks; optimistic version on editable aggregates).
- **Migrations & seeds:** expand/contract for destructive changes; seed only demo data clearly labelled simulated (§06.2 rule 4); environments never share databases.

## 7.5 Diagram 9 — Database interaction architecture

```mermaid
flowchart TB
    subgraph Proc["Processes"]
        API[API process]
        WK[Worker processes]
    end
    subgraph Repos["Repositories (only DB talkers)"]
        R1[IdentityRepo] 
        R2[ProjectRepo · DatasetRepo]
        R3[AssistantRepo · AnalysisRepo · ReportRepo]
        R4[NotificationRepo · AuditRepo]
        R5[SpatialRepo<br/>PostGIS raw SQL, bound params]
    end
    subgraph DB["PostgreSQL + PostGIS"]
        T[(Tables per ratified Phase 2 schema<br/>P-01 — not invented here)]
        GIST[(GiST spatial indexes<br/>iff geometry columns ratified)]
    end
    API --> R1 & R2 & R3 & R4
    WK --> R2 & R3 & R4
    R2 & R3 -. spatial reads .-> R5
    R1 & R2 & R3 & R4 & R5 --> T
    T --- GIST
    API -. queues/cache/limits .-> RD[(Redis §07.3)]
    WK -. queues .-> RD
```

**Explanation.** Tenancy scoping (`project_id`) is enforced inside repositories, so a service cannot accidentally query across projects; spatial SQL is quarantined in one repository type; transactions spanning aggregates are orchestrated by the owning service via Prisma interactive transactions passed to participating repositories (§03.4) — repositories expose a `tx` client parameter rather than opening their own transactions.

## 7.6 File/object storage boundary

Datasets, outputs and reports live outside web root; services store/fetch via a storage adapter interface (local-disk implementation for dev; S3-compatible candidate `P-06` — **not selected here**). Download paths (N7/R4) stream through authorised handlers or 302 to short-lived signed URLs (Phase 3 reserves both; Phase 6 chooses per deployment, `P-06`). Virus-scan hook reserved at processing seam (Phase 3 `08` §8.4).
