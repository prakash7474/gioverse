import type { DatasetFormat, DatasetKind } from '@/types'

const KIND_LABELS: Record<DatasetKind, string> = {
  vector: 'Vector layer',
  raster: 'Raster dataset',
  tabular: 'Tabular coordinates',
  track: 'GPS track',
  image: 'Georeferenced image',
}

export const kindLabel = (kind: DatasetKind) => KIND_LABELS[kind]

export const formatLabel = (format: DatasetFormat) => format.toUpperCase()

export function formatTone(
  format: DatasetFormat,
): 'accent' | 'warning' | 'violet' | 'neutral' {
  switch (format) {
    case 'geotiff':
    case 'jpeg':
    case 'png':
      return 'violet'
    case 'csv':
      return 'warning'
    case 'shapefile':
    case 'zip':
    case 'geojson':
    case 'gpkg':
    case 'kml':
      return 'accent'
    default:
      return 'neutral'
  }
}
