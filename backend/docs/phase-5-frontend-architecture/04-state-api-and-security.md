# 04 — State, API Integration, Auth Flow & Frontend Security (Deliverables 9,10,15,19)

## 4.1 State management (Deliverable 9)

### State classification

| State | Kind | Owner | Persistence | Notes |
|---|---|---|---|---|
| Access token | sensitive session | in-memory auth store | none (memory only) | Never localStorage/sessionStorage; lost on refresh → silent refresh flow |
| Current user (`/users/me`) | server state | TanStack Query | refetch/invalidate | source of role/profile |
| Project list/detail/members | server state | TanStack Query | cache + invalidate | keyed by project id / filters |
| Datasets, preview, upload result | server state | TanStack Query | cache | upload is mutation + invalidate list |
| Map config / layers | server state | TanStack Query | cache | server is source of truth (shared per P-03 default) |
| Map viewport/selection/draw mode | local UI state | Zustand `map.store` | optional local preference (non-sensitive) | not server truth |
| Conversation list/messages | server state | TanStack Query | cache | append optimistic message only as UI pending marker |
| Chat composer draft | local UI state | component/Zustand | optional sessionStorage draft | no secrets |
| Job status | server state (polled) | TanStack Query | cache with polling interval | stops on terminal state |
| Analysis/report resources | server state | TanStack Query | cache | invalidated by job completion |
| Notifications + unread count | server state | TanStack Query | polled or refetch on focus | lightweight polling (e.g. 60s) or manual refresh; no SSE by default |
| Form values/errors | local form state | React Hook Form | none | per form instance |
| Toasts/modals/sidebar | local UI state | Zustand `ui.store` / local | none | ephemeral |
| Theme | UI preference | local store | localStorage (non-sensitive only) | existing pattern acceptable |

### Rules

- No duplicated server resource in Zustand.
- Query keys are centralised (`queryKeys.projects.detail(id)` etc.).
- Mutations invalidate the smallest affected queries.
- Job polling uses `refetchInterval` that returns `false` for terminal states (`succeeded|failed|cancelled`).
- Optimistic updates only for low-risk toggles (e.g. notification read) with rollback on error.

## 4.2 State management architecture (required diagram)

```mermaid
flowchart LR
    subgraph UI[React UI]
        C[Components/Pages]
        F[Forms\nReact Hook Form + Zod]
    end
    subgraph ClientState[Client State]
        RQ[TanStack Query\nserver state cache]
        ZS[Zustand stores\nui/map/chat/auth-memory]
        LS[localStorage\nnon-sensitive prefs only]
    end
    subgraph Net[API layer]
        AC[API client]
    end
    subgraph BE[Backend /api/v1]
        API[REST resources]
    end

    C -->|read server data| RQ
    C -->|read/write UI state| ZS
    C --> F
    F -->|submit validated input| RQ
    RQ -->|query/mutation| AC
    AC --> API
    API --> AC
    AC -->|normalised data/error| RQ
    ZS -->|theme pref| LS
    RQ -->|cache invalidation on mutation/job terminal| RQ
```

**Explanation.** Components read server data from TanStack Query and UI state from Zustand. Forms validate locally then invoke mutations. The API client is the only network boundary. Only non-sensitive preferences may persist in localStorage; auth tokens do not.

## 4.3 API integration architecture (Deliverable 10)

### Client design

```text
UI -> feature hook -> TanStack Query (queryFn/mutationFn) -> endpoint function -> apiClient.request()
apiClient.request(): build URL (/api/v1) + headers + JSON body + credentials
  -> fetch
  -> if 401 and not auth endpoint: refresh once (single-flight) -> retry original once
  -> parse JSON envelope
  -> ok: return typed data
  -> error: throw ApiError {status, code, message, details, requestId}
```

### Concerns

| Concern | Design |
|---|---|
| Base URL | `VITE_API_BASE_URL` (default `/api/v1` in dev proxy); no hardcoded host |
| Auth token | `Authorization: Bearer <accessToken>` from memory store; missing for public auth endpoints |
| Refresh | on 401, call `POST /auth/refresh` with `credentials:'include'`; single-flight mutex prevents stampede; on refresh failure clear session and redirect login |
| Request/response types | DTO interfaces in `types/` aligned to Phase 3 `04-contracts.md`; no `any` for contract payloads |
| Error handling | map Phase 3 error envelope to `ApiError`; UI renders friendly message + optional request id; field `details[]` mapped to form errors |
| Loading states | Query `isLoading/isFetching/isPending`; mutation `isPending` |
| Retry | Queries: limited retry for idempotent GETs (not 4xx except maybe 408/429 with backoff). Mutations: no automatic retry except safe idempotent cases; job/report creation uses explicit user action |
| Pagination | support offset (`page,page_size`) and cursor (`cursor,limit`) per Phase 3 §07; hook returns `nextPage`/`nextCursor` |
| Caching | staleTime by resource volatility (user/project 60s, notifications 30s, jobs polling, static catalog longer); invalidate on mutations |
| Cancellation | pass `AbortSignal` from TanStack Query to `fetch` |
| Uploads | `multipart/form-data` for datasets; progress via XHR/fetch upload observer wrapper (implementation choice in Phase 6) |
| Downloads | authenticated fetch -> blob -> object URL download; revoke URL after use |
| Version compatibility | client targets `/v1`; breaking backend changes require `/v2` (Phase 3 ADR-001) |

### Endpoint mapping (summary)

| Frontend module | Phase 3 endpoints |
|---|---|
| Auth | `/auth/register,/auth/login,/auth/refresh,/auth/logout` |
| Profile/Sessions | `/users/me`, `/users/me/sessions`, `/users/me/sessions/{id}` |
| Projects/Members | `/projects`, `/projects/{project_id}`, `/projects/{project_id}/members*` |
| Datasets | `/projects/{project_id}/datasets`, `/datasets/{dataset_id}*`, preview/download |
| Map | `/projects/{project_id}/map-config`, `/map/layers*` |
| Assistant | `/projects/{project_id}/assistant/conversations*`, messages |
| Analyses | `/projects/{project_id}/analyses`, `/analyses/{analysis_id}*` |
| Reports | `/projects/{project_id}/reports`, `/reports/{report_id}*` |
| Jobs | `/projects/{project_id}/jobs`, `/jobs/{job_id}` |
| Satellite | `/projects/{project_id}/satellite/search` |
| Notifications | `/notifications*` |
| Admin | `/admin/users,/admin/jobs,/admin/settings,/admin/audit-events` |

No endpoints invented. Missing UI actions (password reset, orgs, weather panels) are hidden/disabled until contract exists.

## 4.4 Frontend-to-backend API communication (required diagram)

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant V as View/Feature Hook
    participant Q as TanStack Query
    participant A as API Client
    participant B as GeoVerse API /api/v1

    U->>V: Open page / click action
    V->>Q: useQuery/useMutation
    Q->>A: request(endpoint, dto)
    A->>A: attach Bearer access token + request id/correlation headers as configured
    A->>B: HTTPS JSON (credentials: include for refresh-cookie flows)
    alt 2xx
        B-->>A: JSON envelope / resource
        A-->>Q: typed data
        Q-->>V: render success
    else 401 access expired
        B-->>A: 401 ApiError
        A->>B: POST /auth/refresh (cookie)
        alt refresh ok
            B-->>A: new access token
            A->>B: retry original request once
            B-->>A: 2xx
            A-->>Q: typed data
        else refresh failed
            B-->>A: 401
            A-->>Q: session expired error
            Q-->>V: redirect to /login
        end
    else 4xx/5xx
        B-->>A: error envelope
        A-->>Q: ApiError
        Q-->>V: error state / toast / field errors
    end
```

**Explanation.** All calls pass through one client. The client normalises envelopes and errors. A 401 triggers one single-flight refresh and one retry. Domain/validation/permission errors are surfaced to the correct UI state; the frontend does not guess hidden-resource existence on 404.

## 4.5 Authentication and authorization UI flow (Deliverable 15)

### Auth states

`anonymous` → `authenticating` → `authenticated` → (`refreshing`) → `session_expired` → `anonymous`.

### Route protection

| Guard | Behaviour |
|---|---|
| `GuestGuard` | blocks `/login`,`/register` when authenticated → redirect `/` |
| `AuthGuard` | requires authenticated session; otherwise redirect `/login?next=...` |
| `RoleGuard` | requires role (e.g. `system_admin`) for admin routes; unauthorised → 403 page |
| `ProjectGuard` | loads project; on 404 shows not-found/no-access; on 403 (rare) shows forbidden |

### Authorization-based rendering

- Use permission helpers from project role/membership (`owner/admin/member/viewer`) mapped to Phase 3 matrix.
- Hide destructive actions for viewer; disable with explanation when user can see but not act.
- Never rely on hidden buttons for security; server enforces.

## 4.6 Authentication flow (required diagram)

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant FE as Frontend SPA
    participant AS as Auth Store (memory)
    participant API as /api/v1 Auth

    U->>FE: Submit login
    FE->>API: POST /auth/login {email,password}
    API-->>FE: 200 {access_token,...} + Set-Cookie refresh_token
    FE->>AS: store access token in memory
    FE->>API: GET /users/me (Bearer)
    API-->>FE: 200 user
    FE-->>U: redirect to app

    Note over FE,API: Later request with expired access token
    FE->>API: GET /projects (Bearer expired)
    API-->>FE: 401
    FE->>API: POST /auth/refresh (cookie, credentials include)
    API-->>FE: 200 new access token + rotated cookie
    FE->>AS: replace access token
    FE->>API: retry GET /projects
    API-->>FE: 200

    U->>FE: Logout
    FE->>API: POST /auth/logout (cookie)
    API-->>FE: 204 + clear cookie
    FE->>AS: clear memory token/user
    FE-->>U: /login
```

**Explanation.** Access token stays in memory. Refresh token is an HttpOnly cookie managed by backend. Refresh rotates token; reuse detection is handled server-side (Phase 4). Logout clears server session and local memory.

## 4.7 Frontend security considerations (Deliverable 19)

| Concern | Control |
|---|---|
| Token handling | Access token in memory only; refresh cookie HttpOnly/Secure/SameSite=Lax (backend-set). No tokens in localStorage/URL/query string. |
| Route protection | Guards for UX; backend RBAC/404 hiding is real enforcement. |
| XSS | React default escaping; no `dangerouslySetInnerHTML` for untrusted content; sanitise any rich HTML/markdown with approved sanitiser before render (Phase 6 decision). |
| CSRF | Refresh/logout use cookie + same-site; follow Phase 4 decision (custom header or CSRF token) — P-02. Client sends required CSRF header when adopted. |
| Input validation | Zod/RHF client-side for UX; server validates authoritatively. |
| File upload UI | Accept/type/size checks before upload (UX); server enforces real limits. Show filename/size; never execute uploaded content. |
| Sensitive data | No secrets in logs; redact tokens; error UI shows request id, not stack traces. |
| Dependency hygiene | Phase 6 uses audited packages; no blind installs now. |
| Clickjacking/download | Backend sets security headers; downloads use blob URLs and safe filenames. |
| Map/GeoJSON | Treat feature properties as untrusted text; do not inject into HTML. |

**Explicit rule:** frontend permissions are convenience only. Every protected action is enforced by Phase 4 backend.
