import { useEffect, useRef, type ReactNode } from 'react'
import {
  Map as MapLibreMap,
  NavigationControl,
  ScaleControl,
  type LngLatLike,
  type MapLayerMouseEvent,
} from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { demoGeoJSON, demoLayers, type DemoLayerId } from '@/data/demoLayers'
import { getBaseMap } from './basemaps'

export interface MapLayerVisibility {
  id: DemoLayerId
  visible: boolean
  opacity: number
}

export interface SelectedFeature {
  layerId: DemoLayerId
  layerName: string
  properties: Record<string, string | number>
  lngLat: [number, number]
}

interface MapCanvasProps {
  center?: [number, number]
  zoom?: number
  baseMapId: string
  layers: MapLayerVisibility[]
  bounds?: [number, number, number, number] | null
  interactive?: boolean
  onFeatureSelect?: (feature: SelectedFeature | null) => void
  onViewportChange?: (center: [number, number], zoom: number) => void
  onCursorMove?: (position: [number, number] | null) => void
  children?: ReactNode
  className?: string
}

const SOURCE_ID = (id: DemoLayerId) => `demo-${id}`

const promoteIdFor: Record<DemoLayerId, string> = {
  districts: 'name',
  affected: 'name',
  rivers: 'name',
  hospitals: 'name',
  ndvi: 'cell',
}

const layerNameFor = (id: DemoLayerId) =>
  demoLayers.find((l) => l.id === id)?.name ?? id

export function MapCanvas({
  center = [78.2, 11.1],
  zoom = 6.4,
  baseMapId,
  layers,
  bounds = null,
  interactive = true,
  onFeatureSelect,
  onViewportChange,
  onCursorMove,
  children,
  className = '',
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const selectedRef = useRef<{ sourceId: string; id: string | number } | null>(null)

  const callbacksRef = useRef({ onFeatureSelect, onViewportChange, onCursorMove })
  callbacksRef.current = { onFeatureSelect, onViewportChange, onCursorMove }
  const layersRef = useRef(layers)
  layersRef.current = layers

  const clearSelection = () => {
    const map = mapRef.current
    const selected = selectedRef.current
    if (map && selected) {
      map.setFeatureState(
        { source: selected.sourceId, id: selected.id },
        { selected: false },
      )
    }
    selectedRef.current = null
  }

  const applyLayerStates = () => {
    const map = mapRef.current
    if (!map) return

    for (const meta of demoLayers) {
      const state =
        layersRef.current.find((s) => s.id === meta.id) ?? {
          id: meta.id,
          visible: false,
          opacity: 1,
        }
      const sourceId = SOURCE_ID(state.id)

      for (const target of layerTargets(state.id)) {
        if (!map.getLayer(target)) continue
        map.setLayoutProperty(target, 'visibility', state.visible ? 'visible' : 'none')

        if (target.endsWith('-fill')) {
          map.setPaintProperty(target, 'fill-opacity', state.opacity * (state.id === 'ndvi' ? 0.85 : 0.4))
        } else if (target.endsWith('-line')) {
          map.setPaintProperty(
            target,
            'line-opacity',
            state.id === 'rivers' ? state.opacity : state.opacity * 0.9,
          )
        } else if (target.endsWith('-point')) {
          map.setPaintProperty(target, 'circle-opacity', state.opacity)
          map.setPaintProperty(target, 'circle-stroke-opacity', state.opacity)
        }
      }

      if (!state.visible && selectedRef.current?.sourceId === sourceId) {
        clearSelection()
      }
    }
  }

  const addDemoSources = () => {
    const map = mapRef.current
    if (!map) return

    for (const meta of demoLayers) {
      const sourceId = SOURCE_ID(meta.id)
      if (!map.getSource(sourceId)) {
        map.addSource(sourceId, {
          type: 'geojson',
          data: demoGeoJSON[meta.id],
          promoteId: promoteIdFor[meta.id],
        })
      }

      const fillPaint: Record<string, unknown> =
        meta.id === 'affected'
          ? {
              'fill-color': [
                'match',
                ['get', 'severity'],
                'High',
                '#dc2626',
                'Moderate',
                '#f59e0b',
                '#facc15',
              ],
              'fill-opacity': 0.4,
            }
          : meta.id === 'ndvi'
            ? {
                'fill-color': [
                  'interpolate',
                  ['linear'],
                  ['get', 'ndvi'],
                  0.2,
                  '#ef4444',
                  0.45,
                  '#f59e0b',
                  0.65,
                  '#facc15',
                  0.9,
                  '#22c55e',
                ],
                'fill-opacity': 0.85,
              }
            : {
                'fill-color': '#2f6fed',
                'fill-opacity': 0.4,
              }

      if (meta.type === 'fill') {
        if (!map.getLayer(`${sourceId}-fill`)) {
          map.addLayer({
            id: `${sourceId}-fill`,
            type: 'fill',
            source: sourceId,
            paint: fillPaint as never,
          })
        }
        if (!map.getLayer(`${sourceId}-outline`)) {
          map.addLayer({
            id: `${sourceId}-outline`,
            type: 'line',
            source: sourceId,
            paint: {
              'line-color': meta.id === 'ndvi' ? '#ffffff' : meta.color,
              'line-width': meta.id === 'ndvi' ? 0.5 : 1.2,
              'line-opacity': 0.85,
            },
          })
        }
        if (!map.getLayer(`${sourceId}-highlight`)) {
          map.addLayer({
            id: `${sourceId}-highlight`,
            type: 'line',
            source: sourceId,
            paint: {
              'line-color': '#ffffff',
              'line-width': 3,
              'line-opacity': ['case', ['boolean', ['feature-state', 'selected'], false], 1, 0],
            },
          })
        }
      } else if (meta.type === 'line') {
        if (!map.getLayer(`${sourceId}-line`)) {
          map.addLayer({
            id: `${sourceId}-line`,
            type: 'line',
            source: sourceId,
            paint: {
              'line-color': meta.color,
              'line-width': 2.2,
              'line-opacity': 0.9,
            },
          })
        }
        if (!map.getLayer(`${sourceId}-highlight`)) {
          map.addLayer({
            id: `${sourceId}-highlight`,
            type: 'line',
            source: sourceId,
            paint: {
              'line-color': '#ffffff',
              'line-width': 4,
              'line-opacity': ['case', ['boolean', ['feature-state', 'selected'], false], 1, 0],
            },
          })
        }
      } else if (meta.type === 'circle') {
        if (!map.getLayer(`${sourceId}-point`)) {
          map.addLayer({
            id: `${sourceId}-point`,
            type: 'circle',
            source: sourceId,
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 4, 11, 7],
              'circle-color': meta.color,
              'circle-stroke-width': 1.5,
              'circle-stroke-color': '#ffffff',
              'circle-opacity': 0.95,
            },
          })
        }
        if (!map.getLayer(`${sourceId}-highlight`)) {
          map.addLayer({
            id: `${sourceId}-highlight`,
            type: 'circle',
            source: sourceId,
            paint: {
              'circle-radius': 11,
              'circle-color': 'transparent',
              'circle-stroke-width': 2.5,
              'circle-stroke-color': '#ffffff',
              'circle-stroke-opacity': ['case', ['boolean', ['feature-state', 'selected'], false], 1, 0],
            },
          })
        }
      }
    }

    applyLayerStates()
  }

  useEffect(() => {
    if (!containerRef.current) return

    const map = new MapLibreMap({
      container: containerRef.current,
      style: getBaseMap(baseMapId).style,
      center: center as LngLatLike,
      zoom,
      attributionControl: { compact: true },
      interactive,
      logoPosition: 'bottom-right',
      maxZoom: 18,
    })

    mapRef.current = map
    map.addControl(new NavigationControl({ showCompass: true, visualizePitch: true }), 'bottom-right')
    map.addControl(new ScaleControl({ maxWidth: 120, unit: 'metric' }), 'bottom-left')
    map.on('style.load', addDemoSources)

    map.on('click', (e: MapLayerMouseEvent) => {
      const queryLayerIds = layersRef.current
        .filter((s) => s.visible)
        .flatMap((s) => layerTargets(s.id))
        .filter((id) => !id.endsWith('-highlight'))
        .filter((id) => map.getLayer(id))

      if (queryLayerIds.length === 0) {
        clearSelection()
        callbacksRef.current.onFeatureSelect?.(null)
        return
      }

      const hits = map.queryRenderedFeatures(e.point, { layers: queryLayerIds })
      const hit = hits[0]
      if (!hit) {
        clearSelection()
        callbacksRef.current.onFeatureSelect?.(null)
        return
      }

      clearSelection()
      const sourceId = hit.source
      const featureId = hit.id
      if (featureId !== undefined) {
        map.setFeatureState({ source: sourceId, id: featureId }, { selected: true })
        selectedRef.current = { sourceId, id: featureId }
      }

      callbacksRef.current.onFeatureSelect?.({
        layerId: hit.source.replace('demo-', '') as DemoLayerId,
        layerName: layerNameFor(hit.source.replace('demo-', '') as DemoLayerId),
        properties: (hit.properties ?? {}) as Record<string, string | number>,
        lngLat: [e.lngLat.lng, e.lngLat.lat],
      })
    })

    map.on('mousemove', () => {
      map.getCanvas().style.cursor = 'pointer'
    })

    map.on('mouseout', () => {
      map.getCanvas().style.cursor = ''
    })

    map.on('mousemove', (e) => {
      callbacksRef.current.onCursorMove?.([e.lngLat.lng, e.lngLat.lat])
    })
    map.on('mouseout', () => callbacksRef.current.onCursorMove?.(null))

    map.on('moveend', () => {
      const c = map.getCenter()
      callbacksRef.current.onViewportChange?.([c.lng, c.lat], map.getZoom())
    })

    return () => {
      clearSelection()
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    map.setStyle(getBaseMap(baseMapId).style)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseMapId])

  useEffect(() => {
    applyLayerStates()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layers])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !bounds) return
    map.fitBounds(
      [
        [bounds[0], bounds[1]],
        [bounds[2], bounds[3]],
      ],
      { padding: 64, duration: 700, maxZoom: 12 },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bounds])

  return (
    <div className={`relative h-full w-full overflow-hidden ${className}`}>
      <div ref={containerRef} className="absolute inset-0" />
      {children}
    </div>
  )
}

function layerTargets(id: DemoLayerId): string[] {
  const sourceId = SOURCE_ID(id)
  const meta = demoLayers.find((l) => l.id === id)
  if (meta?.type === 'fill') {
    return [`${sourceId}-fill`, `${sourceId}-outline`, `${sourceId}-highlight`]
  }
  if (meta?.type === 'line') {
    return [`${sourceId}-line`, `${sourceId}-highlight`]
  }
  return [`${sourceId}-point`, `${sourceId}-highlight`]
}
