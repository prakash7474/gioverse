# Phase 2 — Entity Relationships (Reconstructed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

## 1. Relationship list (reconstructed)
- User 1..* Project (owner_id).
- User *..* Project via ProjectMember (role).
- Project 1..* Dataset.
- Project 1..* Analysis.
- Project 1..* Report.
- Project 1..* Conversation.
- Project 1..* Notification (nullable project).
- Project 1..1 MapConfiguration.
- Project 1..* Layer.
- Dataset 1..* DatasetField.
- Dataset 1..* Layer (nullable).
- Conversation 1..* ChatMessage.
- ChatMessage 0..1 Workflow (proposed).
- Workflow 1..* WorkflowStep.
- Analysis 1..* Job (owning job).
- Analysis 1..* FeatureRow.
- Analysis 1..* OutputFile.
- Analysis 0..1 Report.
- Analysis 0..* Job (progress reads).
- Report 0..1 Analysis.
- User 1..* Notification.
- User 1..* Session/RefreshToken family.
- User 1..* AuditEvent.

## 2. Cardinality and cascade rules (reconstructed from Phase 3 OPs)
- Delete project: cascade rules defined per resource (G-11). Proposed: soft-delete project; child resources retained until hard-delete confirmed empty or explicit cascade.
- Delete dataset: analyses referencing it? Phase 3 does not define; flagged open (U-05).
- Cross-context references by id only; no embedded aggregates.

## 3. Assumptions
- [ASSUMPTION] Cascade rules are proposed; original Phase 2 cascade policy is missing.