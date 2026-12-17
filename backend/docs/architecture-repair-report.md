# GeoVerse Architecture Repair Report

**Date:** 2026-04-10  
**Status:** REPAIR COMPLETED – PENDING HUMAN REVIEW  
**Scope:** Documentation/architecture audit and repair only (Phase 1–5 artefacts). No implementation started. No Phase 4/5 approval granted.

## 1. Issues discovered

| # | Issue | Status | Evidence (summary) |
|---|---|---|---|
| 1 | Phase 1 source documents missing | PENDING SOURCE DOCUMENT | `docs/` empty; no Phase 1/requirement-analysis file found in repo search; Phase 3 reports G-01/U-01. |
| 2 | Phase 2 source documents missing | PENDING SOURCE DOCUMENT | No Phase 2/domain-model/database-architecture file found in repo search; only ReqForge Prisma/SQLite schema exists under `frontend/server/` (different product). |
| 3 | Phase 3 API contract is based on provisional reconstruction | PARTIALLY FIXED | `backend/docs/phase-3-api/*` explicitly reconstructs domain from frontend evidence; no original approved Phase 3 contract found. Markdown status banners clarified as PROVISIONAL/NOT APPROVED; `openapi.yaml` left unchanged (contract/spec modification prohibited). |
| 4 | External map library decision pending | PARTIALLY FIXED | Existing GeoVerse-shaped code imports `maplibre-gl` (`frontend/src/components/maps/MapCanvas.tsx`) but `frontend/package.json` does not declare it. Evidence-based default recorded; human approval still required. |
| 5 | External provider integration decisions pending | PENDING HUMAN APPROVAL | No provider identity/licence/credential/availability evidence found for satellite/email/LLM/weather/flood/environmental services. Phase 4 P-06/P-07 and Phase 5 P-F10 remain pending. |
| 6 | CSRF protection decision pending | PARTIALLY FIXED | Phase 3 U-02 and Phase 4 P-02/ADR-B-05 already default to custom-header/same-origin CSRF for cookie-refresh flow. Evidence-based default made explicit in Phase 5; human approval still required. |
| 7 | File upload architecture decision pending | PARTIALLY FIXED | Phase 3 contract defines single PUT (D3–D5, OP-01) for v1. Evidence-based default (single PUT v1; chunked/resumable additive only) made explicit; human approval still required. |
| 8 | Server-Sent Events (SSE) architecture decision pending | PARTIALLY FIXED | Phase 3 uses 202+Job polling (OP-01); Phase 4 ADR-B-08/B-09 defers SSE. Polling-first evidence-based default made explicit; SSE remains pending human approval. |
| 9 | Phase 4 and Phase 5 architecture consistency | PARTIALLY FIXED | Phase 4/5 already aligned to Phase 3 provisional contract and shared P-01..P-10 decisions. Added repair-audit notes, missing-source references, and consistent evidence-based decision defaults. Remaining inconsistency is structural: both phases depend on unapproved Phase 3 reconstruction and missing Phase 1/2. |
| 10 | Requirement traceability gaps | PARTIALLY FIXED | Traceability exists but is against reconstructed FR-01..FR-20 / BC-A..BC-H only (P-01). Missing-source report identifies exact information needed for real Phase 1/2 traceability. No fabricated requirements added. |
| 11 | Additional: Phase 3 docs lacked explicit PROVISIONAL/NOT APPROVED status banner | FIXED | Added explicit PROVISIONAL/NOT APPROVED status and repair-audit note to Phase 3 index and completion report (markdown only). |
| 12 | Additional: Phase 5 pending-decision table formatting broke (4th column added during repair) | FIXED | Rebuilt the Phase 5 pending-decisions table with a consistent 4-column structure. |

## 2. Issues automatically repaired

| Issue | Repair performed | Status |
|---|---|---|
| Missing Phase 1/2 source docs | Created missing-source report with evidence, exact recovery info, and safe-handling rules. Did not fabricate content. | PARTIALLY FIXED (report created; sources still missing) |
| Phase 3 provisional contract not explicitly bannered | Added PROVISIONAL/NOT APPROVED status banners and repair-audit notes in Phase 3 markdown docs; preserved contract content; did not modify `openapi.yaml`. | PARTIALLY FIXED |
| Map library decision ambiguity | Recorded evidence: `frontend/src/components/maps/MapCanvas.tsx` imports `maplibre-gl`; dependency not declared in `frontend/package.json`. Updated Phase 5 ADR-F-06/P-F05 and geospatial doc with evidence-based recommendation (MapLibre GL JS) marked PENDING HUMAN APPROVAL. | PARTIALLY FIXED |
| CSRF decision ambiguity | Made Phase 3/4 evidence-based default explicit (custom-header/same-origin for cookie-refresh flow); kept PENDING HUMAN APPROVAL. | PARTIALLY FIXED |
| File upload decision ambiguity | Made Phase 3 D3–D5 single-PUT v1 default explicit; chunked/resumable additive only; kept PENDING HUMAN APPROVAL. | PARTIALLY FIXED |
| SSE decision ambiguity | Made Phase 3 OP-01 + Phase 4 ADR-B-08/B-09 polling-first default explicit; SSE additive only; kept PENDING HUMAN APPROVAL. | PARTIALLY FIXED |
| Phase 4/5 consistency notes | Added repair-audit notes referencing missing-source report and decision-evidence reconciliation; kept PENDING REVIEW/NOT APPROVED gates. | PARTIALLY FIXED |
| Traceability gap visibility | Missing-source report specifies exact Phase 1/2 information required to restore authoritative traceability; existing provisional traceability preserved. | PARTIALLY FIXED |
| Phase 5 table formatting defect introduced during repair | Repaired table structure. | FIXED |

## 3. Files created

| File | Purpose |
|---|---|
| `backend/docs/missing-source-report.md` | Evidence-based missing-document report for Phase 1/2 and original approved Phase 3 contract; lists exact recovery information. |
| `backend/docs/architecture-repair-report.md` | This final repair report. |
| `backend/docs/architecture-repair-backups/2026-04-10/phase-3-api__00-INDEX.md.bak` | Backup before modification. |
| `backend/docs/architecture-repair-backups/2026-04-10/phase-3-api__10-completion-report.md.bak` | Backup before modification. |
| `backend/docs/architecture-repair-backups/2026-04-10/phase-4-backend-architecture__00-INDEX.md.bak` | Backup before modification. |
| `backend/docs/architecture-repair-backups/2026-04-10/phase-4-backend-architecture__10-risks-and-completion-report.md.bak` | Backup before modification. |
| `backend/docs/architecture-repair-backups/2026-04-10/phase-5-frontend-architecture__00-INDEX.md.bak` | Backup before modification. |
| `backend/docs/architecture-repair-backups/2026-04-10/phase-5-frontend-architecture__06-geospatial-workspace-map-chart-architecture.md.bak` | Backup before modification. |
| `backend/docs/architecture-repair-backups/2026-04-10/phase-5-frontend-architecture__08-adrs-traceability-and-completion-report.md.bak` | Backup before modification. |

## 4. Files modified

| File | Minimal change | Why |
|---|---|---|
| `backend/docs/phase-3-api/00-INDEX.md` | Added PROVISIONAL/NOT APPROVED status banner and repair-audit/missing-source note. | Make provisional contract status explicit; no contract content change. |
| `backend/docs/phase-3-api/10-completion-report.md` | Added PROVISIONAL/NOT APPROVED status banner and repair-audit note. | Make provisional contract status explicit; no contract content change. |
| `backend/docs/phase-4-backend-architecture/00-INDEX.md` | Added repair-audit note referencing missing-source report and provisional Phase 3. | Cross-phase consistency. |
| `backend/docs/phase-4-backend-architecture/10-risks-and-completion-report.md` | Added repair-audit note summarising evidence-based decision defaults (CSRF/upload/SSE/providers/map-library evidence). | Cross-phase consistency; no approval granted. |
| `backend/docs/phase-5-frontend-architecture/00-INDEX.md` | Added repair-audit note with missing-source reference and evidence-based decision summary. | Cross-phase consistency. |
| `backend/docs/phase-5-frontend-architecture/06-geospatial-workspace-map-chart-architecture.md` | Added MapLibre evidence-based recommendation note (pending approval). | Resolve map-library ambiguity using repo evidence. |
| `backend/docs/phase-5-frontend-architecture/08-adrs-traceability-and-completion-report.md` | Updated ADR-F-06; fixed pending-decision table; added evidence-based defaults for P-F04/P-F05/P-F07/P-F08/P-F09/P-F10 while keeping PENDING HUMAN APPROVAL. | Decision/traceability consistency; no approval granted. |

## 5. Backups created

All modified files were backed up before editing to `backend/docs/architecture-repair-backups/2026-04-10/` (7 `.bak` files, listed above). No existing file was deleted or overwritten as a whole document; edits were minimal targeted replacements.

## 6. Issues that could not be repaired

| Issue | Why not safely repairable | Status |
|---|---|---|
| Phase 1 source document missing | No authoritative Phase 1 artefact found; fabricating would violate rules. | PENDING SOURCE DOCUMENT |
| Phase 2 source document missing | No authoritative Phase 2 artefact found; ReqForge schema is different product and cannot be promoted. | PENDING SOURCE DOCUMENT |
| Original approved Phase 3 contract missing | No original approved contract found; existing contract is reconstruction-based. `openapi.yaml` not modified. | PENDING SOURCE DOCUMENT / PROVISIONAL |
| External provider selections (satellite/email/LLM/weather/flood/etc.) | No licence/credentials/availability/pricing/approval evidence in repo. | PENDING HUMAN APPROVAL |
| CSRF final approval | Mechanism evidence exists but no human approval/ratified security policy. | PENDING HUMAN APPROVAL |
| Upload final approval (chunked/resumable extension) | v1 single-PUT is contract-evidenced; extension/limits need product/ops approval. | PENDING HUMAN APPROVAL |
| SSE final approval | Polling-first is evidence-aligned; realtime transport requires approval. | PENDING HUMAN APPROVAL |
| Map library final approval | MapLibre evidence exists in code; dependency not declared and no human approval. | PENDING HUMAN APPROVAL |
| Product split (GeoVerse vs ReqForge) | Requires human product decision (P-F01). | PENDING HUMAN APPROVAL |
| Real Phase 1/2 traceability baseline | Cannot be authoritative without source docs. | PENDING SOURCE DOCUMENT |

## 7. Missing source documents

See `backend/docs/missing-source-report.md` for full evidence and required recovery information.

| Missing document | Exact information required |
|---|---|
| Phase 1 – Requirement Analysis | Approved scope/in/out-of-scope, FR/NFR IDs, roles/permissions, external constraints/licences, acceptance criteria, approval record. |
| Phase 2 – Domain Modeling & Database Architecture | Approved domain/BC model, glossary, relational/PostGIS schema, lifecycle/state machines, tenancy/org decision, retention/audit rules, migration/approval record. |
| Original approved Phase 3 REST API contract | Approved endpoint catalog/OpenAPI, auth/error/pagination rules, approval record/version; or explicit human ratification of reconstructed `phase-3-api` artefacts. |

## 8. Pending architecture decisions

| ID | Decision | Evidence-based default (not approved) | Status |
|---|---|---|---|
| P-01 | Ratify/supply real Phase 1/2 (and ratify/replace Phase 3 reconstruction) | None | PENDING HUMAN APPROVAL / PENDING SOURCE DOCUMENT |
| P-02 / P-F04 | CSRF mechanism for cookie-refresh flows | Custom-header/same-origin check (Phase 3 U-02, Phase 4 P-02/ADR-B-05) | PENDING HUMAN APPROVAL |
| P-F05 | Map library selection | MapLibre GL JS recommended (existing `frontend/src/components/maps/MapCanvas.tsx` imports `maplibre-gl`; dep not declared) | PENDING HUMAN APPROVAL |
| P-05 / P-F07 | Upload size/chunked-resumable | Single PUT per Phase 3 D3–D5 for v1; chunked additive later | PENDING HUMAN APPROVAL |
| P-06 | Provider/vendor picks (satellite/email/LLM/storage/queue/metrics) | None | PENDING HUMAN APPROVAL |
| P-07 / P-F10 | Weather/rainfall/flood/environmental/historical provider contracts | Unavailable in v1; no fabrication | PENDING HUMAN APPROVAL |
| P-08 / P-F08 / P-F09 | SSE vs polling for jobs/assistant/notifications | Polling-first (Phase 3 OP-01; Phase 4 ADR-B-08/B-09) | PENDING HUMAN APPROVAL |
| P-F01 | GeoVerse vs ReqForge product direction / legacy isolation | Isolate legacy ReqForge UI; no merge without decision | PENDING HUMAN APPROVAL |
| P-F02 | Project-level audit endpoint scope | None | PENDING HUMAN APPROVAL |
| P-F03 | Password reset/forgot-password contract availability | None | PENDING HUMAN APPROVAL |
| P-F06 | Markdown/rich-text sanitiser | None | PENDING HUMAN APPROVAL |
| P-10 | `/openapi.json` exposure policy | Internal/authenticated only in prod recommended (Phase 3 U-10) | PENDING HUMAN APPROVAL |

## 9. Remaining risks

| Risk | Why remaining | Status |
|---|---|---|
| Reconstruction ratified accidentally by silence | Phase 3/4/5 still depend on reconstructed FR/BC model because no Phase 1/2 source exists. | PENDING HUMAN APPROVAL |
| API contract drift | `openapi.yaml` remains provisional and unmodified; no original approved contract found for comparison. | PENDING SOURCE DOCUMENT |
| Map dependency mismatch | Code references `maplibre-gl` but package is not declared; installing/changing deps is outside this repair. | PENDING HUMAN APPROVAL |
| Provider fabrication / unlicensed data | No approved provider contracts/licences. | PENDING HUMAN APPROVAL |
| Product-scope confusion (ReqForge vs GeoVerse) | Both exist in repo; frontend contains mixed artifacts. | PENDING HUMAN APPROVAL |
| Security control incompleteness | CSRF/rate-limit/key-custody/audit exposure need explicit approval and later implementation/testing. | PENDING HUMAN APPROVAL |

## 10. Validation results

| Check | Result | Status | Notes |
|---|---|---|---|
| Repository inspection (`docs/`, `backend/`, `frontend/`, backend docs, frontend code evidence) | Completed | FIXED | Inspected existing structure and relevant docs/code evidence. |
| Missing Phase 1/2 source search | No Phase 1/2 source docs found | PENDING SOURCE DOCUMENT | `docs/` empty; no matching files. |
| Original approved Phase 3 contract search | No separate original approved contract found | PENDING SOURCE DOCUMENT | Only reconstructed `backend/docs/phase-3-api/*` found. |
| Phase 3 provisional status clarity | Explicit PROVISIONAL/NOT APPROVED banners added to markdown docs | FIXED | `openapi.yaml` unchanged. |
| Phase 4/5 pending-review gates preserved | Present | FIXED | No approval granted. |
| Document reference existence (created/modified targets) | All referenced files exist | FIXED | Checked with file existence loop. |
| Map library evidence check | MapLibre import found in `frontend/src/components/maps/MapCanvas.tsx`; no package declaration found | FIXED (evidence captured) | Decision remains pending approval. |
| CSRF/upload/SSE evidence alignment | Defaults aligned to Phase 3/4 evidence; marked pending approval | PARTIALLY FIXED | No human approval. |
| Phase 5 Mermaid diagram count | 8 blocks total (1,2,0,3,1,1,0,0) | FIXED | Count unchanged. |
| Phase 4 Mermaid diagram count | 10 blocks total | FIXED | Count unchanged. |
| No source code/config/schema/API contract modifications | Confirmed by git status scope | FIXED | Only docs/backups created/modified; no `frontend/src`/`frontend/server`/config/schema/openapi changes. |
| OpenAPI parse / Swagger UI / contract tests | Not run | NOT APPLICABLE | Docs-only repair; no spec change; no runtime/testing started. |
| Backend/frontend runtime or build checks | Not run | NOT APPLICABLE | No code/config changed. |

## 11. Recommended next actions

1. **Human review (required):** review this report, `backend/docs/missing-source-report.md`, and the modified Phase 3/4/5 docs.
2. **Supply or ratify sources (required):** provide original Phase 1/2 approved docs, or explicitly ratify/reject the Phase 3 reconstruction (P-01).
3. **Rule on pending decisions:** P-F01 (product split), P-F05 (MapLibre), P-F04/P-02 (CSRF), P-F07/P-05 (upload), P-F08/P-F09/P-08 (SSE/polling), P-06/P-07/P-F10 (providers/licences), P-F02/P-F03/P-F06/P-10.
4. **After approval only:** update traceability to authoritative Phase 1/2 IDs, then proceed with Phase 6 planning/implementation under the approved contracts.
5. **Do not start Phase 6** until a human explicitly approves the repaired architecture.

## Final status

**REPAIR COMPLETED – PENDING HUMAN REVIEW**

No Phase 4 approval granted. No Phase 5 approval granted. No Phase 6 started. No requirements, API contracts, schemas, or architecture approvals were fabricated.