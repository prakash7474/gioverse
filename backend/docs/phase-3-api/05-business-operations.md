# 05 — Business Operation Specifications (Deliverable 7)

Each operation: preconditions → authz → input → rules/state change → success → failures. Operations not expressible as plain CRUD are marked ★.

## OP-01 ★ Dataset upload & processing (D3→D4→D5)
- **Pre:** authenticated project_member+ (viewer forbidden); project not archived (archived → 409 `PROJECT_ARCHIVED`).
- **Init input:** filename, size_bytes, optional checksum_sha256/content_type. Server validates extension→format map (shapefile/geojson/csv/geotiff/gpkg/kml/jpeg/png — inherited from mock, ratified here), size ≤ limit (default 512 MiB, Phase 4 tunable), declared size >0. Unsupported → 415 `UNSUPPORTED_FORMAT` (message lists supported); oversize → 413.
- **Content:** raw bytes or multipart file part. Optional `Content-SHA256` header; if declared at init the server MUST verify, mismatch → 400 `CHECKSUM_MISMATCH` and upload → failed.
- **Complete:** server sniffs actual format (zip container inspected for .shp), extracts metadata async (crs, geometry, feature_count, bbox, fields), status `processing → ready|failed`. Failure (corrupt, CRS unresolvable, zip without shapefile) → dataset `failed` with user-safe `error`, upload session `failed`. Success → 202 with Dataset(status=processing) + Location; clients poll dataset/job.
- **Idempotency:** complete with same Idempotency-Key returns same dataset; double-complete without key → 409.

## OP-02 ★ Delete dataset referenced by running analysis (D9)
Pre: project_member+. If dataset is input to a `queued|running` analysis → 409 `DATASET_IN_USE` (client must cancel/delete analysis first) — no silent cascade. If referenced by completed analyses/reports, deletion allowed but historical `datasets_used` retains snapshot `{id,name,format}` (id may dangle; name preserved) — analyses remain readable. Deleting also removes map layer reference from MapConfiguration.

## OP-03 ★ Archive / restore / delete project (P5, P6, P7)
- Archive (owner only): active→archived; writes blocked (409 `PROJECT_ARCHIVED` on dataset upload, message send, analysis/report create); reads + downloads still allowed; running jobs: cancel on archive or let finish? **Decision: archive cancels queued jobs, running jobs run to completion** (documented; Phase 4 confirms worker behaviour).
- Restore (owner): archived→active.
- Delete (owner, `?confirm_name` must equal project name exactly): soft-delete; cascades: datasets/files, analyses+outputs, reports, conversations/messages, jobs, map config removed; notifications linking to them suppressed. Running analyses → 409 unless caller passes `?force=true` (then cancel-then-delete). Restore of deleted project: not available (admin-only recovery, U-05).

## OP-04 ★ Assistant query → workflow proposal (C5)
- **Pre:** project_member+; project active; at least one `ready` dataset (else still accept message but workflow warnings include no-datasets — mock behaviour preserved, returned in workflow.warnings, not an error).
- **Input:** content (1–4000 chars), optional dataset_ids (each must be ready+in-project else 422 listing offending ids).
- **Rules:** server persists user+assistant messages atomically; assistant reply + proposed Workflow (steps with ids, required_dataset_ids by id — **never by name**, fixing mock G-07 fragility — warnings, estimated_seconds) stored server-side with status `proposed`. Planning call is synchronous with a hard 30s server timeout; on timeout → 202 with user_message only + a follow-up assistant message? **U-08 decides**: recommended v1 = synchronous ≤30s else 503 `ASSISTANT_UNAVAILABLE` (retryable). Streaming (SSE) is Phase 4+ option, not v1 contract.
- **Rate limit:** per-user (e.g. 20/min) → 429 + Retry-After.
- **Failure modes:** 401/403, 404 project, 422 validation / unknown dataset, 429, 502/503 assistant provider down.

## OP-05 ★ Execute workflow (create analysis, N2 workflow_execution)
- **Pre:** project_member+; referenced workflow exists in this project, status `proposed`; all required datasets still exist and are `ready`; project active.
- **Input:** `{kind, source_workflow_id, title?}` only. **Client-supplied steps/dataset lists are ignored-or-422** (mass-assignment guard) — server uses persisted workflow (G-07).
- **Rules:** creates Analysis(kind=workflow_execution, status=queued) + Job; workflow status → `executed`, message.analysis_id set; notification to creator on completion/failure (async).
- **Success:** 202 Analysis + Location. Idempotency-Key strongly recommended; replay returns original analysis (200? **201/202 with `Idempotent-Replay: true`** header — contract: same status code as first response).
- **Failures:** 404 workflow, 409 workflow already executed/dismissed or dataset not ready (`DATASET_NOT_READY`), 422 unknown refs, 429.

## OP-06 ★ Satellite index computation (N2 satellite_index)
- **Pre:** project_member+. `scene_ids` 1–20, each resolvable with provider; bbox valid.
- **Rules:** creates Analysis(kind=satellite_index) + Job on raster worker. Legacy `POST /satellite/index {sceneIds,index,bbox}` → this (BC-7). Result outputs land as Analysis outputs (raster/product), downloadable via N7.

## OP-07 ★ Cancel / retry analysis (N8/N9)
- Cancel: only creator or project_admin+; only queued/running → `cancelled`; job cancelled; completed/failed/cancelled → 409 `ANALYSIS_NOT_CANCELLABLE`.
- Retry: only failed/cancelled (or completed? No — completed retry creates a *new* analysis via N2); creates new Analysis (new id) copying spec (U-09: new-id recommended) → 202. Running → 409.

## OP-08 Project membership changes (P9–P11)
- Invite by email: if no account, member row created in `invited` state and invite email sent (Phase 4); v1 API accepts email and returns member with `user_id:null` until accepted — **U-02/U-05 confirm** whether invite-accept flow is v1 or members must pre-exist. Role changes cannot demote/remove the last owner; owner role transfer = PATCH target to owner + PATCH old to admin (two calls, atomicity deferred to Phase 4).

## OP-09 ★ Satellite scene search (S1)
- **Pre:** authenticated (any project not required — catalogue is global; optional `project_id` context accepted and ignored for authz).
- **Input:** mission, bbox, from/to dates, max_cloud_cover. Validation: bbox ordering/range, date range order+max span, cloud 0–100 → 422 per-field.
- **Rules:** server queries provider (Phase 4 picks provider; STAC catalogue assumed), normalises scenes; result snapshot stored with TTL (1h default) retrievable via S2. Provider error → 502 `PROVIDER_ERROR`, timeout → 504/502 (never leak provider payload/keys). Not cacheable as GET (complex body) — POST+snapshot id gives retrievability.
- **Rate limit:** strict (provider cost).

## OP-10 Report generation (R2)
- **Pre:** project_member+; analysis exists in project and `completed` (else 409 `ANALYSIS_NOT_COMPLETED`); formats ⊆ {pdf,csv,geojson,geotiff} else 422.
- **Rules:** creates Report(generating/queued)+Job; on ready, `pages` set (pdf), download via R4 with `?format=` (unproduced format → 422). Idempotency-Key supported.

## OP-11 Email verification / password reset (A6–A9)
- Tokens: single-use, ≥32 bytes random, stored hashed, TTL (verify 24h, reset 1h — Phase 4 security-tunes), request endpoints always-202 for reset (no enumeration); resend rate-limited; confirming a reset revokes all sessions. Expired verification token → 410 `TOKEN_EXPIRED`.

## OP-12 Mark-all-read (T4)
- **Pre:** self. Marks all unread → read atomically; returns `{updated_count}`. (Bulk operation, hence POST, not PATCH-all.)
