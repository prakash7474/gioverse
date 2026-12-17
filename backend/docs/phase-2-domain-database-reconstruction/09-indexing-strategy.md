# Phase 2 — Indexing Strategy (Reconstructed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

## 1. Guidance (Phase 4 §07.4, Phase 3)
- Index FK columns.
- Index `(project_id, created_at)` on project-scoped collections.
- Index `(status, created_at)` on jobs.
- Unique `(email)` on users.
- Unique `(project_id, user_id)` on project_members.
- Partial indexes for terminal-state sweeps (e.g. jobs where status in terminal).
- GiST spatial indexes only if geometry columns are ratified.

## 2. Proposed indexes by table (summary)
- projects: (owner_id), (status, created_at).
- project_members: unique (project_id, user_id), (user_id).
- datasets: (project_id, created_at), (project_id, status).
- analyses: (project_id, created_at), (project_id, status).
- jobs: (status, created_at), (domain_resource_type, domain_resource_id).
- chat_messages: (conversation_id, created_at).
- notifications: (user_id, read_at, created_at).
- audit_events: (entity_type, entity_id), (actor_user_id, created_at).
- feature_rows: (analysis_id, row_index).
- satellite_searches: (project_id, created_at).

## 3. Assumptions
- [ASSUMPTION] Index list is guidance; final indexes depend on ratified schema and query plans (Phase 7). No performance claims are made.