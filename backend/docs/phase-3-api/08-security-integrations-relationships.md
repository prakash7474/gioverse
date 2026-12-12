# 08 — Security, Relationships, Uploads & External Integrations (Deliverables 13, 14, 15, 16)

## 8.1 Versioning (Deliverable 13 — also ADR-001)

URL-versioned `/api/v1` chosen over header/query/media-type versioning: cacheable, visible in logs/proxies, trivial in OpenAPI & frontend clients, matches existing `/api` proxy (host strips/appends `/v1` — implementation note for Phase 4: mount version router under existing `/api` proxy target). Rules: v1 additive changes only (new optional fields/endpoints); breaking = new major `/v2` with ≥6-month overlap, `Deprecation` + `Sunset` headers and `Link: <…>; rel="successor-version"` on deprecated routes; `GET /meta` advertises `api_version`, `min_supported_version`, `docs_url`. No version negotiation headers in v1.

## 8.2 Security specification (Deliverable 14; OWASP API Security Top 10 mapping)

| OWASP API risk | v1 control (contract-level) |
|---|---|
| API1 Broken Object Level Authorization | Server-side membership+ownership check on *every* project-scoped route incl. global aliases (`/datasets/{id}`, `/jobs/{id}`); 404-hiding for non-members; tests mandatory Phase 4 |
| API2 Broken Authentication | Hashed passwords (Argon2id/bcrypt — Phase 4), generic login errors, lockout+429, rotating refresh + reuse detection, short access TTL, no tokens in URLs/logs |
| API3 Broken Object Property Level Authorization / mass assignment | Strict allow-list deserialization per endpoint; RO fields rejected (422 FIELD_NOT_ALLOWED); field-level response shaping (summary vs detail) |
| API4 Unrestricted Resource Consumption | Body limits (JSON 1MiB; dataset 512MiB default), pagination caps, per-endpoint rate limits (login/register/reset strict; assistant & satellite strictest; reads generous), `Retry-After` |
| API5 Broken Function Level Authorization | RBAC matrix (`06`) enforced server-side per route; admin routes platform_admin only |
| API6 Unrestricted Access to Sensitive Business Flows | Login/reset/search/export rate limits + upload quota per project (Phase 4 numbers) |
| API7 SSRF | No client-supplied URLs fetched server-side in v1 (no "import from URL" endpoint — deliberately omitted); provider calls use allow-listed base URLs from config |
| API8 Security Misconfiguration | HTTPS+HSTS in prod (cookies `Secure`), CORS allow-list (exact origins, credentials allowed only for `/auth/*` refresh path; `Access-Control-Allow-Credentials` never with `*`), security headers (`nosniff`, `frame-ancestors none`/`DENY`, CSP on docs), verbose errors off, OpenAPI exposure decision U-10 |
| API9 Improper Inventory Management | Versioned routes only; deprecated routes inventoried with Sunset; staging ≠ prod data; `/meta` documents versions |
| API10 Unsafe Consumption of APIs | Provider responses schema-validated+normalised before exposure; timeouts; scenes treated as untrusted data (no html/script passthrough — `title`/`coverage_label` length-capped, output-encoded by clients) |

Plus: TLS 1.2+ everywhere; secrets via env/KMS never in repo; audit logging of auth/admin/membership events (internal, request_id-keyed); **SQLi/XSS**: parameterised queries mandated Phase 4 (contract consequence: no client SQL fragments in sort/filter — allow-lists only); **CSRF**: Bearer on data endpoints (not ambient) + SameSite=Lax cookie + custom-header requirement on cookie-auth POSTs (see `06` §6.1); **Idempotency**: `Idempotency-Key` (UUID) accepted on POST /projects, /analyses, /reports, upload complete, invites — stored 24h scoped to (user, method, path); same key+different body → 409 `IDEMPOTENCY_CONFLICT`; replay returns original status/body + `Idempotent-Replay: true`.

Rate-limit defaults (Phase 4 tunes; contract guarantees envelope + headers): auth endpoints 5/min/IP (login 5/15min/account → 429), register/reset/resend 3/hour/email, assistant 20/min/user, satellite search 10/min/user, others 300/min/user, uploads concurrent ≤3/user. Headers: `Retry-After` (seconds) mandatory on 429/503-with-estimate.

## 8.3 Relationships & data loading (Deliverable 15)

- Nested paths encode ownership (`/projects/{pid}/datasets/{did}`); global shortcut GETs exist only for datasets/jobs (+ notifications are user-scoped top-level). Cross-project references in bodies forbidden (422) — resources are only referenced within their project except satellite scene ids (external) and user ids in invites.
- References by id only; embeddings limited to: `user` summary inside member, `workflow` inside assistant message (its raison d'être), `datasets_used` snapshots inside analysis/results. Everything else: separate GET. `?include=` allow-list, depth 1, defaults documented per endpoint (§7.5). No HAL/`_links` in v1 (OpenAPI links object reserved).
- List endpoints return summary shapes (no rows/fields/workflow steps); detail endpoints add them + `include`. This prevents N+1-by-payload (client-driven over-fetch) and keeps list responses bounded; server-side N+1 is a Phase 4 implementation duty (eager-load/batch) made *possible* by this shape split.
- Map layers: MapConfiguration references sources by `{source_type, source_id}`; layers list is derived — never store geometry in config responses.

## 8.4 File uploads & downloads (Deliverable 16a)

Upload: D3→D4→D5 flow (OP-01). Content negotiation: `PUT content` accepts `application/octet-stream` (preferred) or `multipart/form-data` (`file` part). Server MUST sniff format, verify size/checksum, store outside web root, serve only via authorised download endpoints (N7/R4) with `Content-Disposition`, virus-scan hook reserved (Phase 4). Downloads: inline stream or 302 to short-lived signed URL (Phase 4 chooses; **both** are mapped in OpenAPI) — clients must handle redirect + final content-type. Range requests: not in v1 contract (Phase 4 may add for large rasters).

## 8.5 External integrations & webhooks (Deliverable 16b)

Integrations in v1 scope: **(a)** satellite catalogue provider (search + scene metadata; provider TBD U-06 — STAC/Element84-style assumed), **(b)** email/SMTP or transactional provider for verification/reset/invite/completion notifications (provider TBD Phase 4; contract: sends are async jobs, emails contain single-use token links with TTL, never tokens in API responses). **No payment/webhook endpoints in v1** (mock has none; adding them without requirements violates "no unnecessary endpoints/creation without FR").

Reserved-for-future webhook surface (NOT in v1 catalogue, recorded to avoid redesign): `POST /webhooks/satellite` and `POST /webhooks/email` would require: provider signature verification (HMAC over raw body, constant-time compare, replay window), 200-ack within 2s + async processing, idempotent event ids, no auth-token bypass. Phase 4 owns decision (U-06).

Notification triggers (server-internal → Notification resources): job/analysis/report/dataset terminal states (to triggerer + project admins on failure), membership invite/role-change, security events (new login? deferred U-07, refresh-reuse revocation always).
