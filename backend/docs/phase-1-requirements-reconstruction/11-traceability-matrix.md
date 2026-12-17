# Phase 1 — Traceability Matrix (Reconstructed Requirements → Phase 3 API)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

Chain: reconstructed FR → Phase 3 API → Phase 4 module (as recorded in Phase 4 `09-adrs-and-traceability.md` §9.2).

| FR | Reconstructed requirement | Phase 3 API (endpoint groups) | Phase 4 module · service |
|---|---|---|---|
| FR-01 | Register/verify | A1, A8, A9 | Identity · IdentityService |
| FR-02 | Login/session/logout | A2–A5 | Identity · IdentityService |
| FR-03 | Password reset | A6, A7, A12 | Identity · IdentityService |
| FR-04 | Projects CRUD | P1–P4 | Project Workspace · ProjectService |
| FR-05 | Archive/delete lifecycle | P5–P7 (OP-03) | Project Workspace · ProjectService |
| FR-06 | Membership & roles | P8–P11, A13–A15 (OP-08) | Identity + Project · member ops in tx |
| FR-07 | Dataset upload+processing | D3–D6 (OP-01) | Dataset Catalogue · DatasetService + workers |
| FR-08 | Datasets list/meta/delete | D1, D2, D8–D11 (OP-02) | Dataset Catalogue · DatasetService |
| FR-09 | Assistant chat/history | C1–C4, C6 | AI Orchestration · AssistantService |
| FR-10 | NL→proposed workflow | C5, C7 (OP-04) | AI Orchestration · planner+validator |
| FR-11 | Execute workflow async | N2, N3, N8, N9 (OP-05/07) | Analysis & Jobs · AnalysisService + workers |
| FR-12 | Results/rows/outputs | N4–N7 | Analysis & Jobs · result read paths |
| FR-13 | Job progress | N11–N13 | Analysis & Jobs · JobService (read) |
| FR-14 | Reports | R1–R5 (OP-10) | Reporting · ReportService + workers |
| FR-15 | Map config/layers | M1–M3 | Project Workspace · MapConfigService |
| FR-16 | Satellite search | S1–S3 (OP-09) | Geospatial · SatelliteService + adapter |
| FR-17 | Satellite index | N2 (OP-06) | Analysis & Jobs + adapter |
| FR-18 | Notifications | T1–T5 (OP-12) | Notifications · NotificationService |
| FR-19 | Dashboard counts | P2/P3 include/counts | Project Workspace (computed) |
| FR-20 | Settings profile/prefs | A10, A11 | Identity · IdentityService |

### Unmapped brief items (not forced)
| Brief item | Why unmappable | Where handled |
|---|---|---|
| Organization management / multi-tenancy | No org entity/endpoint in Phase 3 | Phase 4 §02.3, ADR-B-10 |
| Requirement engineering & domain modeling as product features | ReqForge product only | Phase 4 §02.3, ADR-B-02/B-10 |
| Weather/rainfall/flood/environmental/historical providers | No Phase 3 endpoints/DTOs | Phase 4 §06.5 adapter template |
| Real Phase 1 FR/NFR baseline | Document missing | P-01 |
| Real Phase 2 relational schema | Document missing | P-01 |