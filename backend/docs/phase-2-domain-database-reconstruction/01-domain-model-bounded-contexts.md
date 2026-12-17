# Phase 2 — Domain Model and Bounded Contexts (Reconstructed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

## 1. Domain model (reconstructed)
The domain model is reconstructed from Phase 3 §1.3 bounded contexts and the resource inventory. Aggregates and internal entities are listed per bounded context.

## 2. Bounded contexts (Phase 3 §1.3, carried)
| # | Bounded context | Aggregate root(s) | Owns | Internal entities / value objects |
|---|---|---|---|---|
| BC-A | Identity & Access | User | accounts, credentials, tokens, sessions, roles | Role, RefreshToken/Session, PasswordResetToken, EmailVerificationToken |
| BC-B | Project Workspace | Project | project lifecycle, membership | ProjectMember, ProjectStatus, bounding box/centre+zoom, MapConfig |
| BC-C | Dataset Catalogue | Dataset | file ingestion, format/format-errors, CRS, fields, coverage | DatasetField, Bbox, upload session, processing state |
| BC-D | Assistant & Workflows | Conversation (chat thread per project) | natural-language turns, proposed workflows | ChatMessage, Workflow, WorkflowStep |
| BC-E | Analysis & Jobs | Analysis | async execution, results, outputs | WorkflowStep execution state, AnalysisStat/Category/Series, FeatureRow, OutputFile, ProcessingJob |
| BC-F | Reporting | Report | generated report artefacts | ReportFormat |
| BC-G | Satellite Imagery | — (read model over external catalogue) | scene search, index computation requests | SatelliteScene (external), SatelliteIndex |
| BC-H | Notifications | Notification | per-user notifications | — |

## 3. Cross-context rules (reconstructed)
- Cross-context references are by id only (e.g. `Analysis.project_id`, `Report.analysis_id`).
- No context embeds another context's aggregate.
- Cascades/retention rules are specified per endpoint in Phase 3 `03`/`05`.
- Job and Audit are shared infrastructure used by contexts, owning no domain rules (Phase 4 §01.5).

## 4. Aggregates and invariants (reconstructed)
- Project is the root of project-scoped data (datasets, analyses, reports, conversations, map config).
- Analysis is the root for results/rows/outputs.
- User is the root for sessions/tokens.
- Dataset upload session transitions to Dataset after processing.

## 5. Assumptions
- [ASSUMPTION] The bounded context list is reconstructed; original Phase 2 may define different contexts.
- [ASSUMPTION] Multi-tenancy/organisation model not decided (see `11-multi-tenancy.md`).