# 08 — API-to-Service Mapping, Error Handling, Logging & Scalability (Deliverables 16–20; brief §8, §13)

## 8.1 API-to-service mapping (Deliverable 16) — every Phase 3 group, contract unchanged

| Endpoints (Phase 3 `03`) | Controller → Service → Repository | Middleware gates beyond auth |
|---|---|---|
| A1–A9 auth flows | `auth.*` → IdentityService → User/Session repos; email via job queue | rate-limit strict; cookie+custom-header on A3–A5 |
| A10–A15 users | `users.*` → IdentityService (self) / IdentityService.admin (A14–A15, platform_admin) | field allow-lists (A11); 404-hiding non-admin reads (A13) |
| P1–P7 projects | `projects.*` → ProjectService → ProjectRepo | `Idempotency-Key` on P1; owner-only P5–P7 (guard in service, tx for cascades OP-03) |
| P8–P11 members | `members.*` → ProjectService.members | last-owner guard in tx (OP-08) |
| D1–D11 datasets/uploads | `datasets.*`, `uploads.*` → DatasetService (+ processing jobs) | upload content limits/checksum middleware; OP-01/OP-02 in service |
| C1–C7 conversations/messages | `conversations.*`, `messages.*` → AssistantService → AI orchestrator (§05) | assistant rate profile; planner timeout |
| N1–N10 analyses | `analyses.*` → AnalysisService → Analysis/Job repos; steps executed by workers | `Idempotency-Key` N2/N9; creator-or-admin cancel (OP-07) |
| N4–N7 results/rows/outputs | read paths → AnalysisService (results assembled from stored outputs; rows paginated in repo) | 409 not-ready mapping |
| N11–N13 jobs | `jobs.*` (read-only) → JobService → JobRepo, scoped to caller's projects | existence-hiding 404 (§04.3) |
| R1–R5 reports | `reports.*` → ReportService (+ report jobs) | `Idempotency-Key` R2; formats enum validated |
| S1–S3 satellite | `satellite.*` → SatelliteService → provider adapter (§06) | satellite rate profile; provider-error mapping 502/504 |
| M1–M3 map/layers | `mapConfiguration.*` → MapConfigService; layers = derived read model (DatasetRepo + Analysis outputs) | layer-ref validation 422 |
| T1–T5 notifications | `notifications.*` → NotificationService (self-scoped repos) | bulk read-all atomic update (OP-12) |
| O1–O4 ops | `ops.*` → health/readiness/meta handlers | public; readiness internal-only in prod (`U-10`) |

Validation/pagination/versioning/rate-limit/idempotency mechanisms are exactly Phase 3 `07`/`08` (Zod allow-lists, page+cursor rules, `/api/v1` URL versioning with deprecation headers, `Retry-After`, `Idempotent-Replay`) — implemented once in `http/` + middleware (§04.1), never per-controller ad hoc.

## 8.2 Error handling strategy (Deliverable 17)

- **Taxonomy:** single `ApiError` base (HTTP status + stable `DOMAIN_REASON` code + safe message + optional field `details[]`), mirroring the ReqForge `http/errors.ts` pattern but with the Phase 3 envelope/codes.
- **Mapping:** Zod → 422 `VALIDATION_FAILED` (per-field details); unknown field → 422 `FIELD_NOT_ALLOWED`; Prisma uniques → 409 with field detail; state/illegal-transition → 409 codes (`DATASET_IN_USE`, `ANALYSIS_NOT_READY`, `UPLOAD_STATE_INVALID`, `PROJECT_ARCHIVED`, `LAST_OWNER`…); auth failures → 401 family; permission → 403; hidden/absent → 404; provider → 502 `PROVIDER_ERROR` (timeout 504 per catalogue); unhandled → 500 `INTERNAL_ERROR` generic.
- **Precedence:** `401 → 403/404 → 409 → 422 → 429 → 5xx` (Phase 3 §7.1).
- **Never leaked:** stacks, SQL/driver text, provider payloads/keys, filesystem paths. Full detail goes to structured logs keyed by `request_id` only.
- **Worker failures** are errors too: job `error` fields carry the same user-safe messages; detail in worker logs/metrics.

## 8.3 Standard responses (recap, contract-owned)

Bare resource (single) · `{data[], pagination}` (collections, page or cursor per endpoint) · `{updated_count}` (T4) · 204 empty · file stream/302 (N7/R4). `X-Request-Id` on everything; `ETag` on GET 200s; `Location` on 201/202 creates.

## 8.4 Logging & monitoring architecture (Deliverable 19)

| Signal | Design |
|---|---|
| Structured logs | JSON lines: `request_id, user_id?, project_id?, route, status, latency_ms, service, outcome` + error code; secrets/tokens/passwords/provider keys redacted by key-name allow-listing (log fields, not values, by default) |
| Audit events | Domain `AuditEvent` rows (auth/admin/membership/mutations) in mutation transactions (§03.4) — distinct from operational logs |
| Metrics | HTTP (rate/latency/errors per route), job queues (depth, wait, failures, retries per kind), provider adapters (calls, timeouts, breaker state), LLM (calls, tokens, latency, validation-reject rate), DB pool saturation — emitted as counters/histograms, scraped per Phase 8 choice (`P-06`, not selected here) |
| Health | `GET /health` liveness (process only) · `GET /ready` checks DB+Redis (503 when not ready) · `/meta` version/build — per Phase 3 O1–O4 |
| Alerting hooks (Phase 8) | Queue-depth growth, provider breaker open, 5xx-rate, refresh-reuse events → notification/audit already modelled; sink/tooling is deployment-phase (`P-06`) |

## 8.5 Scalability & performance strategy (Deliverable 20)

- **Stateless API:** all session/rate/idempotency state lives in Redis/DB → horizontal API replicas behind the Phase 8 proxy; workers scale per queue independently (§07.2).
- **Connection pooling:** Prisma pools sized per process role (numbers set by Phase 7 load evidence, `P-06` — none asserted here); workers cap DB concurrency below API headroom.
- **Query discipline:** summary-vs-detail shapes (Phase 3 §8.3) prevent payload N+1; repositories eager-load only contract `include`s (depth 1); list endpoints rely on §07.4 indexes; `total_items` may degrade to `null + has_next` heuristic on huge tables (contract-permitted, Phase 3 §7.3).
- **Caching:** §07.3 (membership hot path, provider reads with honesty constraints, idempotency/rate-limit in Redis).
- **Payload bounds:** JSON 1 MiB, pagination caps (100 / rows 200), preview ≤100 rows, upload 512 MiB default (Phase 3 defaults; chunked/resumable upload is an **additive Phase 6 candidate behind the same D3–D5 contract**, `P-05` — not in v1 clients' way).
- **Backpressure:** 202-async for all heavy work; 429 + `Retry-After` sheds excess before provider spend; queue-depth metrics drive worker scaling (Phase 8).

## 8.6 Reliability: retries, breakers, timeouts, graceful degradation

| Mechanism | Where | Rule |
|---|---|---|
| Timeouts | every outbound call (LLM 30 s contract, providers, DB/Redis clients) | bounded, logged, mapped to 502/503/504 |
| Retries | idempotent reads & job steps only | exponential backoff + jitter, capped attempts (`P-06`), dead-letter visibility via Job error |
| Circuit breaker | LLM + each provider adapter | open after consecutive-failure threshold → fast-fail feature; half-open probe; thresholds `P-06` |
| Graceful degradation | cache down → DB/provider direct (rate-limits fail **closed** on auth, open-with-alerting on reads — ruling `P-09`); LLM down → 503 assistant only; satellite down → 502 search only, datasets/analyses unaffected; Redis queue down → enqueue fails transactionally with 503 (never silently drop work) |
| Health/readiness | §08.4 | readiness gates traffic; liveness never depends on providers |

These are **design targets**; no reliability/performance figure is claimed as measured (Phase 7 evidences them).
