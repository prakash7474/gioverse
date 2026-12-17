# 05 — AI Chat & Software Engineering Workspace Architecture (Deliverables 11,13)

## 5.1 AI chat interface architecture (Deliverable 11)

### Contract alignment (Phase 3 / Phase 4)

- Conversations/messages are project-scoped: `GET/POST /projects/{project_id}/assistant/conversations`, `GET /assistant/conversations/{conversation_id}`, `GET/POST /assistant/conversations/{conversation_id}/messages`.
- Message submit is synchronous in v1 contract (OP-04 / ADR-B-09 context) and may return assistant message + optional `job` reference when heavy work is triggered.
- Frontend never calls LLM/provider directly. It renders backend-produced message content and structured result references.
- Streaming/SSE: **not default**. UI supports a "processing" state and can add an EventSource adapter only behind a feature flag after approval (P-08/ADR-B-09).

### UI structure

| Area | Component | Responsibility |
|---|---|---|
| Conversation list | `ConversationList` | list/search conversations, create new, select active |
| Thread header | `ChatHeader` | conversation title, project context, status |
| Message list | `ChatThread` | ordered messages, role styling, timestamps, source/result blocks |
| Composer | `ChatComposer` | multiline input, submit, disable while pending, optional attachments placeholder (disabled unless contract exists) |
| Result renderer | `MessageResultRenderer` | dispatch by result type |
| Tool/status panel | `AssistantRunStatus` | show "planning/running tool/job" when backend returns job/status metadata |
| Error/retry | `MessageErrorState` | request id, retry send (new request) |

### Message/result rendering

| Backend result type | Renderer | Notes |
|---|---|---|
| plain text / markdown-safe text | `TextMessage` | render escaped text; markdown only via approved sanitiser (Phase 6) |
| structured table rows | `DataTableResult` | columnar, copy/download as available |
| chart spec/data | `ChartResult` | Recharts; label units/source |
| map/layer reference | `MapResultCard` | deep-link to map workspace with layer/dataset ids; do not invent geometry |
| report reference | `ReportResultCard` | link to report viewer/download |
| analysis/job reference | `JobResultCard` | status pill + poll link |
| software-engineering artefact reference | `ArtifactCard` | only for artefacts backed by real API resources |
| unknown type | `JsonPreview` (safe collapsed) | no execution; show "unsupported result type" |

### State model

| State | UI behaviour |
|---|---|
| idle | composer enabled |
| sending | disable send, show pending user message |
| assistant_processing | show typing/progress indicator; poll job if job id returned |
| success | append assistant message/results |
| failed | show error, keep draft, allow retry |
| cancelled/interrupted | show interrupted state; no fake completion |

### Conversation context

- Context is `projectId` + `conversationId`.
- Frontend sends only user message payload defined by Phase 3; it does not send hidden system prompts or tool instructions.
- Conversation history is loaded from server (paged/cursor as contract defines).

### Attachments

File/document attachment UI is **hidden/disabled in v1** unless Phase 3 adds an attachment contract. (No invented upload endpoint for chat.)

## 5.2 AI chat interaction flow (required diagram)

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant UI as Chat UI
    participant API as /api/v1 Assistant API
    participant Q as Job Poller (if needed)

    U->>UI: Type message and submit
    UI->>UI: Validate non-empty input, show pending message
    UI->>API: POST /projects/{projectId}/assistant/conversations/{id}/messages
    API-->>UI: 200/201 message response (+ optional job reference)
    alt Response contains assistant content
        UI-->>U: Render text/result blocks
    else Response references async job
        UI->>Q: Start polling GET /jobs/{jobId}
        loop until terminal
            Q->>API: GET /jobs/{jobId}
            API-->>Q: queued/running/succeeded/failed
            Q-->>UI: update status
        end
        UI->>API: GET conversation/messages or result resource
        API-->>UI: final assistant output
        UI-->>U: Render result cards/map/chart/report
    else Error
        API-->>UI: ApiError envelope
        UI-->>U: Show error + request id + retry
    end
```

**Explanation.** The frontend submits a message to the Phase 3 assistant endpoint. It renders immediate assistant content when returned. If backend returns a job reference, the UI polls job status (no SSE by default) and then fetches the resulting resource. Errors are shown explicitly; no fabricated output.

## 5.3 AI software engineering workspace (Deliverable 13)

### Scope

This workspace supports GeoVerse project artefacts that exist in approved contracts: project overview, datasets/analyses/reports, activity/audit (where permitted), and map/assistant outputs. It **does not** implement code generation or backend workflow execution.

### Legacy ReqForge workspace (existing)

The current codebase contains a ReqForge SRS/requirements/domain/rules/risks/database-design workspace. This is preserved but **not treated as GeoVerse Phase 3 contract**. Phase 5 records it as a legacy/parallel workspace pending product decision P-F01.

### Target GeoVerse engineering workspace layout

| Section | Content | Source |
|---|---|---|
| Project overview | name, description, status, members, recent activity | `/projects/{id}` |
| Data inputs | datasets, satellite search entry | dataset/satellite APIs |
| AI workspace | conversations, prompts/results | assistant APIs |
| Analysis outputs | analysis list/detail/result | analyses/jobs APIs |
| Reports/documents | report list/view/download | reports APIs |
| Map view | project map config/layers | map APIs |
| Activity | project audit events (if permitted) | audit endpoint (P-F02) |

### Architecture view (documentation-only)

For architecture diagrams/documents generated in future phases, the viewer renders backend-stored artefacts (markdown/PDF/JSON) by reference. No client-side codegen.

### Version history

Shown only where backend provides versions (e.g. report versions if present; ReqForge has document versions in legacy). GeoVerse v1 report contract is current-report oriented unless Phase 3 extension exists.

## 5.4 Safety/UX rules

- Label AI-generated content as AI-generated.
- Show timestamps and source references when available.
- Never present tool/model output as authoritative geospatial fact without provenance label.
- Disable actions the role cannot perform; handle 403/404 gracefully.
- Preserve user draft on send failure.
