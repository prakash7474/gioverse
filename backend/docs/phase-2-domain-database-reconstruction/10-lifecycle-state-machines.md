# Phase 2 — Entity Lifecycle and State Machines (Reconstructed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

All state machines below are **[PROPOSED — NOT APPROVED]**. Original Phase 2 state machines are missing.

## 1. Project lifecycle (reconstructed from Phase 3/4)
States: `draft` → `active` → `in_review` → `approved` → `archived`.
Transitions:
- Create → draft.
- Owner promotes draft → active.
- Owner/admin marks archived → archived.
- Soft-delete leaves project in archived; hard-delete requires confirmed-empty cascade.

## 2. Dataset lifecycle
States: `uploading` → `processing` → `ready` | `failed`.
Transitions:
- Upload session initiated (declared size/ext/checksum) → upload bytes → complete → async processing → ready/failed.
- Failed datasets may be re-uploaded or manually edited.

## 3. Analysis lifecycle
States: `queued` → `running` → `completed` | `failed` | `cancelled`.
Transitions:
- Analysis created → queued.
- Worker claims → running; heartbeat.
- Completion → validate outputs → completed.
- Cancel requested → cancelled.
- Transient failure → retry with backoff.

## 4. Report lifecycle
States: `generating` → `ready` | `failed`.
Transitions:
- Report generation initiated → generating.
- Completed → ready.
- Failed → failed.

## 5. Job lifecycle (system of record)
States: `queued` → `running` → `completed` | `failed` | `cancelled`.
Transitions same as analysis; job is the source of truth for analysis status.

## 6. Conversation / ChatMessage lifecycle
States open/closed; messages appended.

## 7. Notification lifecycle
- Unread → read (PATCH /notifications bulk-read).

## 8. Multi-tenancy decision (reconstructed)
- [ASSUMPTION] No organisation / tenant entity in Phase 3 or 4. Phase 4 ADR-B-10 explicitly states no organisation modules in v1. Multi-tenancy/organisation model decision requires explicit human ruling (`P-01`). If required, added in v2.

## 9. Retention and audit (reconstructed)
- Retention periods TBD.
- Audit events recorded for sensitive actions; audit API in v1 internal only (U-07/P-10).
- Graceful degradation when provider/LLM/cache fails.

## 10. Migration strategy notes (reconstructed)
- P-01: Supply or ratify Phase 1/2 before any migration.
- Migrations reviewed like code; destructive changes flagged.
- Seed data only demo data clearly labelled simulated.
- Environments never share databases.

## 11. Assumptions
- [ASSUMPTION] State machine transitions are proposed; original Phase 2 transitions are missing.
- [ASSUMPTION] Cascade rules and retention periods are proposed.