# Phase 1 — Stakeholders, User Personas, Roles and Permissions

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

## 1. Stakeholders (reconstructed)
- End users (GIS analysts, researchers, planners) who run geospatial workflows.
- Project owners who manage datasets and team access.
- Platform administrators who manage users, jobs, and settings.
- Developers/integrators who consume the API (future).
- Data providers (satellite catalogues, email services) — external.

[ASSUMPTION] Stakeholder list is reconstructed from role and module evidence. Original Phase 1 stakeholder register is missing.

## 2. User personas (reconstructed)
| Persona | Goal | Evidence |
|---|---|---|
| GIS researcher | Run analyses on uploaded datasets and satellite scenes, view results on map/charts | Phase 3 system context §1.2 |
| Project owner | Create project, upload datasets, invite members, manage lifecycle | Phase 3 roles + project endpoints |
| Team member (viewer/analyst) | View project data and results, run analyses where permitted | Phase 3 RBAC matrix |
| Platform admin | Manage users, jobs, settings, audit | Phase 3 admin endpoints, `U-05`/`P-10` |

[ASSUMPTION] Persona descriptions are reconstructed.

## 3. User roles and permissions
Roles as defined in Phase 3 `06-auth-and-rbac.md` and carried by Phase 4/5:
- Platform role: `system_admin` (platform admin).
- Project roles: `owner`, `admin`, `member`, `viewer`.

### 3.1 Permission summary (reconstructed from Phase 3 matrix)
| Role | Create/edit project | Manage members | Upload datasets | Run analyses | View results | Admin settings |
|---|---|---|---|---|---|---|
| owner | Yes | Yes | Yes | Yes | Yes | No (platform only) |
| admin | Yes (within project) | Yes | Yes | Yes | Yes | No |
| member | Limited | No | Yes | Yes | Yes | No |
| viewer | No | No | No | No | Yes | No |
| system_admin | Platform scope | Platform scope | Platform scope | Platform scope | Yes | Yes |

[ASSUMPTION] Exact permission bits per endpoint are defined in Phase 3 `06-auth-and-rbac.md` §6.4 matrix; this table is a summary. Non-members receive 404 (existence hiding) per Phase 3 §6.4.

## 4. Permission rules (reconstructed)
- Every project-scoped operation checks membership server-side.
- Non-members get 404 on project-scoped resources (existence hiding).
- 401 (unauthenticated) is distinct from 403 (authenticated but forbidden).
- Frontend route/role guards are UX only; backend is authority.

Source: Phase 3 `06-auth-and-rbac.md`; Phase 4 §4; Phase 5 §4.10.