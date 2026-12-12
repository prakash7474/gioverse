# 03 — REST Endpoint Catalogue (Deliverables 3, 4, 6)

Base: `https://api.gioverse.example.com/api/v1` (production) / `/api/v1` behind dev proxy. All authenticated unless marked **Public**. All responses JSON (`application/json`) unless a download. Every request/response also carries `X-Request-Id` (echoed) and the standard error envelope on failure (see `07-…md`).

Legend: Auth = `Bearer` access token; Perm = minimum role (see `06-…md`). `Idem` = supports `Idempotency-Key`. Status codes listed = success + notable failures (4xx/5xx common to all are in the global matrix, §3.4).

## 3.1 Identity & Access (BC-A)

| # | Method | Path | Purpose | Auth | Perm | Params / body (summary) | Success | Notes |
|---|---|---|---|---|---|---|---|---|
| A1 | POST | `/auth/register` | Create account + send verification email | Public | — | body: `RegisterRequest` | 201 `User` (limited) + message | 409 `EMAIL_IN_USE`; 422 validation |
| A2 | POST | `/auth/login` | Authenticate with email+password | Public | — | body: `{email,password}` | 200 `{access_token,token_type,expires_in,user}` + sets refresh cookie | 401 `INVALID_CREDENTIALS`; 403 `EMAIL_NOT_VERIFIED`/`ACCOUNT_SUSPENDED`; 429 |
| A3 | POST | `/auth/refresh` | Rotate refresh token, issue new access token | Cookie (refresh) | self session | no body (cookie) | 200 token payload + rotated cookie | 401 `REFRESH_TOKEN_INVALID/EXPIRED/REUSED` (reuse revokes family) |
| A4 | POST | `/auth/logout` | Revoke current refresh session | Bearer + Cookie | self | no body | 204 | 401 if no valid session |
| A5 | POST | `/auth/logout-all` | Revoke all sessions for user | Bearer | self | no body | 204 | forces re-login everywhere |
| A6 | POST | `/auth/password-reset/request` | Send password-reset email (no account enumeration) | Public | — | body `{email}` | 202 accepted (always, even if unknown) | 429 rate-limited |
| A7 | POST | `/auth/password-reset/confirm` | Set new password with token | Public | — | body `{token,new_password}` | 204 | 400/422 invalid/expired token |
| A8 | POST | `/auth/email-verification/request` | Resend verification email | Bearer | self (unverified) | no body | 202 | 429 |
| A9 | POST | `/auth/email-verification/confirm` | Verify email with token | Public | — | body `{token}` | 200 `{user}` | 400/410 invalid/expired |
| A10 | GET | `/users/me` | Current user profile | Bearer | self | — | 200 `User` | 401 |
| A11 | PATCH | `/users/me` | Update own profile/preferences (name, display prefs) | Bearer | self | body `UserPatch` (allow-list) | 200 `User` | 422; **no role/email/password here** |
| A12 | PATCH | `/users/me/password` | Change password (requires current password) | Bearer | self | body `{current_password,new_password}` | 204 | 401 wrong current; 422 weak |
| A13 | GET | `/users/{user_id}` | Read a user (admin or same project context minimal profile) | Bearer | admin or self | path `user_id` | 200 `UserPublic` | 403/404 (404 to hide existence from non-admins) |
| A14 | GET | `/users` | List users | Bearer | platform_admin | `?page&page_size&search&status&role&sort` | 200 paged `User[]` | 403 |
| A15 | PATCH | `/users/{user_id}` | Admin: suspend/activate/set platform role | Bearer | platform_admin | body `AdminUserPatch` | 200 `User` | 403/404/409 |

## 3.2 Projects & Membership (BC-B)

| # | Method | Path | Purpose | Auth | Perm | Params / body | Success | Notes |
|---|---|---|---|---|---|---|---|---|
| P1 | POST | `/projects` | Create project (creator becomes owner) | Bearer | authenticated | body `ProjectCreate` | 201 `Project` | 422 |
| P2 | GET | `/projects` | List projects visible to current user | Bearer | authenticated | `?page&page_size&search&status&sort&include=counts` | 200 paged `Project[]` | only member/owned |
| P3 | GET | `/projects/{project_id}` | Get project | Bearer | project_viewer+ | `?include=counts,members_summary` | 200 `Project` | 403/404 |
| P4 | PATCH | `/projects/{project_id}` | Update name/description/center/zoom | Bearer | project_admin+ | body `ProjectPatch` | 200 `Project` | 403/404/422 |
| P5 | POST | `/projects/{project_id}/archive` | Archive project (business op) | Bearer | project_owner | no body | 200 `Project` (status=archived) | 409 if already archived; see OP-10 |
| P6 | POST | `/projects/{project_id}/restore` | Restore archived project | Bearer | project_owner | no body | 200 `Project` (active) | 409 if not archived |
| P7 | DELETE | `/projects/{project_id}` | Soft-delete project (permanent after retention) | Bearer | project_owner | `?confirm_name=` (must match) | 204 | 409 active analyses running unless `?force=false` default; 422 name mismatch; U-05 |
| P8 | GET | `/projects/{project_id}/members` | List members | Bearer | project_viewer+ | `?page&page_size&role` | 200 paged `ProjectMember[]` | 403/404 |
| P9 | POST | `/projects/{project_id}/members` | Add/invite member | Bearer | project_owner/admin | body `{user_id|email, role}` | 201 `ProjectMember` | 404 user; 409 already member; 422 role |
| P10 | PATCH | `/projects/{project_id}/members/{user_id}` | Change member role | Bearer | project_owner | body `{role}` | 200 `ProjectMember` | 400 can't demote last owner; 403/404 |
| P11 | DELETE | `/projects/{project_id}/members/{user_id}` | Remove member / self-leave | Bearer | owner or self | — | 204 | 400 last owner cannot leave |

## 3.3 Datasets (BC-C)

| # | Method | Path | Purpose | Auth | Perm | Params / body | Success | Notes |
|---|---|---|---|---|---|---|---|---|
| D1 | GET | `/projects/{project_id}/datasets` | List datasets in project | Bearer | project_viewer+ | `?page&page_size&status&kind&format&search&sort` | 200 paged `Dataset[]` | — |
| D2 | GET | `/projects/{project_id}/datasets/{dataset_id}` | Get dataset detail | Bearer | project_viewer+ | `?include=fields` (fields included by default; can exclude) | 200 `Dataset` | 404 |
| D3 | POST | `/projects/{project_id}/datasets/uploads` | Initiate dataset upload session | Bearer | project_member+ | body `DatasetUploadInit` (filename, size_bytes, declared_format?, checksum_sha256?) | 201 `DatasetUpload` (status=initiated, includes upload method/URL/token + dataset_id placeholder) | 413 too large; 415 unsupported; 422 |
| D4 | PUT | `/projects/{project_id}/datasets/uploads/{upload_id}/content` | Upload bytes (single-shot; chunked/multipart-upload is Phase 4 extension) | Bearer | project_member+ (uploader) | `Content-Type: application/octet-stream` or `multipart/form-data` file=; `Content-Length` required | 204 | 409 wrong state; 413/415; 400 checksum mismatch |
| D5 | POST | `/projects/{project_id}/datasets/uploads/{upload_id}/complete` | Finalise upload → start async processing | Bearer | project_member+ (uploader) | no body | 202 `Dataset` (status=processing) | 409 not uploaded/invalid; Idem |
| D6 | GET | `/projects/{project_id}/datasets/uploads/{upload_id}` | Get upload session status | Bearer | project_member+ | — | 200 `DatasetUpload` | resume/progress support |
| D7 | DELETE | `/projects/{project_id}/datasets/uploads/{upload_id}` | Abort upload session | Bearer | project_member+ (uploader/owner) | — | 204 | 409 already completed |
| D8 | PATCH | `/projects/{project_id}/datasets/{dataset_id}` | Edit metadata (name, description) only | Bearer | project_member+ | body `DatasetPatch` | 200 `Dataset` | 409 not in ready/failed (cannot rename while processing) |
| D9 | DELETE | `/projects/{project_id}/datasets/{dataset_id}` | Delete dataset (and its stored file) | Bearer | project_member+ | — | 202 accepted (async delete) then 204 on poll OR 204 sync | 409 referenced by running analysis (see OP-08) |
| D10 | GET | `/datasets/{dataset_id}` | Convenience global read by id (resolves project auth) | Bearer | project_viewer+ | — | 200 `Dataset` | alias; 404 hides cross-project |
| D11 | GET | `/projects/{project_id}/datasets/{dataset_id}/preview` | Small preview/sample rows/geometry summary (safe subset) | Bearer | project_viewer+ | `?limit=` (max 100) | 200 `DatasetPreview` | 409 not ready; 404 |

## 3.4 Assistant & Conversations (BC-D)

| # | Method | Path | Purpose | Auth | Perm | Params / body | Success | Notes |
|---|---|---|---|---|---|---|---|---|
| C1 | GET | `/projects/{project_id}/conversations` | List conversations (v1: usually 1) | Bearer | project_viewer+ | `?page&page_size&sort` | 200 paged `Conversation[]` | — |
| C2 | POST | `/projects/{project_id}/conversations` | Create conversation | Bearer | project_member+ | body `{title?}` | 201 `Conversation` | v1 auto-creates default on first message too |
| C3 | GET | `/projects/{project_id}/conversations/{conversation_id}` | Get conversation metadata | Bearer | project_viewer+ | — | 200 `Conversation` | 404 |
| C4 | GET | `/projects/{project_id}/conversations/{conversation_id}/messages` | List messages (cursor pagination preferred; page also supported) | Bearer | project_viewer+ | `?cursor&limit` or `?page&page_size&sort=created_at` | 200 paged `ChatMessage[]` | cursor for chat scroll |
| C5 | POST | `/projects/{project_id}/conversations/{conversation_id}/messages` | Send user message; server produces assistant reply + proposed workflow | Bearer | project_member+ | body `ChatMessageCreate {content, dataset_ids[]}` | 201 `ChatMessagePair {user_message, assistant_message}` | **synchronous LLM-planning response** bounded by timeout (30s) → 202+poll alternative? see OP-04 & U-08. 422 empty/too long. 429. |
| C6 | GET | `/projects/{project_id}/conversations/{conversation_id}/messages/{message_id}` | Get one message | Bearer | project_viewer+ | — | 200 `ChatMessage` | — |
| C7 | POST | `/projects/{project_id}/conversations/{conversation_id}/messages/{message_id}/dismiss-workflow` | Dismiss a proposed workflow | Bearer | project_member+ | no body | 200 `ChatMessage` (workflow status dismissed) | 409 no workflow / already executed |

## 3.5 Analyses, Results, Jobs (BC-E)

| # | Method | Path | Purpose | Auth | Perm | Params / body | Success | Notes |
|---|---|---|---|---|---|---|---|---|
| N1 | GET | `/projects/{project_id}/analyses` | List analyses for project | Bearer | project_viewer+ | `?page&page_size&status&kind&search&sort&created_after&created_before` | 200 paged `Analysis[]` | — |
| N2 | POST | `/projects/{project_id}/analyses` | Create/execute analysis (from workflow OR direct satellite-index) | Bearer | project_member+ | body `AnalysisCreate` (oneOf: `workflow_execution` | `satellite_index`) | 202 `Analysis` (queued/running) + `Location` | Idem; 422 invalid ref; 409 dataset not ready; OP-05/OP-06 |
| N3 | GET | `/projects/{project_id}/analyses/{analysis_id}` | Get analysis | Bearer | project_viewer+ | `?include=workflow_steps` | 200 `Analysis` | 404 |
| N4 | GET | `/projects/{project_id}/analyses/{analysis_id}/results` | Result summary (stats/charts/methodology/outputs list/disclaimer) | Bearer | project_viewer+ | — | 200 `AnalysisResult` | 409 `ANALYSIS_NOT_READY` if not completed; 404 |
| N5 | GET | `/projects/{project_id}/analyses/{analysis_id}/rows` | Paginated result rows | Bearer | project_viewer+ | `?page&page_size&sort` | 200 paged `FeatureRow[]` | 409 not ready |
| N6 | GET | `/projects/{project_id}/analyses/{analysis_id}/outputs` | List output files | Bearer | project_viewer+ | — | 200 `{data:[OutputFile]}` | — |
| N7 | GET | `/projects/{project_id}/analyses/{analysis_id}/outputs/{output_name}` | Download an output file | Bearer | project_viewer+ | `?disposition=attachment|inline` | 200 file stream (`Content-Type` per format) | 404; signed-URL redirect variant allowed (302) — Phase 4 choice; contract reserves 200/302 |
| N8 | POST | `/projects/{project_id}/analyses/{analysis_id}/cancel` | Cancel running/queued analysis | Bearer | project_member+ | no body | 200 `Analysis` (cancelled) | 409 not cancellable; OP-07 |
| N9 | POST | `/projects/{project_id}/analyses/{analysis_id}/retry` | Retry a failed/cancelled analysis (new run, same spec) | Bearer | project_member+ | no body | 202 `Analysis` (new or reset — see U-09) | 409 not retryable; Idem |
| N10 | DELETE | `/projects/{project_id}/analyses/{analysis_id}` | Delete analysis record + outputs | Bearer | project_admin+ | — | 204 | 409 while running (cancel first) |
| N11 | GET | `/jobs` | List jobs for current user (across projects) | Bearer | authenticated | `?page&page_size&status&project_id&kind&sort` | 200 paged `Job[]` | scoped to user's projects |
| N12 | GET | `/jobs/{job_id}` | Get job | Bearer | project_viewer+ of owning project | — | 200 `Job` | 404 |
| N13 | GET | `/projects/{project_id}/jobs` | List jobs for a project | Bearer | project_viewer+ | `?page&page_size&status&kind&sort` | 200 paged `Job[]` | convenience nested view |

## 3.6 Reports (BC-F)

| # | Method | Path | Purpose | Auth | Perm | Params / body | Success | Notes |
|---|---|---|---|---|---|---|---|---|
| R1 | GET | `/projects/{project_id}/reports` | List reports | Bearer | project_viewer+ | `?page&page_size&status&analysis_id&sort` | 200 paged `Report[]` | — |
| R2 | POST | `/projects/{project_id}/reports` | Generate report for an analysis | Bearer | project_member+ | body `ReportCreate {analysis_id,title,formats[]}` | 202 `Report` (generating) | Idem; 422 unknown format; 409 analysis not completed; OP-11 |
| R3 | GET | `/projects/{project_id}/reports/{report_id}` | Get report metadata | Bearer | project_viewer+ | — | 200 `Report` | 404 |
| R4 | GET | `/projects/{project_id}/reports/{report_id}/download` | Download report (primary format / requested) | Bearer | project_viewer+ | `?format=pdf|csv|geojson|geotiff` | 200 file / 302 signed URL | 409 not ready; 404 format not produced |
| R5 | DELETE | `/projects/{project_id}/reports/{report_id}` | Delete report | Bearer | project_member+ | — | 204 | — |

## 3.7 Satellite (BC-G)

| # | Method | Path | Purpose | Auth | Perm | Params / body | Success | Notes |
|---|---|---|---|---|---|---|---|---|
| S1 | POST | `/satellite/scene-searches` | Search provider catalogue (creates a search result snapshot) | Bearer | authenticated | body `SatelliteSearchQuery` | 201 `SceneSearchResult {id,query,scenes[],pagination}` | **POST not GET** because bbox/complex filter body; not idempotent; 422; 502/503 provider error mapped; OP-09 |
| S2 | GET | `/satellite/scene-searches/{search_id}` | Retrieve previous search result | Bearer | owner of search | — | 200 `SceneSearchResult` | short TTL (e.g. 1h) |
| S3 | GET | `/satellite/scenes/{scene_id}` | Get scene metadata (by provider scene id, cached/normalised) | Bearer | authenticated | `?provider=sentinel-hub|earth-search` (if ambiguous) | 200 `SatelliteScene` | 404 |
| S4 | POST | `/projects/{project_id}/analyses` | (same as N2) Run satellite index | Bearer | project_member+ | body `AnalysisCreate.satellite_index {scene_ids[],index,bbox,output_name?}` | 202 `Analysis` (kind=satellite_index) | **No separate /satellite/index execution endpoint** — index is an Analysis; legacy `/satellite/index` mapped here (BC-7, G-06) |

## 3.8 Map Configuration & Layers (BC-B/derived)

| # | Method | Path | Purpose | Auth | Perm | Params / body | Success | Notes |
|---|---|---|---|---|---|---|---|---|
| M1 | GET | `/projects/{project_id}/map-configuration` | Get map config (center/zoom/basemap/layers) | Bearer | project_viewer+ | — | 200 `MapConfiguration` | replaces broken `GET /maps/{id}` |
| M2 | PATCH | `/projects/{project_id}/map-configuration` | Update map config | Bearer | project_member+ | body `MapConfigurationPatch` (partial: center,zoom,basemap,layers[]) | 200 `MapConfiguration` | 422 invalid layer ref |
| M3 | GET | `/projects/{project_id}/layers` | List available/active layers (datasets + analysis outputs) | Bearer | project_viewer+ | `?kind=&status=ready&include=source` | 200 `{data:[Layer]}` | derived read model |

## 3.9 Notifications (BC-H)

| # | Method | Path | Purpose | Auth | Perm | Params / body | Success | Notes |
|---|---|---|---|---|---|---|---|---|
| T1 | GET | `/notifications` | List current user's notifications | Bearer | self | `?page&page_size&unread_only=true&sort=-created_at` | 200 paged `Notification[]` | per-user only |
| T2 | GET | `/notifications/{notification_id}` | Get one notification | Bearer | self (recipient) | — | 200 `Notification` | 404 hides others' |
| T3 | PATCH | `/notifications/{notification_id}` | Mark read/unread | Bearer | self | body `{read:true|false}` | 200 `Notification` | — |
| T4 | POST | `/notifications/read-all` | Mark all read (bulk state change) | Bearer | self | no body | 200 `{updated_count}` | replaces `POST /notifications/read`; POST used because it's a bulk operation (not a single-resource PATCH) |
| T5 | DELETE | `/notifications/{notification_id}` | Dismiss notification | Bearer | self | — | 204 | — |

## 3.10 Operational / meta

| # | Method | Path | Purpose | Auth | Perm | Success |
|---|---|---|---|---|---|---|
| O1 | GET | `/health` | Liveness | Public | — | 200 `{status:"ok",time}` |
| O2 | GET | `/ready` | Readiness (deps reachable) | Public/internal | — | 200 / 503 |
| O3 | GET | `/openapi.json` | OpenAPI 3.1 document | Public | — | 200 (or 404 in prod if hidden — U-10) |
| O4 | GET | `/meta` | API version/build info | Public | — | 200 `{api_version,build,docs_url}` |

## 3.11 CRUD matrix (Deliverable 6)

| Resource | Create | Read (one) | Read (many) | Update (full/partial) | Delete | Business ops (non-CRUD) |
|---|---|---|---|---|---|---|
| User (self) | POST /auth/register (A1) | GET /users/me (A10) | admin GET /users (A14) | PATCH /users/me (A11), PATCH /users/me/password (A12) | (soft-delete admin-only, Phase 4) | verify/reset/login/logout/refresh |
| Project | POST /projects (P1) | GET /projects/{id} (P3) | GET /projects (P2) | PATCH /projects/{id} (P4) | DELETE /projects/{id} (P7 soft) | archive (P5), restore (P6) |
| ProjectMember | POST /projects/{id}/members (P9) | — (in list) | GET /projects/{id}/members (P8) | PATCH /projects/{id}/members/{uid} (P10) | DELETE (P11) | — |
| Dataset | via upload complete (D3-D5) | GET .../datasets/{id} (D2/D10) | GET .../datasets (D1) | PATCH .../datasets/{id} (D8 metadata only) | DELETE (D9) | upload session lifecycle, preview (D11) |
| DatasetUpload | POST (D3) | GET (D6) | — | — (state via complete/abort) | DELETE/abort (D7) | complete (D5), content PUT (D4) |
| Conversation | POST (C2) | GET (C3) | GET (C1) | — (title patch optional, deferred) | — (archive deferred) | — |
| ChatMessage | POST (C5) | GET (C6) | GET (C4) | — immutable | — | dismiss-workflow (C7) |
| Analysis | POST (N2) | GET (N3) | GET (N1) | — (server-managed state) | DELETE (N10) | cancel (N8), retry (N9) |
| AnalysisResult/Rows/Outputs | — | GET (N4/N6/N7) | GET (N5/N6) | — | — (with analysis) | download (N7) |
| Job | — (system) | GET (N12) | GET (N11/N13) | — | — | — |
| Report | POST (R2) | GET (R3) | GET (R1) | — | DELETE (R5) | download (R4) |
| MapConfiguration | seeded with project | GET (M1) | — (singleton) | PATCH (M2) | — | — |
| SceneSearch | POST (S1) | GET (S2) | — | — | — (TTL expiry) | — |
| Notification | — (system) | GET (T2) | GET (T1) | PATCH (T3) | DELETE (T5) | read-all (T4) |

## 3.12 HTTP method & status-code matrix (Deliverable 4)

| Status | Meaning | When used (Gioverse-specific) |
|---|---:|---|
| 200 OK | Synchronous success with body | GET reads, PATCH updates, login/refresh token payloads, cancel returning updated resource, read-all count |
| 201 Created | New resource created | register, create project/member/conversation, upload session init, scene search created |
| 202 Accepted | Accepted for async processing | password-reset request, email-verification resend, dataset upload complete (processing), analysis create/retry, report generate, async delete acknowledgement if used |
| 204 No Content | Success, no body | logout, logout-all, password change/confirm, upload-content PUT, abort upload, delete member/notification/report/analysis/dataset (sync) |
| 400 Bad Request | Malformed syntax / invalid param shape | bad JSON, invalid UUID format, impossible bbox ordering, missing Content-Length on upload, wrong current state expressed as bad request (prefer 409 where it's a state conflict) |
| 401 Unauthorized | **Not authenticated** (missing/invalid/expired credentials) | missing Bearer, expired access token, invalid/expired/reused refresh token, wrong current password is 401 on `/users/me/password`? — **401** only when credentials (token) invalid; wrong current-password → **422** `INVALID_CURRENT_PASSWORD` to avoid conflation (documented exception, see `06-…md`) |
| 403 Forbidden | **Authenticated but not allowed** | lacks role/project membership, suspended account, email-not-verified where gated, cross-project access (or 404 to hide) |
| 404 Not Found | Resource absent or hidden | unknown id, or cross-project resource when caller must not learn existence |
| 409 Conflict | State/version conflict | email in use, duplicate member, archive already archived, cancel not-running, dataset referenced by running analysis, upload wrong state, analysis not ready for results, idempotency key reuse with different payload |
| 410 Gone | Known resource/token expired/removed permanently in a way client should act on | expired email-verification token (optional; 400 also acceptable — we use 410 for expired verification token, 400 for malformed) |
| 413 Content Too Large | Body/file exceeds limit | dataset too large, request body > limit |
| 415 Unsupported Media Type | Wrong content type or unsupported dataset format | non-JSON body to JSON endpoint; unsupported file extension/format |
| 422 Unprocessable Content | Syntactically valid but semantically invalid | field validation failures, weak password, bbox out of range, unknown dataset_ids, empty content, invalid enum, business rule violation that is not a state conflict |
| 429 Too Many Requests | Rate limit exceeded | login/register/reset/resend, assistant query, scene search; `Retry-After` header required |
| 500 Internal Server Error | Unexpected server fault | unhandled exception — generic envelope, no stack trace |
| 502 Bad Gateway | Upstream/provider failure | satellite provider/catalogue unreachable or bad response |
| 503 Service Unavailable | Temporarily unavailable | readiness failed, maintenance, overloaded queue; `Retry-After` when known |
| 504 Gateway Timeout | Upstream timeout | satellite provider timeout (mapped) — optional; 502 acceptable |

Global headers: `X-Request-Id` (always), `RateLimit-*` / `Retry-After` (429), `Location` (201/202 where a canonical GET exists), `Idempotency-Key` echo (when supplied), `Deprecation`/`Sunset`/`Link` (deprecated endpoints).
