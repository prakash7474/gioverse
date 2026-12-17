# 10 — Risks, Reviews & Phase 4 Completion Report (Deliverables 21–23; brief §17)

**Architecture status: PENDING REVIEW – NOT APPROVED.** Nothing in this phase authorises Phase 5 or Phase 6. Approval requires an explicit human ruling (§3).

**Repair audit note (2026-04-10):** Repository search confirmed Phase 1/2 source docs and an original approved Phase 3 contract are missing (`../missing-source-report.md`). Phase 3 is marked **PROVISIONAL — NOT APPROVED**. Decision-evidence reconciliation (no human approval granted): CSRF default remains custom-header mechanism per Phase 3 U-02 / Phase 4 P-02; upload remains single PUT per Phase 3 D3–D5 with chunked/resumable additive only (P-05); async remains polling-first per Phase 3 OP-01 and ADR-B-08 (SSE additive); external providers remain unselected/unlicensed (P-06/P-07). Map library is a frontend decision; existing GeoVerse-shaped map code uses MapLibre GL JS but dependency/approval is pending (see Phase 5 ADR-F-06/P-F05).

## 1. Deliverables completed (design-only)

| # | Deliverable | File | Done |
|---|---|---|---|
| 1 | Backend Architecture Overview | `01` | ✓ |
| 2 | High-Level Architecture Diagram | `01` §1.3–1.4 (Mermaid) | ✓ |
| 3 | Module Architecture | `02` | ✓ |
| 4 | Module Responsibility Matrix | `02` §2.4 | ✓ |
| 5 | Folder Structure | `03` §3.2 (tree only, no files created) | ✓ |
| 6 | Service & Repository Design | `03` | ✓ |
| 7 | Middleware Architecture | `04` §4.1 | ✓ |
| 8 | Auth & Authorization Flow | `04` §4.2–4.3 (+diagram) | ✓ |
| 9 | AI Orchestration Architecture | `05` (+Diagrams 3–4) | ✓ |
| 10 | Geospatial Processing Architecture | `06` (+Diagram 5) | ✓ |
| 11 | External Provider Integration | `06` §6.4–6.5 (+Diagram 6) | ✓ |
| 12 | Data Ingestion & Processing | `06` §6.7 | ✓ |
| 13 | Background Job Architecture | `07` (+Diagram 8) | ✓ |
| 14 | Redis Caching Strategy | `07` §7.3 | ✓ |
| 15 | Database Integration Architecture | `07` §7.4–7.5 (+Diagram 9) | ✓ |
| 16 | API-to-Service Mapping | `08` §8.1 | ✓ |
| 17 | Error Handling Strategy | `08` §8.2 | ✓ |
| 18 | Security Architecture | `04` §4.4 | ✓ |
| 19 | Logging & Monitoring Architecture | `08` §8.4 | ✓ |
| 20 | Scalability & Performance Strategy | `08` §8.5–8.6 | ✓ (targets, not measurements) |
| 21 | ADRs | `09` (ADR-B-01…10) | ✓ |
| 22 | Requirement Traceability Matrix | `09` §9.2 | ✓ (vs reconstruction; unmappable flagged) |
| 23 | Risks & Dependency Assessment | this file §2, §4 | ✓ |
| — | All 9 mandated Mermaid diagrams | `01` (overall, deps), `04` (auth), `05` (AI ×2), `06` (geospatial, provider), `07` (jobs, database) | ✓ each explained in prose |

## 2. Reviews

- **Traceability (§17.2):** FR-01…FR-20 each map FR→BC→endpoint(s)→module/service (`09` §9.2). No endpoint lacks a module; six brief items are explicitly unmapped (§9.2 table 2) rather than force-fit.
- **Module dependencies (§17.3):** DAG in `01` §1.5; no cycles by construction (cross-context = id references + owning-service calls; Job/Audit are infra, depended-upon only).
- **Database/API consistency (§17.4):** design realises Phase 3 resources/state machines (OP-01…OP-12 traced in `08` §8.1); **no schema exists to check against** — consistency vs a real Phase 2 schema is `P-01`-blocked, and this design refuses to invent one (ADR-B-03). No Phase 3 contract modified.
- **Security (§17.5):** `04` §4.4 maps every brief §12 control to a mechanism; residual decisions (key custody, lockout numbers, rate-limit fail-open/closed `P-09`) need rulings, not code.
- **Geospatial integrity (§17.6):** `06` §6.2 rules are stated as invariants with enforcement points (adapter DTOs, `data_kind`, licence gate, no stale-if-error).
- **Scalability/reliability (§17.7):** `08` §8.5–8.6 — stateless API, per-queue workers, pooling discipline; **targets only — zero measurements exist (docs-only phase; Phase 7 evidences).**

## 3. Pending architectural decisions — explicit human ruling required (Phase 3 U-items carried + Phase 4 P-items)

| ID | Decision needed | Phase 4 recommendation (unapproved) |
|---|---|---|
| P-01 (=U-01) | Supply real Phase 1/2 docs **or ratify reconstruction** (FR-01…20, BC-A…H); rule on GeoVerse-vs-ReqForge `Project`/product merge question | Ratify or supply *before* Phase 6 schema work; design holds either way |
| P-02 (=U-02) | Password strength, invite-accept flow, CSRF mechanism (custom header vs token), KMS/keys | §04 defaults; header-CSRF now, token/CSRF lib only if Phase 5 evidence demands |
| P-03 (=U-03) | MapConfiguration shared vs per-user | Shared (Phase 3 default) |
| P-04 (=U-04) | Satellite index = Analysis kind | Yes (ADR-006 stands) |
| P-05 (=U-05/U-06) | Upload limits/chunked-resumable (additive), retention/soft-delete windows, invite `user_id:null` | Keep 512 MiB default; chunked as additive Phase 6 candidate (`P-05` detail in `08` §8.5) |
| P-06 (=U-06) | **All provider/vendor picks:** satellite (STAC?), email, LLM+model, storage (disk vs S3), queue library, pool sizes, breaker/lockout numbers, metrics sink | None selected in Phase 4 — pick in/after Phase 6 kickoff with licence+cost evidence |
| P-07 | Weather/rainfall/flood/environment/historical providers + endpoints/schema (if ever) | Adapter template only (`06` §6.5); requires requirements + licence record first |
| P-08 (=U-08) | Assistant sync-30 s vs async/SSE; LLM timeout behaviour on user-message persistence | Stay sync v1 (OP-04); revisit with Phase 7 latency data |
| P-09 | Rate-limit/cache failure posture (fail-closed auth vs reads) | §08.6 table defaults; security ruling advised |
| P-10 (=U-07/U-09/U-10) | Audit API exposure, security notifications scope, `/openapi.json` in prod, retry=new-id | Internal audit only; retry=new Analysis (OP-07); docs internal-only in prod |

## 4. Identified risks (Deliverable 23)

1. **Reconstruction risk (highest, carried from Phase 3):** real Phase 1/2 docs may contradict FR/BC reconstruction → additive contract/schema changes. Mitigation: `P-01` first.
2. **Product collision:** ReqForge and GeoVerse share words (`Project`, `Domain`, `Phase 1/2`) with different meanings; accidental code/schema reuse would corrupt both. Mitigation: ADR-B-02.
3. **Unlicensed/unavailable external data** assumed available → fabricated-looking features. Mitigation: §06.2 licence gate; `P-07`.
4. **LLM trust-boundary failures** (prompt injection via dataset metadata, hallucinated ids/numbers). Mitigation: §05.4–5.5 validator + registry + caps.
5. **Async-at-scale unknowns:** queue/pool sizing, raster worker CPU profiles — unmeasured. Mitigation: Phase 7 load tests; no figures asserted here.
6. **Frontend BC-1…BC-7 migration size** (Phase 3) still ahead — schedule risk for Phase 5/6, not a Phase 4 blocker.

## 5. Missing information

Standalone Phase 1 requirements baseline and Phase 2 relational schema (absent from repo); provider identities/licences/pricing for satellite, email, LLM, storage; organisation/multi-tenancy requirements (if any); weather/etc. requirements (if any); operational targets (SLOs, retention periods,regions) — all routed to `P-01…P-10` above. **No missing item was filled by assumption.**

## 6. Recommended improvements (post-approval, Phase 6/7 — not done now)

Contract tests generated from `openapi.yaml`; Testcontainers (PostGIS+Redis) integration suite for membership-hiding, job lifecycle, OP-01…OP-12; load-profile raster/dataset workers before fixing pool/queue numbers; OpenAPI-driven frontend client regeneration for BC migration.

## 7. Phase 4 completion checklist (brief §17.12)

- [x] All 23 deliverables produced as documentation/diagrams (this set, `00`–`10`)
- [x] Consistent with Phase 3 contract & reconstructed FR/BC model; zero contract/schema/code/config changes
- [x] All 15 brief modules addressed — contracted, pattern-reference, or explicitly out-of-scope with reasons
- [x] Traceability complete against reconstruction; unmappable items flagged, none invented
- [x] ADRs with context/decision/alternatives/consequences/status
- [x] Security, geospatial-integrity, scalability/reliability designs reviewed (§2)
- [ ] **Human approval of Phase 4** — pending (§3). ⏸ **STOP: no Phase 5, no Phase 6, no implementation until explicit approval or requested changes are recorded.**
