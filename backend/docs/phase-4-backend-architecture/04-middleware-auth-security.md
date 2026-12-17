# 04 — Middleware, Authentication/Authorization & Security (Deliverables 7, 8, 18)

## 4.1 Middleware chain (order is normative)

```text
1 requestId            X-Request-Id echo/create; attaches logger child      → all routes
2 securityHeaders      helmet: nosniff, frame-ancestors 'none', HSTS (prod), CSP minimal
3 cors                 exact-origin allow-list; credentials only for /auth/* (Phase 3 §8.2)
4 jsonBodyLimit        1 MiB JSON (uploads exempt, own streaming limit)     → 413
5 rateLimit (profiles) per-route: auth strict · assistant/satellite strict · default generous
6 authenticate         Bearer JWT verify (signature, exp, jti); loads User status DB-side
7 requireFreshCookie   cookie endpoints only: refresh present + custom-header CSRF discipline
8 requireProjectRole   membership load; attaches {projectId, myRole}; 404 existence-hiding
9 permission(permAtom) role→atom check (Phase 3 §6.3 atoms)                 → 403
10 validate            Zod schema: syntax → fields → allow-list strictness  → 422 details[]
11 idempotency         (mutating POSTs) replay/conflict handling            → 409 on mismatch
12 auditContext        actor/project/request_id captured for AuditService
13 handler             controller → service
14 errorHandler         ApiError → envelope; unknown → 500 generic (never stack/SQL/provider text)
± responseCompression / etag on GET 200s (Phase 3 §7.5: servers MUST send ETag)
```

**Error precedence** (Phase 3 §7.1): `401 → 403/404 → 409 → 422 → 429 → 5xx` (rate limiting may pre-empt on public endpoints). Each middleware is independently unit-testable; none contains business rules beyond its gate.

## 4.2 Auth & authorization flow (Deliverable 8) + Diagram 7

```mermaid
sequenceDiagram
    participant C as Client
    participant API as API (middleware §4.1)
    participant DB as PostgreSQL (sessions/members)
    participant M as Mail job
    C->>API: POST /auth/register {email,password,name}
    API->>DB: create User(pending_verification) + hashed token
    API->>M: enqueue verification email (24h single-use token)
    API-->>C: 201 UserLimited
    C->>API: POST /auth/email-verification/confirm {token}
    API->>DB: mark verified (token consumed)
    C->>API: POST /auth/login
    API->>DB: verify password (Argon2id), generic 401 on failure, lockout counter++
    API-->>C: 200 {access_token(15m), user} + Set-Cookie refresh (HttpOnly, Path=/api/v1/auth)
    Note over C,API: access token held in memory only (never localStorage)
    C->>API: GET /projects/{id}/... Authorization: Bearer …
    API->>API: verify JWT sig/exp/jti
    API->>DB: load user status + membership role (DB-side, immediate revocation)
    alt not a member
        API-->>C: 404 (existence hiding)
    else member
        API-->>C: 200 resource
    end
    C->>API: POST /auth/refresh (cookie only)
    API->>DB: compare hash, rotate token, revoke presented
    alt presented token already rotated (reuse)
        API->>DB: revoke entire session family + security notification
        API-->>C: 401 REFRESH_TOKEN_REUSED
    else valid
        API-->>C: 200 new access token + rotated cookie (10s grace for tab race — Phase 3 §6.2 recommendation)
    end
```

**Explanation.** Login is the only password check; everything after is (a) stateless JWT verification for *identity*, plus (b) a DB lookup for *status and project role* on every project-scoped request — this is what makes suspension, role change and removal effective immediately, at the cost of one indexed membership query per request (cached briefly per §07.3, invalidated on membership change). Refresh rotation with reuse detection is the theft signal; password change/reset revokes other/all sessions. Logout revokes the refresh family; the access token expires naturally within 15 min (contract makes no instant-kill promise; an optional `jti` denylist is a Phase 6 decision, `P-06`).

## 4.3 Authorization model (enforced server-side, Phase 3 `06` normative)

- **Platform roles:** `user`, `admin` (JWT claim `platform_role` advisory; DB status/role authoritative).
- **Project roles:** `owner > admin > member > viewer`; permission atoms `project.*`, `dataset.*`, `chat.*`, `analysis.*`, `report.*`, `map.*`, `job.read`, `member.manage`, `notification.self`, `user.admin` — mapped per-endpoint in `08-api-mapping-errors-logging-scalability.md` §8.1 from Phase 3 `06` §6.4 matrix verbatim.
- **Checks per request (Phase 3 §6.5):** resolve project → load membership → deny before touching children → child must belong to that project (cross-project id → 404) → global aliases (`/datasets/{id}`, `/jobs/{id}`) resolve owning project first → notifications/jobs always scoped to caller.
- **401 vs 403 vs 404:** 401 no/invalid credentials · 403 valid identity, insufficient permission · 404 existence-hiding for non-members on project scope (the only sanctioned substitution). Last-owner violations are 409 (state conflict).

## 4.4 Security architecture (Deliverable 18; OWASP API Top 10 per Phase 3 `08` §8.2 — implementation mechanisms)

| Control area (brief §12) | Mechanism in this design |
|---|---|
| Authentication | Argon2id hashing (≥64-bit salt, tuned params `P-06`); generic login errors; per-account+IP lockout/backoff → 429; short access TTL; rotating refresh + reuse revocation; tokens never in URLs/logs |
| Authorization / RBAC / org isolation | §4.3; repository-level `projectId` scoping (`03` §3.4); actors = project membership in v1 (organisation layer reserved, §02.3 — not invented) |
| Password security | Phase 3 strength defaults (8–128, mixed classes; `U-02` may tighten); reset tokens hashed, single-use, 1 h; verification 24 h |
| Token management | JWT `kid` + key rotation path; refresh tokens stored **hashed** server-side in session families; cookie `HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth` |
| Input validation | Zod `.strict()` allow-lists (unknown field → 422 `FIELD_NOT_ALLOWED`); UUID/format/range checks; enum allow-lists for sort/filter (never client SQL) |
| SQL injection | Prisma parameterised queries only; raw SQL confined to PostGIS repository methods with bound parameters; no string-built SQL anywhere |
| Rate limiting | Redis token-bucket/sliding-window per profile (§4.1 step 5); `Retry-After` mandatory on 429 |
| CORS | Exact origins from config; `Access-Control-Allow-Credentials` only with explicit origins, never `*`; credentials only needed by `/auth/*` cookie paths |
| Secrets management | Env/KMS only (dev: `.env` git-ignored); config module fails fast; secrets redacted from logs (key-name based) |
| Sensitive data | Field-level response shaping (`User` vs `UserPublic` vs `UserLimited`); emails hidden from non-privileged requesters; provider keys/storage paths never serialised (Phase 3 §4.12) |
| Audit logging | Same-transaction `AuditEvent` for auth/admin/member/mutation events; `request_id` correlation; append-only (no update/delete path in code) |
| External provider credentials | Adapters read keys from config only; keys never in DB rows returned by API, logs, or job payloads; provider base URLs allow-listed from config (SSRF guard, Phase 3 API7) |
| Secure AI tool execution | §05.5: allow-listed tool registry, server-persisted workflow only, dataset-id validation, row/time/size caps, no arbitrary code/SQL from model output |
| Uploads/downloads | Sniffed (not trusted extension-only beyond init pre-check), size caps, checksum verify, stored outside web root, authorised streaming/signed-URL download (Phase 3 `08` §8.4) |

**Principle of least privilege** applies to workers and DB too: the API DB role has no DDL rights at runtime; provider adapters receive only the credentials they need; job payloads carry ids, not secrets or file contents.
