# Phase 1 — AI Software Engineering Capabilities (Reconstructed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

## 1. Capabilities (reconstructed)
- Natural-language questions about a project's datasets and goals.
- Proposed workflow generation (server-persisted) from a user message.
- Workflow execution as an asynchronous analysis.
- Result interpretation in charts/tables/maps.
- Report generation.

## 2. AI orchestration design (Phase 4 §5, ADR-B-04)
- Single planner pass with structured output; one repair retry.
- Closed tool registry; tools execute only in Analysis workers.
- LLM output is untrusted data: schema-validated, permission-checked against real dataset ids, never executed verbatim.
- Heuristic planner retained as no-provider fallback.

## 3. Trust boundary (Phase 3 G-07, Phase 4)
- Client cannot tamper with workflow steps; server persists the proposed workflow at query time; execute references it by id.
- Client-supplied steps are rejected (mass-assignment prevention).

## 4. Assumptions and open items
- LLM provider and model not selected (`P-06`).
- Assistant planning sync ≤30s vs async/streaming (`U-08`/`P-08`).
- Direct (non-chat) analysis DSL deferred beyond v1 (`U-09`).
- [ASSUMPTION] Original Phase 1 AI capability list is missing.