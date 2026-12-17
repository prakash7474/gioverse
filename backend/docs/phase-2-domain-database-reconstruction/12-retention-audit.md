# Phase 2 — Data Retention and Audit Design (Reconstructed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

## 1. Retention (reconstructed)
- Retention periods are not defined in any source document.
- Proposed: soft-delete for projects/datasets; hard-delete requires confirmed-empty or explicit cascade.
- Report/output file retention TBD.
- Audit event retention TBD.

## 2. Audit design (reconstructed)
- AuditEvent records sensitive actions (actor, action, entity, summary, timestamp).
- In v1 audit is internal only; no public audit endpoint (U-07/P-10).
- Audit writes occur in the same transaction as the mutating operation where feasible (Phase 4 §02/§08.4).

## 3. Data classification (reconstructed)
- Data classification levels are not defined in any source.
- Proposed: user credentials (secret), project data (confidential), satellite metadata (public-ish), audit logs (restricted).

## 4. Assumptions
- [ASSUMPTION] Retention periods, classification levels, and audit exposure are proposed and require human ruling. Original Phase 2 retention/audit policy is missing.