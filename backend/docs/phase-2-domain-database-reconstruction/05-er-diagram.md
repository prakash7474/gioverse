# Phase 2 — ER Diagram (Reconstructed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

## 1. Note
This diagram is a **proposed** reconstruction. No ratified schema exists in-repo. Geometry columns are shown only as optional/nullable placeholders; spatial columns require schema ratification (P-01, ADR-B-03).

## 2. Mermaid ER diagram

```mermaid
erDiagram
    USER ||--o{ PROJECT : owns
    USER ||--o{ PROJECT_MEMBER : membership
    PROJECT ||--o{ PROJECT_MEMBER : has
    PROJECT ||--o{ DATASET : contains
    PROJECT ||--o{ ANALYSIS : contains
    PROJECT ||--o{ REPORT : contains
    PROJECT ||--o{ CONVERSATION : contains
    PROJECT ||--|| MAP_CONFIGURATION : has
    PROJECT ||--o{ LAYER : has
    PROJECT ||--o{ NOTIFICATION : scoped
    USER ||--o{ NOTIFICATION : receives
    DATASET ||--o{ DATASET_FIELD : has
    DATASET ||--o{ LAYER : referenced_by
    CONVERSATION ||--o{ CHAT_MESSAGE : contains
    CHAT_MESSAGE ||--o| WORKFLOW : proposes
    WORKFLOW ||--o{ WORKFLOW_STEP : contains
    ANALYSIS ||--o{ JOB : tracked_by
    ANALYSIS ||--o{ FEATURE_ROW : produces
    ANALYSIS ||--o{ OUTPUT_FILE : produces
    ANALYSIS ||--o| REPORT : generates
    USER ||--o{ SESSION : has
    USER ||--o{ AUDIT_EVENT : acts
```

## 3. Assumptions
- [ASSUMPTION] Cardinalities are reconstructed from Phase 3 resource relationships.
- [ASSUMPTION] No geometry columns are asserted; spatial design is in `07-postgis-spatial-design.md`.