# 06 — Geospatial Workspace & Visualization Architecture (Deliverables 12,14)

## 6.1 Geospatial research workspace (Deliverable 12)

### Contract-aligned capabilities (v1)

Available via Phase 3:
- Project map configuration: `GET/PUT /projects/{project_id}/map-config`.
- Map layers: `GET/POST /projects/{project_id}/map/layers`, `PATCH/DELETE /projects/{project_id}/map/layers/{layer_id}`.
- Datasets and previews/GeoJSON/download: `/projects/{project_id}/datasets`, `/datasets/{dataset_id}`, `/preview`, `/download`.
- Satellite search (synchronous provider call through backend): `POST /projects/{project_id}/satellite/search` (OP-09).
- Analysis outputs may produce map-relevant results (async via jobs).

Not in Phase 3 v1 contract (no invented UI data): live weather observations, rainfall feeds, flood/disaster alerts, environmental/air-quality/water/urban/ocean provider endpoints. These categories may appear only as **"No approved data source / not available in v1 contract"** placeholders or be hidden behind a feature-flagged extension after approval (P-07).

### Workspace layout

| Region | Purpose |
|---|---|
| Map canvas (main) | basemap + layers + features + AOI drawing |
| Left/top toolbar | search location, zoom, draw/select AOI, basemap, measure (if supported) |
| Layer panel | layer list, visibility, opacity, order, style summary, source badge |
| Feature/info panel | selected feature properties, coordinates, dataset/source metadata |
| Time/filter panel | time range filter where data supports it; otherwise disabled with explanation |
| Status bar | coordinates, zoom, CRS note, last updated timestamp, data source |

### Controls

- Search location: geocode/search input **only if backend/provider contract exists**; otherwise manual lat/lon/bbox entry.
- Coordinate display: live cursor lat/lon + selected feature coordinates.
- Zoom/navigation: +/- , fit bounds, reset north (2D), keyboard accessible.
- AOI: bbox draw/select for satellite search / analysis input; validate bounds client-side (UX) and server-side (authoritative).
- Layer visibility: toggle, opacity slider, reorder (persist via map config/layer patch where supported).
- Legend: symbology + data-kind/provenance labels.
- Feature info: safe property table (escaped), no HTML injection.

## 6.2 Data-kind and provenance rules (mandatory)

Every geospatial dataset/layer/result shown in UI must carry visible metadata when available:

| Field/label | Meaning |
|---|---|
| Source / provider | who produced it |
| Data kind | `observation` / `forecast` / `satellite_estimate` / `historical` / `prediction` / `simulated` / `user_uploaded` / `derived` |
| Timestamp / acquisition time | when observed/captured/generated |
| Ingested/updated time | when GeoVerse stored it |
| Coverage / AOI | spatial extent |
| Quality/uncertainty note | if provided |
| Licence/usage note | if required by provider |

UI rules:
- **Never** label forecast/prediction/simulation as observation or "live".
- **Never** fabricate missing values. Missing data => "Unavailable" / "No data" state.
- Show stale data with "Last updated" timestamp and stale indicator.
- Satellite search results are provider search results (catalogue metadata) — not ground truth.

## 6.3 Geospatial workspace flow (required diagram)

```mermaid
flowchart TD
    A[Open project map workspace] --> B[Load map-config + layers + datasets]
    B --> C{Data available?}
    C -- No --> D[Empty state: add dataset/layer]
    C -- Yes --> E[Render basemap + visible layers]
    E --> F[User action]
    F --> G[Search AOI / enter bbox]
    F --> H[Toggle layer / style]
    F --> I[Select feature]
    F --> J[Run satellite search]
    F --> K[Create analysis from context]
    G --> L[Validate bbox/inputs]
    L --> M[Call backend API]
    H --> M
    J --> M
    K --> M
    M --> N{Result}
    N -- success --> O[Update map/table/cards]
    N -- async job --> P[Show job status + poll]
    N -- provider unavailable --> Q[Show unavailable state\nno fabricated data]
    N -- error --> R[Show ApiError + retry]
    I --> S[Show feature info + provenance]
    O --> S
```

**Explanation.** The workspace loads server-owned map config/layers. User actions produce validated API calls. Results are rendered with provenance; async work becomes job-tracked; provider unavailability is explicit.

## 6.4 Map & chart visualization architecture (Deliverable 14)

### Map rendering

**Map library decision (evidence-based, PENDING HUMAN APPROVAL):** Existing GeoVerse-shaped frontend code already uses **MapLibre GL JS** (`frontend/src/components/maps/MapCanvas.tsx` imports `maplibre-gl`, `NavigationControl`, `ScaleControl`; `frontend/src/pages/MapWorkspacePage.tsx` composes `MapCanvas`). However, `frontend/package.json` does **not** declare `maplibre-gl`, and no human has approved this selection. **Default recommendation (not approved):** MapLibre GL JS for v1 map workspace because it matches existing code evidence and supports GeoJSON/vector rendering needs; Leaflet remains a fallback option if the team prefers simpler raster/GeoJSON-only scope. Do not install packages or implement until human approval (P-F05).

| Component | Responsibility |
|---|---|
| `MapCanvas` | map instance, basemap, viewport, resize handling (MapLibre-backed in existing prototype evidence) |
| `LayerRenderer` | renders GeoJSON/WMS/tile layers by type |
| `LayerPanel` | visibility/order/opacity controls |
| `Legend` | symbology and data-kind legend |
| `AoiTools` | bbox draw/select/edit |
| `FeatureInspector` | selected feature property table |
| `CoordinateReadout` | cursor/selected coords |

Rendering rules:
- Large GeoJSON: paginate/simplify server-side where possible; client warns before rendering very large payloads.
- Use stable layer ids from API as React keys.
- Map instance lifecycle isolated from React render loop (ref-based).
- Clean up listeners on unmount.

### Charts

- Recharts wrappers with shared theme.
- Used for analysis summaries, report metrics, dashboard counts.
- All charts need title, units, legend where relevant, empty/no-data state.
- No chart implies real-time unless data source/timestamp says so.

### Document/report viewer

- Report metadata header: title, status, generated time, source project, provenance.
- Body: sectioned text/tables/charts/maps as provided by contract.
- Download via authenticated endpoint.
- Safe rendering: escape text; sanitise rich content if ever supported.

## 6.5 Performance/accessibility notes for viz

- Lazy-load map/chart routes.
- Do not block main thread with huge synchronous GeoJSON parsing without warning.
- Provide table/summary alternative for key map insights (accessibility).
- Keyboard access for layer toggles/filters; map canvas has descriptive label and skip controls.
