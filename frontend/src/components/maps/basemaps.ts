import type { StyleSpecification } from 'maplibre-gl'

export interface BaseMapOption {
  id: string
  label: string
  description: string
  thumbnail: string
  style: StyleSpecification
}

const attribution =
  '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> © <a href="https://carto.com/attributions">CARTO</a>'

function rasterStyle(
  id: string,
  tiles: string[],
  attributionText: string,
  maxZoom = 19,
): StyleSpecification {
  return {
    version: 8,
    name: id,
    sources: {
      [id]: {
        type: 'raster',
        tiles,
        tileSize: 256,
        attribution: attributionText,
        maxzoom: maxZoom,
      },
    },
    layers: [
      {
        id: `${id}-base`,
        type: 'raster',
        source: id,
        minzoom: 0,
        maxzoom: 22,
      },
    ],
  }
}

export const baseMaps: BaseMapOption[] = [
  {
    id: 'light',
    label: 'Light',
    description: 'Minimal street basemap',
    thumbnail:
      'https://a.basemaps.cartocdn.com/light_all/3/5/5.png',
    style: rasterStyle(
      'carto-light',
      [
        'https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png',
        'https://b.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png',
        'https://c.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png',
      ],
      attribution,
      20,
    ),
  },
  {
    id: 'dark',
    label: 'Dark',
    description: 'Low-glare night basemap',
    thumbnail:
      'https://a.basemaps.cartocdn.com/dark_all/3/5/5.png',
    style: rasterStyle(
      'carto-dark',
      [
        'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://c.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
      ],
      attribution,
      20,
    ),
  },
  {
    id: 'satellite',
    label: 'Satellite',
    description: 'Global imagery mosaic',
    thumbnail:
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/3/5/5',
    style: rasterStyle(
      'esri-imagery',
      [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      'Imagery © Esri, Maxar, Earthstar Geographics',
      18,
    ),
  },
  {
    id: 'terrain',
    label: 'Terrain',
    description: 'Contours and hillshading',
    thumbnail: 'https://a.tile.opentopomap.org/3/5/5.png',
    style: rasterStyle(
      'opentopo',
      ['https://a.tile.opentopomap.org/{z}/{x}/{y}.png'],
      '© OpenTopoMap (CC-BY-SA) © OpenStreetMap',
      17,
    ),
  },
]

export const defaultBaseMapId = 'light'

export function getBaseMap(id: string): BaseMapOption {
  return baseMaps.find((b) => b.id === id) ?? baseMaps[0]
}
