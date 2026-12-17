# Phase 2 — PostGIS Spatial Data Design (Reconstructed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

## 1. Position
No ratified GeoVerse schema exists in-repo. Geometry columns are asserted only as **candidates** pending schema ratification (P-01, ADR-B-03). Phase 4 refuses to invent geometry columns.

## 2. Candidate spatial uses (reconstructed)
- Dataset bounding box / coverage (BC-C).
- Project centre + zoom + bounds (BC-B).
- Satellite search area of interest (AOI) (BC-G).
- Analysis result geometries (FeatureRow) if the ratified schema includes them (BC-E).
- Layer styling references.

## 3. Design rules (Phase 4 §6)
- `postgis` extension enabled via migration.
- Spatial columns/indexes (`USING GIST`) only where the ratified schema defines geometry.
- Spatial queries as bound-parameter raw SQL confined to `repositories/spatial/*`.
- `ST_EnvIntersects`/bbox predicates mirror wire validation.
- No fabricated geospatial facts; provenance on external values.

## 4. Candidate indexes
- GiST index on geometry columns (if ratified).
- Btree on (project_id, created_at) for project-scoped spatial reads.

## 5. Assumptions
- [ASSUMPTION] Which entities actually store geometry is not defined by any source and requires Phase 2 ratification.