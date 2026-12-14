# 06 — Authentication API Design & Authorization Matrix (Deliverables 8, 9)

## 6.1 Mechanism (ADR-003)

- **Access token:** JWT, `Authorization: Bearer …`, 15 min expiry (`exp`), signed RS256/ES256 (Phase 4 picks keys/KMS). Claims: `sub`(user id), `email`, `platform_role`, `jti`, `iat/exp`. Never carries project roles (evaluated DB-side per request so revocation/role changes are immediate).
- **Refresh token:** opaque 256-bit random, stored hashed server-side in a session family; delivered only as `HttpOnly; Secure; SameSite=Lax` cookie scoped to `/api/v1/auth`, 30-day sliding expiry. **Rotation on every use; reuse of a rotated token revokes the entire family** (theft detection). `POST /auth/logout` revokes current family; `logout-all` revokes all; password reset/change revokes all.
- **Rejected:** access/refresh tokens in `localStorage` (current frontend `gioverse.token` practice — XSS-exfiltratable; Settings page even displays a masked token field). Frontend migration to memory-only access token + cookie refresh is a Phase 5+ task, noted here because the contract depends on it. SameSite=Lax + Bearer requirement on all non-auth endpoints gives CSRF protection for cookie paths: refresh/logout additionally require a custom header (`X-Requested-With: fetch` or `Content-Type: application/json` present on POST) — Phase 4 may add a CSRF token instead (U-02).

## 6.2 Flows

| Flow | Endpoints | Rules |
|---|---|---|
| Register → verify → login | A1 → A9 → A2 | Register creates `pending_verification` account, sends verification email (24h single-use token). Unverified login → 403 `EMAIL_NOT_VERIFIED` (with resend path A8). Auto-login after verify: **not** in v1 (explicit login) — simpler, avoids token-in-email-URL leakage. |
| Login | A2 | Rate-limited + lockout/backoff (Phase 4: e.g. 5 fails/15min → 429). Generic 401 `INVALID_CREDENTIALS` for unknown email *and* wrong password (no enumeration). Successful login also creates session family. |
| Refresh | A3 | Cookie-only. Every refresh rotates; grace for concurrent-tab race is a Phase 4 concern (recommend 10s idempotent grace). Reuse → family revocation + security notification. |
| Logout / logout-all | A4/A5 | 204. Access token remains valid until expiry (stateless) unless jti denylist — Phase 4 decision; contract does not promise instant access-token kill. |
| Password reset | A6 → A7 | A6 always 202 (no enumeration), 1h single-use token, email only. Confirming revokes all sessions. |
| Change password | A12 | Requires current password. Wrong current → **422** `INVALID_CURRENT_PASSWORD` (deliberately not 401: caller *is* authenticated; 401 is reserved for credential/token failure). Revokes *other* sessions. |
| Suspended account | A15 (admin) | Login → 403 `ACCOUNT_SUSPENDED`; existing access tokens rejected 403 on use (status checked per request — another reason platform_role/status aren't trusted from JWT alone). |

## 6.3 Roles & permissions

Platform: `user`, `admin`. Project: `owner` > `admin` > `member` > `viewer`. A user's effective project permission = platform_admin override OR their membership role; non-members get 404 on project-scoped resources (hide existence) except project list (filtered) and `/users/{id}` minimal reads per A13.

Permission atoms: `project.read`, `project.update`, `project.archive/delete`, `member.manage`, `dataset.read`, `dataset.upload`, `dataset.update/delete`, `chat.read`, `chat.send`, `analysis.read`, `analysis.create`, `analysis.cancel`, `analysis.delete`, `report.read/generate/delete`, `map.read/update`, `job.read`, `notification.self`, `user.admin`.

## 6.4 Role–Permission–Endpoint matrix (Deliverable 9)

Legend: ✓ allowed · — denied (403, or 404 where existence-hiding applies) · `own` = only own records · `*` = platform admin override (all projects).

| Endpoint(s) | Public | Authenticated non-member | viewer | member | project admin | project owner | platform admin |
|---|---|---|---|---|---|---|---|
| A1 register, A6/A7 reset, A9 verify | ✓ | — | — | — | — | — | — |
| A2 login, A3 refresh, A4/A5 logout | — (creds/cookie) | own ✓ | own ✓ | own ✓ | own ✓ | own ✓ | own ✓ |
| A10/A11/A12 `/users/me*` | — | own ✓ | own ✓ | own ✓ | own ✓ | own ✓ | own ✓ |
| A14/A15 user admin | — | — | — | — | — | — | ✓ * |
| P1 create project | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| P2 list projects | — | own-membership only ✓ | ✓ | ✓ | ✓ | ✓ | ✓ * (all) |
| P3 get project, P8 members list, D1/D2/D11 datasets read, C1/C3/C4 chat read, N1/N3–N7 analysis read/results/rows/outputs/download, N11–N13 jobs read, R1/R3 reports read, R4 download, M1/M3 map read | — | — (404) | ✓ | ✓ | ✓ | ✓ | ✓ * |
| P4 patch project, M2 patch map-config | — | — | — | ✓ (map) / — (project fields) | ✓ | ✓ | ✓ * |
| P9/P10 member manage, P11 remove others | — | — | — | — | ✓ (not owner) | ✓ | ✓ * |
| P5 archive, P6 restore, P7 delete project | — | — | — | — | — | ✓ | ✓ * |
| D3–D7 upload lifecycle, D8 dataset patch, D9 delete dataset | — | — | — | ✓ (D4/D7 own upload) | ✓ | ✓ | ✓ * |
| C2 create conversation, C5 send message, C7 dismiss workflow | — | — | — | ✓ | ✓ | ✓ | ✓ * |
| N2 create analysis, N8 cancel*, N9 retry, R2/R5 report generate/delete† | — | — | — | ✓ | ✓ | ✓ | ✓ * |
| N10 delete analysis | — | — | — | — | ✓ | ✓ | ✓ * |
| S1/S2/S3 satellite search/scene | — | ✓ (S2 own only) | ✓ | ✓ | ✓ | ✓ | ✓ |
| T1–T5 notifications | — | own ✓ | own ✓ | own ✓ | own ✓ | own ✓ | own ✓ |

\* Cancel: creator OR project admin+. † Report delete: creator or admin+ (creator tracked server-side; if absent in data, fall back to admin+ only — Phase 4).

### 401 vs 403 (normative)

- **401** = no valid credentials presented (missing/expired/malformed Bearer, invalid/expired/reused refresh cookie, revoked session on cookie endpoints). Body code e.g. `UNAUTHENTICATED`, `TOKEN_EXPIRED`.
- **403** = valid credentials, insufficient permission (wrong role, non-member *where project is known to caller*, suspended, unverified-gated actions, last-owner guard violations are 409 — state conflict, see OP-08).
- **404 instead of 403** for project-scoped resources when caller is not a member (existence hiding) — the *only* sanctioned substitution, documented per endpoint in `03-…md`.

## 6.5 Ownership checks (server-side, every request)

1. Resolve project from path; load caller's membership; deny before touching child resources.
2. Child resources (dataset/conversation/analysis/report/job) must belong to that project — cross-project ids in a nested path → 404 (not 400).
3. Global routes (`/jobs/{id}`, `/datasets/{id}`) check the owning project's membership similarly.
4. Notifications/jobs lists are always scoped to caller; ids of others → 404.
5. Role/status changes take effect immediately (no JWT staleness window for authorization).
