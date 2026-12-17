# 06 — Geospatial, External Provider & Ingestion Architecture (Deliverables 10–12; brief §6)

## 6.1 What is actually contracted in v1 (and what is not)

**Contracted:** dataset geospatial metadata/preview (D1–D11), map config/layers (M1–M3), satellite catalogue search + scene metadata (S1–S3, OP-09), satellite-index analysis (N2 kind `satellite_index`, OP-06), email delivery (async jobs). **Not contracted (no endpoints/DTOs in Phase 3):** live weather, rainfall gauges, flood/disaster feeds, environmental sensors, historical-geographic datasets as a queryable library. These are designed below as an **adapter pattern ready to adopt once requirements + licensed providers are approved (`P-07`)** — Phase 4 invents no endpoints, fields, provider names, prices, or freshness figures for them.

## 6.2 Data-integrity rules (non-negotiable, brief §6)

1. **Never fabricate** live rainfall, flood, weather or any observation. Missing/unlicensed/downstream-failed data = explicit `unavailable` state with reason — never interpolated, extrapolated, or "typical" values presented as data.
2. **Never present forecasts as observations.** Every external value carries `data_kind ∈ {observation, forecast, satellite_estimate, historical, prediction, simulated}` plus `source`, `observed_at | forecast_for | valid_at`, spatial coverage/CRS, and quality metadata (e.g. cloud cover, resolution, provider quality flags) where the provider supplies them; unknown quality is stated as unknown.
3. **Never assume public/commercial rights.** A provider adapter goes live only after licence/access verification recorded in its ADR (`P-07`): permitted use (incl. commercial), attribution string (preserved verbatim in responses/reports where required), redistribution limits, rate ceilings. Attribution fields are part of the normalised DTO, not free text.
4. **Distinguish mock/simulated from real.** Any demo/sample data is labelled `simulated` end-to-end (the Phase 3 mock's sample disclaimer is a mock artefact, §4.6 there) and can never flow into a real analysis result unlabelled.

## 6.3 Diagram 5 — Geospatial data processing workflow

```mermaid
flowchart TD
    UP[Dataset upload D3→D5] --> SN[Sniff format<br/>zip inspected for .shp · checksum]
    SN --> PR[Processing worker<br/>extract crs/bbox/geometry/fields<br/>feature count · preview rows]
    PR -->|ok| RDY[(Dataset ready<br/>metadata RO · PostGIS geometry if schema requires)]
    PR -->|corrupt / no CRS / bad zip| FAIL[Dataset failed<br/>user-safe error]
    SRCH[Scene search S1<br/>bbox+dates+mission+cloud] --> VAL{Validate<br/>bbox order/range · dates · cloud 0-100}
    VAL -->|invalid| E422[422 field details]
    VAL --> ADAPT[Satellite adapter<br/>timeout · breaker · normalise<br/>provenance attached]
    ADAPT -->|provider down| E502[502 PROVIDER_ERROR<br/>never leak payload/keys]
    ADAPT --> SNAP[(SceneSearch snapshot<br/>TTL ~1h contract default)]
    SNAP --> IDX[Analysis satellite_index N2<br/>raster worker · outputs as files]
    FUTURE[Future providers<br/>weather/rainfall/flood/env/historical] -. same adapter pattern, P-07 .-> ADAPT2[Adapter template §6.5]
```

**Explanation.** Uploaded data flows through one processing seam (OP-01); external catalogue data flows through adapters and is *never* stored as owned truth in v1 (Phase 3 resource table: `SatelliteScene` is a read model; only the search snapshot is retained, TTL-bound). Satellite *computation* is an Analysis, so its outputs inherit job/provenance/download rules.

## 6.4 Diagram 6 — External provider integration

```mermaid
flowchart LR
    SVC[Service / worker] --> IF{{Provider interface<br/>search · getScene · fetchObservation...}}
    IF --> AD[Adapter implementation<br/>config base-URL + key · licence record]
    AD -->|HTTPS, timeout, breaker| PROV[(External provider<br/>TBD P-06/P-07)]
    PROV --> NORM[Normaliser<br/>DTO + provenance + data_kind<br/>schema-validate response]
    NORM -->|invalid payload| DROP[502/503 mapped<br/>metric + alert · no partial data]
    NORM --> SVC
    AD -. retries with backoff, idempotent reads only .-> PROV
    SVC -. cache-aside Redis where safe §07.3 .-> RC[(Redis)]
```

**Explanation.** Services depend on interfaces; adapters own keys, base URLs, pagination quirks and **response schema validation** (Phase 3 API10: provider output is untrusted). Timeouts and circuit breaking are adapter-level defaults tuned per provider (`P-06`); retries apply only to idempotent reads with exponential backoff + jitter (§07.2). Failures degrade to mapped `502 PROVIDER_ERROR` / `504` (Phase 3 catalogue) — the API never serves stale provider data as if fresh: cached entries carry `fetched_at` and TTLs (§07.3), and stale-if-error is **off** for observation-type data (freshness honesty, §6.2).

## 6.5 Provider-adapter template (for `P-07` approvals — weather/rainfall/disaster/environment/historical)

Each future adapter must supply, before any endpoint is proposed: (1) licence & access verification record + attribution; (2) normalised DTO mapped to the six `data_kind` values with `source/observed|forecast_at/coverage/quality` always populated or explicitly `unknown`; (3) coordinate/CRS validation (§6.6); (4) timeout/retry/breaker parameters and rate-ceiling respect; (5) ingestion mode — on-demand read vs scheduled pull (scheduled only where the licence permits and a requirement exists; results land as provenance-labelled datasets/jobs, §6.7); (6) failure UX (unavailable ≠ zero). Until then these providers have **no** routes, tables, or configuration.

## 6.6 Coordinate & geometry validation (applies to v1 contracts now)

- Wire order `[lon, lat]`; bbox `[minLon,minLat,maxLon,maxLat]` with `min<max`, lon ∈ [-180, 180], lat ∈ [-90, 90] (Phase 3 §7.1) → 422 field details.
- CRS: EPSG/OGC strings pattern-validated; dataset CRS is *extracted by processing* (RO), never client-asserted. Unresolvable CRS → processing `failed`.
- Geometry handling (workers): format sniffing, zip-shapefile inspection, geometry-type/feature-count/bbox extraction; large/raster work in background workers with caps; geometry stored/queried via PostGIS **where the ratified Phase 2 schema includes geometry columns** (§07.4) — Phase 4 does not invent geometry columns into the schema.
- Transformations: only via established libraries/adapters in workers (Phase 6 picks from repo evidence/`P-06`); API layer validates ranges, never silently reprojects.

## 6.7 Ingestion & processing architecture (Deliverable 12)

| Path | Trigger | Processing | Storage |
|---|---|---|---|
| Uploaded dataset | D5 complete (202) | async extraction job | file outside web root + metadata row |
| Satellite search | S1 POST (sync, provider-bound) | adapter normalise → snapshot w/ TTL | Redis/DB snapshot (`expires_at`), scenes not owned |
| Satellite index | N2 create (202) | raster job vs provider scenes | output files under Analysis |
| Email | domain events | email queue jobs | provider send receipts as job detail only |
| Future scheduled feeds | **only if `P-07`** approves requirement+licence | ingestion queue, dedupe by (source, external_id, observed_at), provenance set | datasets with `data_kind` + source |
| Retention/expiry | sweeper jobs | scene snapshots, expired uploads, idempotency keys, soft-deleted purge windows | deletes per OP-03/U-05 rules when ruled |

Freshness tracking: every externally-sourced record/snapshot carries `fetched_at`; responses/reports expose it where the contract has a field, and internal read models always retain it. No freshness *figures* are asserted here — TTLs are contract defaults (snapshot ~1 h) or `P-06/P-07` provider decisions.

## 6.8 Spatial queries

v1 contract surface is intentionally thin (bbox-validated search, dataset bbox/coverage, preview). Implementation: PostGIS GiST indexes on ratified geometry columns + bbox operators only through repository spatial methods with bound parameters (§07.4). Richer spatial querying (within-distance, intersection against stored geometries) requires the ratified schema + approved endpoints — **not** added by Phase 4.
