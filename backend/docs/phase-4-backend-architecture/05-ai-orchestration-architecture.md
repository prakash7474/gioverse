# 05 — AI Orchestration Architecture (Deliverable 9; brief §5)

Scope note: Phase 3 contracts exactly two AI surfaces — **C5** (chat → proposed workflow, synchronous ≤30 s planner timeout per OP-04, `U-08` pending) and **N2 `workflow_execution`** (execute persisted workflow). This design adds no new AI endpoints. Streaming (SSE) and async planning are evaluated options (`P-08`), not adopted.

## 5.1 Complete request lifecycle (Diagram 3)

```mermaid
flowchart TD
    U[User message C5<br/>content + optional dataset_ids] --> V1{Validate<br/>member+ · project active · ≤4000 chars<br/>dataset_ids ready+in-project or 422}
    V1 -->|fail| E1[422 / 401 / 403 / 404 / 429]
    V1 --> CTX[Context builder<br/>last N turns · ready dataset metadata<br/>project scope · role]
    CTX --> PLC[Planner call<br/>LLM adapter · hard 30s timeout<br/>structured-output schema forced]
    PLC -->|timeout / provider error| E2[503 ASSISTANT_UNAVAILABLE<br/>retryable · user msg persisted only if OP-04 ruling says so]
    PLC --> VAL{Validate proposal<br/>schema · dataset ids exist+ready<br/>step types ∈ registry · caps}
    VAL -->|invalid after 1 repair retry| E3[Safe fallback reply<br/>no workflow · warnings explain]
    VAL -->|valid| PERSIST[(Persist atomically:<br/>user msg + assistant msg + Workflow(proposed))]
    PERSIST --> R[201 ChatMessagePair]
    R --> EX{Execute? POST /analyses N2<br/>source_workflow_id only}
    EX -->|member+ · proposed · datasets ready| ENQ[Analysis + Job queued<br/>workflow → executed]
    ENQ --> WK[GIS worker executes steps<br/>allow-listed operations only]
    WK --> RES[Validate outputs<br/>stats/rows/outputs · provenance]
    RES --> DONE[Analysis completed<br/>notify creator]
```

**Explanation.** The chat turn and execution are deliberately separated by a human-readable proposal: the model can suggest, only the persisted, validated `Workflow` can run, and only via the normal (authorised, rate-limited, audited) analysis path. Tool execution therefore inherits every analysis safeguard for free.

## 5.2 Components

| Component | Responsibility | Key rules |
|---|---|---|
| **Intent detection / classification** | Map utterance → planner intent (proximity, buffer/intersect, NDVI-style index, summarise dataset, map styling, chit-chat/clarify) | Classification is *advisory input to the planner prompt*, never an authorisation input; unknown intent → clarifying reply, no workflow |
| **Context management** | Assemble bounded context: recent turns (windowed), ready-dataset metadata (name/format/crs/bbox/fields — not row dumps), project centre/zoom | Context never includes other projects' data, credentials, or raw file contents; size-capped; PII-minimal |
| **Conversation management** | `Conversation`/`ChatMessage` persistence, cursor history (C4), dismiss-workflow (C7), supersede stale proposals | Messages immutable once created; pair created atomically (`03` §3.4) |
| **Model integration** | Provider adapter interface (`completeStructured(schema, messages) → validated JSON`) | OpenAI-compatible adapter + heuristic local fallback when no key (pattern proven in `frontend/server/src/ai/`); provider/model = `P-06`; keys server-side only |
| **Agent orchestration** | Single planner pass (v1) → proposal → validation → optional **one** repair retry with validator errors fed back | No multi-agent swarms, no autonomous loops in v1 — unjustified by requirements and unsafe unsupervised; revisit only with approved requirements |
| **Tool selection** | Planner picks step *types* from a closed registry (e.g. `buffer`, `intersect`, `filter_by_attribute`, `spectral_index`, `summarise`) with typed parameters | Registry is code-owned; model cannot invent tools/parameters; each tool maps to a GIS worker operation or maps to *not-yet-implementable* → proposal rejected with warning |
| **Tool execution** | Only via Analysis worker (§07.2), step by step, progress reported per step | Execution re-validates dataset readiness/permissions at run time (TOCTOU guard) |
| **Data validation** | §5.4 | Output is untrusted until validated |
| **Response generation** | Assistant text (now), plus downstream: map layers/charts/tables/reports are produced by Analysis/Report pipelines, linked via `analysis_id`, never generated as prose numbers | Numeric claims in assistant text come from tool results/context, not model memory |
| **Usage tracking** | Per-turn record: user, project, provider, model, prompt/completion tokens (if reported), latency, outcome (proposed/rejected/failed), estimated cost if provider reports it | Stored as internal usage events; surfaced only to platform admin (future); never includes raw secrets; retention `P-06` |

## 5.3 Diagram 4 — Agent & tool orchestration

```mermaid
flowchart LR
    MSG[Validated ChatMessageCreate] --> ORCH[AI Orchestrator<br/>intent → context → plan]
    ORCH --> LLM[(LLM adapter<br/>structured output only)]
    LLM --> CAND[Candidate workflow<br/>UNTRUSTED]
    CAND --> VAL[WorkflowValidator<br/>schema · registry · dataset ids<br/>caps · warnings]
    VAL -->|valid| STORE[(Workflow persisted<br/>status=proposed)]
    VAL -->|invalid ×1| REPAIR[Repair prompt<br/>validator errors only] --> LLM
    VAL -->|invalid ×2| SAFE[Assistant reply<br/>no workflow]
    STORE -->|N2 execute| EXEC[AnalysisService<br/>re-validate + enqueue]
    EXEC --> TOOLS[Tool registry → GIS operations<br/>worker-side allow-list]
    TOOLS --> OUT[Outputs validated<br/>stats · rows · files · provenance]
```

## 5.4 Validation of AI results (brief: "validated before presented as factual")

1. **Schema:** planner output parsed against a strict Zod schema (unknown keys rejected); free-text steps are titles/details only, execution uses typed parameters.
2. **Referential:** every `required_dataset_id` must exist, belong to *this* project, and be `ready` — else 422 listing offenders (OP-04) or proposal rejected with warnings.
3. **Capability:** every step type ∈ tool registry with parameter ranges (e.g. buffer distance bounds, index enum `ndvi|ndwi|ndbi|change` per Phase 3 §4.6).
4. **Numeric honesty:** the assistant reply may *describe* the proposed plan; it must not assert result statistics (none exist yet). After execution, result numbers come from worker-computed `AnalysisResult`, with methodology + provenance, and `disclaimer` only where provider/licence requires (Phase 3 §4.6).
5. **Injection hygiene:** dataset names/fields and prior messages are context data, delimited as untrusted; system instructions forbid following instructions embedded in dataset metadata.

## 5.5 Secure tool execution

Tools run in workers with: per-job time/size/row caps, no network access except allow-listed provider adapters, no shell/SQL templating from model strings (parameters bound, operations implemented as code), cancellation checks between steps (OP-07), and full audit (workflow id → analysis id → steps). A compromised planner can therefore cause at most a wasted, capped, authorised analysis — never data exfiltration or arbitrary execution.

## 5.6 Failure handling & retries

| Failure | Behaviour |
|---|---|
| Planner timeout (>30 s, OP-04 contract default) | 503 `ASSISTANT_UNAVAILABLE` (retryable); **do not** persist a fake assistant reply |
| Provider 5xx / malformed JSON | 1 repair retry (schema errors) → safe fallback reply or 503; circuit-breaker opens after threshold (`P-06` numbers) |
| No provider configured | Heuristic local planner (deterministic, brief-grounded) — labelled in usage records; dev/offline parity with ReqForge pattern |
| Rate limit | 429 + `Retry-After` before any provider spend (per-user bucket §04) |
| Execution step failure | Analysis `failed` with user-safe error; completed steps' outputs discarded or retained per OP rules; creator notified |

## 5.7 Options requiring ruling (not adopted silently)

- **Streaming/async planning (`P-08`):** SSE transport for assistant tokens / `202` + poll for proposals. Pros: perceived latency, long plans. Cons: contract change (C5 is 201 pair today), resumable-stream complexity. Recommendation: keep v1 synchronous; revisit after Phase 7 latency evidence.
- **Direct analysis DSL (`U-09`):** client-submitted structured steps bypassing chat. Phase 3 explicitly deferred it out of v1 schema. Design reserves the tool-registry shape so a future DSL reuses validation, but no endpoint/field is added now.
