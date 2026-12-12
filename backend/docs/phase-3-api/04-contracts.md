# 04 — Request & Response Contracts (Deliverable 5)

Authoritative machine contract: `openapi.yaml`. This doc adds human-readable field rules, validation, examples, and the legacy camelCase→snake_case mapping. All JSON field names are snake_case (ADR-004). Timestamps: RFC 3339 UTC (`2026-12-11T10:24:00Z`). Money: none in v1. Coordinates: `[lon, lat]` (GeoJSON order) everywhere; bbox = `[minLon, minLat, maxLon, maxLat]`.

Standard types used below: `id: string (uuid)`, `timestamp: string(date-time)`, `bbox: [number,number,number,number]`, `enum` as listed. "RW" = client-writable, "RO" = server-derived read-only, "—" = omitted from that shape.

## 4.1 Common

| Field | Type | Req | Null | Notes |
|---|---|---|---|---|
| `id` | string(uuid) | — RO | no | Opaque; never sequential |
| `created_at`,`updated_at` | timestamp | — RO | no | Server-set UTC |
| `success` | boolean | always | no | `true` on success envelopes that use envelope; bare resources omit it (see `07-…md` §5) |
| `request_id` | string | in errors + header | no | UUID, echoed as `X-Request-Id` |

## 4.2 Auth & User

### Register — `POST /auth/register`
Request `RegisterRequest`: `email` string(email, max 254, lower-cased, required), `password` string (8–128, ≥1 upper/lower/digit — strength policy U-02), `name` string (1–120, required).
Response 201 `UserLimited`: `{id, email, name, email_verified:false, status:"pending_verification", created_at}`. No tokens issued until verification+login (or auto-issue after verify — U-02).

### Login — `POST /auth/login`
Request `{email, password}` both required. Response 200: `{access_token, token_type:"Bearer", expires_in:900, user:{User}}` + `Set-Cookie: gioverse_refresh=…; HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth; Max-Age=2592000` (30d sliding via rotation). Errors: 401 `INVALID_CREDENTIALS`; 403 `EMAIL_NOT_VERIFIED` / `ACCOUNT_SUSPENDED`.

### Refresh — `POST /auth/refresh` (cookie only, no body)
Response 200 same token payload shape + new cookie. Rotation: presented token invalidated; reuse of an old token → 401 `REFRESH_TOKEN_REUSED` **and** whole family revoked (all sessions → user must re-login).

### User — `GET /users/me`, `PATCH /users/me`
`User`: `id,email,name,status(active|pending_verification|suspended),email_verified(bool),platform_role(user|admin),preferences(object, nullable keys theme?:string, default_basemap?:string),created_at,updated_at`. Never: `password_hash`, tokens, verification token.
`UserPatch` (allow-list only): `name?`, `preferences?{theme?,default_basemap?}`. Unknown/forbidden keys (email, platform_role, status) → 422 `FIELD_NOT_ALLOWED`.

### Password
`PATCH /users/me/password {current_password, new_password}` → 204. `POST /auth/password-reset/request {email}` → 202 always. `POST /auth/password-reset/confirm {token, new_password}` → 204 (also revokes all sessions). `POST /auth/email-verification/confirm {token}` → 200 `User`.

## 4.3 Project & Member

`ProjectCreate{ name(req, 1–120 trimmed), description(opt, default "", max 2000), center?( [lon,lat] ), zoom?(number 1–18, default 6) }`
`Project` (response): `id,name,description,status(active|archived|deleted),center[lon,lat],zoom,dataset_count,analysis_count,report_count (RO, computed), owner_id, my_role(owner|admin|member|viewer|null in list-for-admin), created_at,updated_at`. `deleted` projects are never returned (404) unless admin `?include_deleted=true` (deferred).

`ProjectPatch{ name?, description?, center?, zoom? }` — partial; empty object → 422.

`ProjectMember{ user_id, project_id, role(owner|admin|member|viewer), joined_at }` + embedded minimal `user:{id,name,email}` when listing (email only if requester is owner/admin or the member themself; otherwise `{id,name}`). Create body `{user_id?|email?, role}` exactly one of user_id/email. Role hierarchy: owner > admin > member > viewer.

## 4.4 Dataset & Upload

`DatasetUploadInit{ filename(req, 1–255, must have supported extension), size_bytes(req, >0, ≤ 512 MiB default — U-06/Phase4), content_type?(optional, advisory), checksum_sha256?(64 hex, optional) }`
Supported extensions/formats (from mock EXTENSION_MAP, preserved): `shapefile(.shp/.zip), geojson(.geojson/.json), csv, geotiff(.tif/.tiff), gpkg, kml, jpeg, png`. `.zip` assumed shapefile container; validation of `.zip` contents happens at processing (OP-01).

`DatasetUpload` (response): `{id, project_id, dataset_id, status(initiated|receiving|completed|failed|expired), filename, size_bytes, bytes_received, detected_format?(nullable), expires_at, created_at}`.
Flow: init (201) → `PUT .../content` raw bytes (204) → `POST .../complete` (202 `Dataset{status:processing}`). Single-request multipart convenience: server MAY accept multipart on the PUT (file part) — contract allows either raw octet-stream or multipart; clients must not send `project_id` as form field (nested path is authoritative; extra field → 422).

`Dataset`: `{id,project_id,name,format(enum),kind(vector|raster|tabular|track|image),status(processing|ready|failed|deleting),size_bytes,crs(string pattern EPSG:#### or OGC:CRS84 etc., RO),geometry_type(string|null, RO enum-ish: Point|LineString|Polygon|Multi*, null for raster/image),feature_count(number|null, RO),bbox(bbox|null, RO),coverage_label(string|null, RO),fields:[{name,type(string|number|date|geometry|boolean),sample(string)}] (RO, [] if none),layer_id(string|null, RO, = id when mappable),description(string?),error(string|null, RO, user-safe message only),uploaded_at,created_at,updated_at}`. Client-writable on create: filename-derived name defaults to filename stem; on PATCH: `name?, description?` only. All metadata fields RO — attempts to write them → 422.

`DatasetPreview{ dataset_id, status, sample_rows:[{attributes:object}], feature_count, fields }` (first N rows, max 100).

## 4.5 Assistant — Conversation, Message, Workflow

`Conversation{id,project_id,title(string?),status(active|archived),created_at,updated_at}`.
`ChatMessageCreate{ content(req, 1–4000, trimmed non-empty), dataset_ids?(uuid[], default [], max 50, each must exist+ready in project or 422) }`.
Response 201: `{ user_message: ChatMessage, assistant_message: ChatMessage }` (two messages created atomically per turn).
`ChatMessage{id,conversation_id,project_id,role(user|assistant),content,created_at,workflow?:Workflow, analysis_id?:string|null, disclaimer?:string|null}` — workflow present only on assistant messages that propose execution; `analysis_id` set after execution links back.
`Workflow{id,title,summary,intent,steps:[{id,title,detail,status(pending|running|done|failed|skipped)}], required_dataset_ids:[uuid], required_dataset_names:[string] (display only), warnings:[string], estimated_seconds(number), status(proposed|dismissed|executed|superseded)}`.
Workflow is server-persisted at proposal time; client never posts steps back (G-07). `dismiss-workflow` → 200 updated message.

## 4.6 Analysis, Results, Job

`AnalysisCreate` — discriminated union (`kind` required):
- `{kind:"workflow_execution", source_workflow_id(req uuid, must be proposed workflow in this project), title?(opt override)}`
- `{kind:"direct", title(req), description?(opt), workflow_steps?(server-validated structured spec — DEFERRED to Phase 4 DSL, U-09; not accepted in v1 except via assistant), dataset_ids[]}` — **v1 note:** direct structured execution is reserved; v1 clients create analyses via `workflow_execution` or `satellite_index` only. Schema includes `direct` as future extension point marked `deprecated:true` in OpenAPI? No — omit from v1 schema entirely and add in v2. (Avoids dead-endpoint rule.)
- `{kind:"satellite_index", title?(opt), scene_ids(req, 1–20 provider scene ids), satellite_index:(ndvi|ndwi|ndbi|change), bbox(req), provider?(opt)}`

`Analysis`: `{id,project_id,kind(workflow_execution|satellite_index),title,description,status(queued|running|completed|failed|cancelled),progress(0–100, RO),source_workflow_id?(nullable),source_message_id?(nullable),workflow_steps:[WorkflowStep],methodology:[string],datasets_used:[{id,name,format}],error(string|null user-safe),disclaimer(string|null, null until completed in v1-real mode; sample-data disclaimer is a mock artifact and is NOT part of the real contract — real results carry `"methodology"` + provenance, disclaimer only when provider/licence requires), map_layer_id(string|null), created_at,started_at?,completed_at?,updated_at, job_id}`.
Response on create: 202 + `Location: /projects/{id}/analyses/{analysis_id}`.

`AnalysisResult` (N4, only when completed else 409): `{analysis_id,title,stats:[{key,label,value(string),delta?(string)}], chart_categories:[{name,value(number)}], chart_series:[{name,value(number)}], methodology:[string], datasets_used:[...], outputs:[{name,format,size_bytes}], workflow_steps, disclaimer(string|null), completed_at}`. No `rows` inline (use N5).
`FeatureRow{id, attributes:object}` — paginated via N5.
`OutputFile{name,format(csv|geojson|pdf|geotiff|png...),size_bytes,download_url(v1: path, not absolute signed URL unless Phase 4)}`.

`Job{id,project_id?,kind(dataset_processing|analysis|report|satellite_index|email|other),name,status(queued|running|completed|failed|cancelled),progress(0–100),detail(string user-safe),analysis_id?,report_id?,dataset_id?,error(string|null),created_at,started_at?,updated_at}`. Jobs are read-only to clients.

## 4.7 Report

`ReportCreate{ analysis_id(req), title?(default from analysis), formats?(enum pdf|csv|geojson|geotiff[], default [pdf,csv,geojson] per mock) }`
`Report{id,project_id,analysis_id,title,status(queued|generating|ready|failed),pages(number, 0 until ready),formats:[enum],created_at,updated_at,error(string|null)}`. Legacy mock status `generating` kept; `queued` added for honesty (job queue). Client maps both as in-progress.

## 4.8 Satellite

`SatelliteSearchQuery{mission(sentinal-1|sentinel-2|landsat-8|landsat-9|modis|planet-scope|any), bbox(req, [lon,lat] order, validated), from_date(date, req), to_date(date, req, ≥ from_date, range ≤ 366d), max_cloud_cover(number 0–100, req)}` — mirrors mock query (bbox now actually validated+honoured, G-12).
`SatelliteScene{id(provider id), mission, title, acquired_at(timestamp), cloud_cover(0–100), coverage_label, resolution_m(number), bbox?(bbox|null), thumbnail_url?(nullable — provider URL, may be omitted)}`.
`SceneSearchResult{id,query,scenes:[SatelliteScene],pagination,created_at,expires_at}`.

## 4.9 Map configuration & layers

`MapConfiguration{id(=project_id in v1), project_id, center:[lon,lat], zoom, basemap(string enum: light|dark|satellite|streets — values from frontend basemaps; Phase 4 finalises), layers:[{id, source_type(dataset|analysis_output), source_id, visible(bool), opacity(0–1)}], updated_at}`.
`Layer{id, project_id, source_type, source_id, name, kind, visible (from config, default true), opacity, bbox?(nullable)}` — derived; PATCH via MapConfiguration only.

## 4.10 Notifications & operational

`Notification{id,title,detail,created_at,read(bool),tone(info|success|warning|danger), link?(string path|null e.g. /analysis/{id}), }`.
`Health{status:"ok", time}`. `Ready{status:"ready"|"not_ready", checks:object}` (503 when not ready).

## 4.11 Example payloads

**Create project:**
```json
POST /api/v1/projects
{"name":"Chennai Flood Study","description":"NDWI flood extent, Oct 2026","center":[80.27,13.08],"zoom":10}
→ 201 {"id":"…","name":"Chennai Flood Study","description":"NDWI flood extent, Oct 2026","status":"active","center":[80.27,13.08],"zoom":10,"dataset_count":0,"analysis_count":0,"report_count":0,"owner_id":"…","my_role":"owner","created_at":"2026-12-11T10:24:00Z","updated_at":"2026-12-11T10:24:00Z"}
```

**Assistant turn → workflow:**
```json
POST /api/v1/projects/{pid}/conversations/{cid}/messages
{"content":"Which hospitals are within 5 km of rivers?","dataset_ids":["<uuid>"]}
→ 201 {"user_message":{…role:"user"…},"assistant_message":{"role":"assistant","content":"I identified a proximity analysis…","workflow":{"id":"…","title":"Proximity analysis","intent":"Proximity analysis (buffer + intersection)","status":"proposed","required_dataset_ids":["…"],"warnings":[],"estimated_seconds":225,"steps":[…]}}}
```

**Execute workflow:**
```json
POST /api/v1/projects/{pid}/analyses  (Idempotency-Key: 7d3…)
{"kind":"workflow_execution","source_workflow_id":"<uuid>"}
→ 202 {"id":"…","kind":"workflow_execution","status":"queued","progress":0,"job_id":"…",…}  Location: /api/v1/projects/{pid}/analyses/{aid}
```

**Error:**
```json
422 {"success":false,"error":{"code":"VALIDATION_FAILED","message":"Request validation failed","details":[{"field":"bbox","message":"bbox must be [minLon,minLat,maxLon,maxLat] with minLon<maxLon"}],"request_id":"…"}}
```

## 4.12 Sensitivity / field-exposure rules

Never returned: password/hash/salt, tokens (except access_token on auth responses + refresh cookie), provider credentials, storage bucket/key paths, internal error text, other users' emails to non-privileged requesters, suspended projects' contents to non-members. List views use summary shapes (no `fields` bulk, no rows, no workflow steps) — detail endpoints add them; use `?include=` allow-list only (see `07-…md` §5).
