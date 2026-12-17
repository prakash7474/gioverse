# Phase 1 — External Integrations and Provider Constraints (Reconstructed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

## 1. Integrations present in Phase 3 contract
- Satellite catalogue provider (STAC-like; provider TBD, `U-06`/`P-06`).
- Email provider (password reset, verification, notifications; provider TBD, `P-06`).
- LLM provider (OpenAI-compatible; model TBD, `P-06`).
- Object/file storage (local disk dev; S3-compatible candidate, `P-06`).

## 2. Integrations NOT in v1 contract
- Weather, rainfall, flood, disaster, environmental, historical dataset providers: no endpoints/DTOs (P-07).
- Webhooks: reserved, none invented (Phase 3 `08` §8.4–8.5).
- Payment/billing: not in any phase doc.

## 3. Provider constraints (reconstructed)
- Provider adapters sit behind interfaces with normalised DTOs, timeouts, retries, circuit breaking, provenance (ADR-B-07).
- Licence verification gate before any adapter is enabled.
- No provider is called from a controller; only adapters/services call out.
- Satellite search is the one synchronous provider call in v1 (Phase 3 OP-09), with timeout/circuit-breaker.

## 4. Open decisions
- All provider/vendor selections pending human ruling (`P-06`, `P-07`). No provider selected or recommended as approved.