# Phase 2 — Domain Glossary (Reconstructed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

| Term | Definition (reconstructed) |
|---|---|
| Project | A GIS workspace containing datasets, analyses, reports, conversations, map config. Aggregate root of BC-B. |
| Analysis | An asynchronous execution of a (persisted) workflow producing results, rows, outputs. Aggregate root of BC-E. |
| Job | A tracked unit of asynchronous work; system of record for progress/status (Phase 3 ADR-006). |
| Dataset | An uploaded geospatial file plus metadata, CRS, fields, processing state. Aggregate root of BC-C. |
| DatasetUpload | An upload session preceding a Dataset (transfer + processing split, OP-01). |
| Layer | A visual layer on the project map, referencing a dataset. |
| MapConfiguration | Per-project map view settings (centre, zoom, layers). |
| Conversation | A chat thread scoped to a project. Aggregate root of BC-D. |
| ChatMessage | A single user or assistant turn in a conversation. |
| Workflow | A server-persisted proposed execution plan generated from a chat message. |
| WorkflowStep | A step in a workflow. |
| Report | A generated artefact from an analysis. Aggregate root of BC-F. |
| SatelliteScene | An external catalogue scene (read model). |
| SatelliteIndex | A spectral-index computation request/result. |
| Notification | A per-user notification. Aggregate root of BC-H. |
| User | An account with credentials, roles, sessions. Aggregate root of BC-A. |
| ProjectMember | Membership linking a User to a Project with a role. |
| Role | A named permission set (owner/admin/member/viewer; system_admin). |
| FeatureRow | A row in analysis results. |
| OutputFile | A downloadable output produced by an analysis. |
| AuditEvent | A recorded sensitive action (internal in v1, U-07). |

[ASSUMPTION] Definitions are reconstructed; original glossary is missing. Terms requiring ratification: Project, Analysis, Job, Dataset, Layer, Workflow, Organization (if in scope).