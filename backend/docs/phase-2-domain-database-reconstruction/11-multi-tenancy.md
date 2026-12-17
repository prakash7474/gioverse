# Phase 2 — Multi-tenancy Decisions (Reconstructed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

## 1. Current evidence
- No organisation entity or endpoint in Phase 3 (`U-01`/`P-01` contingent).
- Phase 4 ADR-B-10: no organisation/multi-tenancy modules in v1.
- Phase 5: no organisation switcher UI in v1 contract.

## 2. Proposed decision (unapproved)
- v1 is single-tenant per user/project workspace: a user owns projects; membership is project-scoped.
- Organisation/multi-tenancy is out of scope for v1 unless `P-01` ratifies it.

## 3. If organisation is later required
- Add organisation entity, org membership, org-scoped projects, org admin role.
- Requires contract amendment (v2) and additive schema changes.

## 4. Assumptions
- [ASSUMPTION] The single-tenant-per-user model is proposed from Phase 3 evidence, not ratified. Original Phase 2 multi-tenancy decision is missing.