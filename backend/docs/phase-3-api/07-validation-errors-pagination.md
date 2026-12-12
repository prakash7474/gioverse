# 07 — Validation Strategy, Error Handling, Pagination/Filtering/Sorting (Deliverables 10, 11, 12)

## 7.1 Validation layers (all enforced server-side; client validation is cosmetic)

| Layer | Rules | Failure → |
|---|---|---|
| Syntax/transport | JSON parseable when `Content-Type: application/json`; body ≤ 1 MiB JSON (uploads exempt, own limits); unknown top-level fields → 422 `FIELD_NOT_ALLOWED` (mass-assignment guard, strict allow-list per endpoint); duplicate JSON keys rejected by parser config | 400 malformed, 413, 422 |
| Path params | UUID format for all `{*_id}` (except provider scene ids — opaque string ≤255); resource must exist in parent scope | 400 malformed id; 404 absent/cross-project |
| Query params | `page≥1`, `1≤page_size≤100` (default 25; rows cap 200), `sort` allow-listed per collection, unknown filter keys → 422, enum filters validated | 422 `VALIDATION_FAILED` w/ per-field details |
| Headers | `Content-Length` required on PUT content; `Idempotency-Key` ≤128 chars if present; `Authorization` shape | 400 |
| Field semantics | per-field rules in `04-…md` (lengths, ranges, patterns: email, sha256 hex, EPSG, bbox ordering `min<max`, lon∈[-180,180], lat∈[-90,90], zoom 0–22 server-accepted (client guidance 1–18), dates ISO, cloud 0–100) | 422 field details |
| Business/relational | referenced ids exist in project & ready where required; state preconditions; uniqueness (email, member pair); last-owner guard | 404 (hidden/absent), 409 (state/unique), 422 (semantic — chosen per OP) |

Error precedence (when several apply): 401 → 403/404(authz/existence) → 409 state → 422 validation → 429 → 5xx. (Rate limiting may pre-empt with 429 before auth on public endpoints.)

## 7.2 Standard error envelope (Deliverable 11)

```json
{ "success": false,
  "error": { "code": "VALIDATION_FAILED", "message": "Request validation failed",
             "details": [ {"field":"email","message":"Invalid email address"} ],
             "request_id": "9b1d…", "docs_url": "/api/v1/meta" } }
```
- `code`: stable, UPPER_SNAKE, machine-switchable (catalogue in OpenAPI `ErrorCode`). `message`: human, safe, localisable later (no interpolation of secrets/paths/SQL). `details[]`: optional, field-level `{field,message,code?}`. `request_id` mirrors `X-Request-Id`.
- Success shapes: single resource → bare object (201/202/200 as per catalogue); collections → `{ "data":[…], "pagination":{…} }`; bulk read-all → `{updated_count}`; 204 → empty body.
- Never expose: stack traces, DB/driver messages, provider payloads/keys, file-system paths, SQL. Unknown exceptions → 500 `INTERNAL_ERROR` with generic message; full detail only in server logs keyed by request_id.

### Error code catalogue (core set; extensions MUST follow pattern `DOMAIN_REASON`)
`UNAUTHENTICATED, TOKEN_EXPIRED, REFRESH_TOKEN_INVALID, REFRESH_TOKEN_REUSED, INVALID_CREDENTIALS, EMAIL_NOT_VERIFIED, ACCOUNT_SUSPENDED, FORBIDDEN, NOT_FOUND, VALIDATION_FAILED, FIELD_NOT_ALLOWED, INVALID_CURRENT_PASSWORD, WEAK_PASSWORD, EMAIL_IN_USE, CONFLICT, PROJECT_ARCHIVED, LAST_OWNER, DATASET_NOT_READY, DATASET_IN_USE, ANALYSIS_NOT_READY, ANALYSIS_NOT_COMPLETED, ANALYSIS_NOT_CANCELLABLE, UPLOAD_STATE_INVALID, CHECKSUM_MISMATCH, UNSUPPORTED_FORMAT, TOKEN_EXPIRED(410)…` — note: same code string with different HTTP status is forbidden; expired-verification uses distinct code `VERIFICATION_TOKEN_EXPIRED` (410), expired-reset uses `RESET_TOKEN_EXPIRED` (400) — documented asymmetry for frontend handling (both retry-able via resend/request).

Conflict specifics: uniqueness → 409 with `details` naming the field (`email`/`user_id`). State conflicts → 409 with current state in message (no `details` needed).

## 7.3 Pagination (Deliverable 12)

- **Page-based (default, all collections):** `?page=1&page_size=25` (max 100; analysis rows max 200). Response pagination object:
```json
"pagination": {"page":1,"page_size":25,"total_items":137,"total_pages":6,"has_next":true,"has_prev":false}
```
- **Cursor (chat messages N… C4 + any append-heavy feed):** `?cursor=<opaque>&limit=50` → `{data, pagination:{next_cursor:string|null, has_next}}`. Cursor is opaque (encoded position+direction), never a bare id clients construct. Mixing cursor+page on same endpoint → 422.
- Defaults: page_size 25, chat cursor limit 50. `total_items` is an exact count (datasets/analyses-scale) — Phase 4 may cap with `total_items:null + has_next` heuristic for huge tables (contract permits null).

## 7.4 Filtering / sorting / searching

- **Filter syntax:** exact-match query params named after fields (`status=ready`, `kind=vector`, `format=geojson`, `project_id=`, `analysis_id=`, `unread_only=true`, `role=member`); ranges `created_after/created_before` (ISO timestamps, inclusive-after/exclusive-before documented per endpoint — v1: `>=`/` <`); repeated params for multi-value enums (`status=ready&status=failed`) = OR within filter, AND across filters.
- **Sort:** `?sort=-created_at` (`-` = desc, comma-separated up to 3 keys, allow-list per collection: projects `name,created_at,updated_at`; datasets `name,uploaded_at,size_bytes,status`; analyses `created_at,title,status`; jobs `created_at,status`; notifications `-created_at` default only). Default sorts: newest-first (`-created_at`) everywhere except messages (asc chronological for cursor feeds — documented).
- **Search:** `?search=<text>` case-insensitive substring over listed fields per collection (projects: name/description; datasets: name; analyses: title/description; users(admin): name/email) — max 100 chars, trimmed; no stemming/full-text operators in v1 (Phase 4+).
- Unknown `sort`/filter field → 422 (never silently ignore — prevents false-confidence UIs).

## 7.5 Include/expansion & polling conventions (relationships, part of D12/D15)

- `?include=` comma allow-list per endpoint (e.g. project `counts` (default on in list? No: counts cheap—include by default in project shape, `include` reserved for `members_summary`); message `workflow` (default included when present)); unknown include → 422. Max depth 1 (no `include=analyses.reports.author`).
- **Polling async ops:** after 202, poll resource every 1–3s with backoff until terminal status (`completed|failed|cancelled|ready`); `Retry-After` header on 202 gives initial hint (e.g. 2). No websocket/SSE in v1 (Phase 4 option, U-08). ETag/`If-None-Match` supported on single-resource GETs (Phase 4 may implement; contract: servers MUST send `ETag` on GET 200s).

## 7.6 Validation examples

```json
422 {"success":false,"error":{"code":"VALIDATION_FAILED","message":"Request validation failed","details":[{"field":"bbox","message":"minLon must be < maxLon"},{"field":"content","message":"Must not be empty"}],"request_id":"…"}}
409 {"success":false,"error":{"code":"DATASET_IN_USE","message":"Dataset is used by a running analysis","request_id":"…"}}
401 {"success":false,"error":{"code":"TOKEN_EXPIRED","message":"Access token expired","request_id":"…"}}
```
