import type { FeatureCollection, Geometry } from 'geojson'

/**
 * Sample geospatial data used for the interactive map demo.
 * Everything in this file is clearly marked as SAMPLE data in the UI —
 * it never represents real analytical output from the backend.
 */

type Props = Record<string, string | number>

function fc(features: { geometry: Geometry; properties: Props }[]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: features.map((f) => ({ type: 'Feature', ...f })),
  }
}

const polygon = (ring: [number, number][], properties: Props) => ({
  geometry: {
    type: 'Polygon' as const,
    coordinates: [ring.map(([lon, lat]) => [lon, lat])],
  },
  properties,
})

/* ---------------------------------- */
/* Districts (sample)                 */
/* ---------------------------------- */
export const districtsGeoJSON = fc([
  polygon(
    [
      [77.42, 12.02],
      [78.05, 11.94],
      [78.52, 12.31],
      [78.44, 12.86],
      [77.78, 12.94],
      [77.38, 12.52],
    ],
    { name: 'Dharmapuri', code: 'DP', area_km2: 412 },
  ),
  polygon(
    [
      [77.4, 12.62],
      [78.16, 12.58],
      [78.62, 13.06],
      [78.34, 13.5],
      [77.62, 13.44],
      [77.36, 13.02],
    ],
    { name: 'Krishnagiri', code: 'KG', area_km2: 366 },
  ),
  polygon(
    [
      [77.52, 11.44],
      [78.18, 11.38],
      [78.46, 11.72],
      [78.3, 12.14],
      [77.7, 12.2],
      [77.46, 11.86],
    ],
    { name: 'Salem', code: 'SL', area_km2: 271 },
  ),
  polygon(
    [
      [76.88, 11.32],
      [77.5, 11.28],
      [77.82, 11.6],
      [77.7, 12.06],
      [77.02, 12.1],
      [76.82, 11.72],
    ],
    { name: 'Erode', code: 'ER', area_km2: 298 },
  ),
  polygon(
    [
      [76.66, 10.42],
      [77.32, 10.34],
      [77.62, 10.7],
      [77.5, 11.16],
      [76.84, 11.2],
      [76.6, 10.84],
    ],
    { name: 'Coimbatore', code: 'CB', area_km2: 152 },
  ),
  polygon(
    [
      [76.42, 11.1],
      [76.94, 11.04],
      [77.16, 11.34],
      [77.02, 11.7],
      [76.5, 11.66],
      [76.36, 11.38],
    ],
    { name: 'Nilgiris', code: 'NG', area_km2: 184 },
  ),
  polygon(
    [
      [78.12, 10.66],
      [78.78, 10.6],
      [78.94, 10.98],
      [78.72, 11.38],
      [78.2, 11.42],
      [78.04, 11.02],
    ],
    { name: 'Tiruchirappalli', code: 'TC', area_km2: 244 },
  ),
  polygon(
    [
      [77.6, 9.76],
      [78.32, 9.7],
      [78.54, 10.08],
      [78.36, 10.48],
      [77.72, 10.52],
      [77.5, 10.12],
    ],
    { name: 'Madurai', code: 'MD', area_km2: 221 },
  ),
  polygon(
    [
      [79.92, 12.84],
      [80.34, 12.8],
      [80.4, 13.12],
      [80.2, 13.32],
      [79.94, 13.2],
      [79.86, 13.0],
    ],
    { name: 'Chennai', code: 'CH', area_km2: 426 },
  ),
])

/* ---------------------------------- */
/* Affected districts (sample result) */
/* ---------------------------------- */
const severityColor = (share: number) =>
  share >= 15 ? '#dc2626' : share >= 10 ? '#f59e0b' : '#facc15'

const affectedShares: Record<string, number> = {
  Dharmapuri: 18.4,
  Krishnagiri: 15.9,
  Erode: 12.1,
  Salem: 10.7,
  Nilgiris: 9.2,
  Coimbatore: 6.8,
  Tiruchirappalli: 4.4,
  Madurai: 3.1,
  Chennai: 2.2,
}

export const affectedDistrictsGeoJSON: FeatureCollection = {
  type: 'FeatureCollection',
  features: districtsGeoJSON.features.map((feature) => {
    const name = String(feature.properties?.name ?? '')
    const share = affectedShares[name] ?? 0
    const severity = share >= 15 ? 'High' : share >= 8 ? 'Moderate' : 'Low'
    return {
      ...feature,
      properties: {
        ...feature.properties,
        loss_share_pct: share,
        severity,
        fill: severityColor(share),
      },
    }
  }),
}

/* ---------------------------------- */
/* Rivers (sample)                    */
/* ---------------------------------- */
const line = (coords: [number, number][], properties: Props) => ({
  geometry: { type: 'LineString' as const, coordinates: coords },
  properties,
})

export const riversGeoJSON = fc([
  line(
    [
      [76.94, 11.96],
      [77.42, 11.62],
      [77.94, 11.24],
      [78.5, 10.98],
      [79.06, 10.7],
      [79.52, 10.44],
      [79.9, 10.16],
      [80.18, 9.96],
    ],
    { name: 'Kaveri', length_km: 765 },
  ),
  line(
    [
      [77.18, 10.44],
      [77.72, 10.12],
      [78.24, 9.9],
      [78.86, 9.7],
      [79.36, 9.56],
      [79.72, 9.5],
    ],
    { name: 'Vaigai', length_km: 251 },
  ),
  line(
    [
      [76.62, 11.6],
      [77.06, 11.36],
      [77.5, 11.14],
      [77.9, 11.02],
    ],
    { name: 'Bhavani', length_km: 214 },
  ),
  line(
    [
      [79.86, 13.4],
      [80.02, 13.2],
      [80.14, 13.04],
      [80.24, 12.94],
    ],
    { name: 'Cooum', length_km: 72 },
  ),
  line(
    [
      [77.6, 12.86],
      [78.16, 12.7],
      [78.72, 12.52],
      [79.24, 12.34],
      [79.74, 12.16],
      [80.1, 12.06],
    ],
    { name: 'Penna (upper)', length_km: 597 },
  ),
])

/* ---------------------------------- */
/* Hospitals (sample)                 */
/* ---------------------------------- */
const point = (lon: number, lat: number, properties: Props) => ({
  geometry: { type: 'Point' as const, coordinates: [lon, lat] },
  properties,
})

export const hospitalsGeoJSON = fc([
  point(80.27, 13.08, { name: 'Stanley Medical College', beds: 1200, type: 'Government' }),
  point(80.25, 13.06, { name: 'Rajiv Gandhi GH', beds: 3041, type: 'Government' }),
  point(80.19, 13.1, { name: 'Kasturba Hospital', beds: 450, type: 'Government' }),
  point(78.14, 11.66, { name: 'GH Salem', beds: 1100, type: 'Government' }),
  point(77.35, 11.02, { name: 'CMC Vellore', beds: 2750, type: 'Private' }),
  point(77.6, 10.79, { name: 'GH Coimbatore', beds: 980, type: 'Government' }),
  point(78.12, 9.93, { name: 'GH Madurai', beds: 860, type: 'Government' }),
  point(78.7, 10.93, { name: 'GH Tiruchirappalli', beds: 640, type: 'Government' }),
  point(79.38, 10.79, { name: 'GH Thanjavur', beds: 480, type: 'Government' }),
  point(77.0, 11.66, { name: 'GH Erode', beds: 520, type: 'Government' }),
  point(77.55, 12.52, { name: 'GH Dharmapuri', beds: 360, type: 'Government' }),
  point(78.46, 12.92, { name: 'GH Krishnagiri', beds: 290, type: 'Government' }),
])

/* ---------------------------------- */
/* NDVI sample grid (vector proxy)    */
/* ---------------------------------- */
export const ndviGridGeoJSON: FeatureCollection = (() => {
  const features: FeatureCollection['features'] = []
  const minLon = 77.2
  const maxLon = 79.4
  const minLat = 10.4
  const maxLat = 13.2
  const cols = 9
  const rows = 11
  const dx = (maxLon - minLon) / cols
  const dy = (maxLat - minLat) / rows

  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const x0 = minLon + i * dx
      const y0 = minLat + j * dy
      const noise =
        Math.sin(i * 1.7 + j * 0.9) * 0.5 + Math.cos(i * 0.6 - j * 1.3) * 0.5
      const ndvi = Math.round((0.62 + noise * 0.28) * 100) / 100
      features.push({
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [x0, y0],
              [x0 + dx, y0],
              [x0 + dx, y0 + dy],
              [x0, y0 + dy],
              [x0, y0],
            ],
          ],
        },
        properties: { ndvi, cell: `${i}-${j}` },
      })
    }
  }
  return { type: 'FeatureCollection', features }
})()

/* ---------------------------------- */
/* Layer catalog                      */
/* ---------------------------------- */
export type DemoLayerId =
  | 'districts'
  | 'affected'
  | 'rivers'
  | 'hospitals'
  | 'ndvi'

export interface DemoLayerMeta {
  id: DemoLayerId
  name: string
  type: 'fill' | 'line' | 'circle' | 'fill-extrusion'
  geometry: string
  color: string
  sample: true
}

export const demoLayers: DemoLayerMeta[] = [
  { id: 'districts', name: 'District boundaries', type: 'fill', geometry: 'Polygon', color: '#2f6fed', sample: true },
  { id: 'affected', name: 'Affected districts (result)', type: 'fill', geometry: 'Polygon', color: '#dc2626', sample: true },
  { id: 'rivers', name: 'Major rivers', type: 'line', geometry: 'LineString', color: '#38bdf8', sample: true },
  { id: 'hospitals', name: 'Public hospitals', type: 'circle', geometry: 'Point', color: '#f43f5e', sample: true },
  { id: 'ndvi', name: 'NDVI sample grid', type: 'fill', geometry: 'Polygon', color: '#22c55e', sample: true },
]

export const demoGeoJSON: Record<DemoLayerId, FeatureCollection> = {
  districts: districtsGeoJSON,
  affected: affectedDistrictsGeoJSON,
  rivers: riversGeoJSON,
  hospitals: hospitalsGeoJSON,
  ndvi: ndviGridGeoJSON,
}
