# Phase 1 — Geospatial Research Capabilities (Reconstructed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

## 1. Capabilities (reconstructed from Phase 3/4/5)
- Upload and manage geospatial datasets (vector/raster) with CRS and field metadata.
- Preview dataset metadata and fields.
- Download datasets and outputs.
- Map configuration and layer management per project.
- Satellite scene search by area of interest, mission, cloud cover, date range.
- Spectral index computation (satellite index) as an analysis.
- Result visualisation on map and in charts/tables.
- Export reports.

## 2. Geospatial integrity rules (from Phase 4 §6.2)
- Observations, forecasts, satellite estimates, historical data, predictions, and simulations are distinct, labelled types.
- Missing provider data is an explicit unavailable state, never invented values.
- No fabricated geospatial facts.

## 3. What is NOT in v1 contract
- Weather, rainfall, flood, disaster, environmental, air-quality, water, urban, coastal providers: no endpoints, no DTOs. Adapter templates only (Phase 4 §6.5, P-07).
- Map library choice pending (MapLibre vs Leaflet, P-F05).

## 4. Assumptions
- [ASSUMPTION] Supported file formats include those implied by frontend dataset types (GeoJSON, Shapefile zip, GeoTIFF, CSV). Original Phase 1 format list is missing.