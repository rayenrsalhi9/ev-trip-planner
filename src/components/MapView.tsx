import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { mainPlaces } from '../lib/places'
import { formatKm } from '../lib/format'
import type { TripCheckResult } from '../lib/battery'
import type { CorridorStation, Locality, Place, PlannedTrip } from '../lib/types'

interface MapViewProps {
  places: Place[]
  localities: Locality[]
  planned: PlannedTrip | null
  result: TripCheckResult | null
  activeStationId: string | null
  stationActivation: number
  onStationSelect: (id: string) => void
}

const ACTION = '#007afc'
const INK = '#0e1012'
const BODY = '#333943'
const WARNING_TEXT = '#8a4b00'
const WHITE = '#ffffff'
const BORDER = '#d5dae2'
const SHADOW = '0px 2px 6px 0px rgba(95, 126, 155, 0.2)'
const MARKER_SHADOW = '0px 2px 6px 0px rgba(95, 126, 155, 0.35)'

const PLUG_SVG =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#007afc" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3v5M15 3v5M7 8h10v3a5 5 0 0 1-10 0V8zM12 16v5"/></svg>'

function cityLabelIcon(place: Place): L.DivIcon {
  const label = document.createElement('span')
  Object.assign(label.style, {
    display: 'inline-block',
    transform: 'translate(-50%, -50%)',
    background: WHITE,
    border: `1px solid ${BORDER}`,
    borderRadius: '6px',
    padding: '2px 8px',
    color: INK,
    fontSize: '12px',
    fontWeight: '500',
    lineHeight: '1.4',
    whiteSpace: 'nowrap',
    boxShadow: SHADOW,
  })
  label.textContent = place.name
  return L.divIcon({ className: '', html: label, iconSize: [0, 0] })
}

function cityDotIcon(): L.DivIcon {
  const dot = document.createElement('span')
  Object.assign(dot.style, {
    display: 'block',
    width: '6px',
    height: '6px',
    transform: 'translate(-50%, -50%)',
    borderRadius: '50%',
    background: ACTION,
    border: `1px solid ${WHITE}`,
  })
  return L.divIcon({ className: '', html: dot, iconSize: [0, 0] })
}

function tooltipContent(place: Place): HTMLElement {
  const label = document.createElement('span')
  label.textContent = `${place.name} — ${place.nameAr}`
  return label
}

function endpointIcon(letter: string, label: string, background: string): L.DivIcon {
  const wrapper = document.createElement('span')
  Object.assign(wrapper.style, {
    position: 'relative',
    display: 'block',
    width: '28px',
    height: '28px',
  })

  const badge = document.createElement('span')
  Object.assign(badge.style, {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '28px',
    height: '28px',
    boxSizing: 'border-box',
    borderRadius: '8px',
    background,
    border: `2px solid ${WHITE}`,
    color: WHITE,
    fontSize: '13px',
    fontWeight: '500',
    lineHeight: '1',
    boxShadow: MARKER_SHADOW,
  })
  badge.textContent = letter

  const caption = document.createElement('span')
  Object.assign(caption.style, {
    position: 'absolute',
    left: '34px',
    top: '50%',
    transform: 'translateY(-50%)',
    background: WHITE,
    border: `1px solid ${BORDER}`,
    borderRadius: '6px',
    padding: '2px 8px',
    color: INK,
    fontSize: '12px',
    fontWeight: '500',
    lineHeight: '1.4',
    whiteSpace: 'nowrap',
    boxShadow: SHADOW,
  })
  caption.textContent = label

  wrapper.append(badge, caption)
  return L.divIcon({
    className: '',
    html: wrapper,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  })
}

function stationIcon(stopIndex: number | undefined): L.DivIcon {
  const recommended = stopIndex !== undefined
  const el = document.createElement('span')
  Object.assign(el.style, {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '28px',
    height: '28px',
    boxSizing: 'border-box',
    borderRadius: '8px',
    background: recommended ? WARNING_TEXT : WHITE,
    border: `2px solid ${recommended ? WARNING_TEXT : ACTION}`,
    color: recommended ? WHITE : ACTION,
    fontSize: '12px',
    fontWeight: '500',
    lineHeight: '1',
    boxShadow: MARKER_SHADOW,
  })
  if (recommended) {
    el.textContent = String(stopIndex + 1)
  } else {
    el.innerHTML = PLUG_SVG
  }
  return L.divIcon({
    className: '',
    html: el,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  })
}

function stationPopup(
  station: CorridorStation,
  stopIndex: number | undefined,
): HTMLElement {
  const root = document.createElement('div')
  Object.assign(root.style, { display: 'flex', flexDirection: 'column', gap: '2px' })

  const name = document.createElement('strong')
  Object.assign(name.style, { color: INK, fontSize: '14px' })
  name.textContent = station.name

  const power = document.createElement('span')
  Object.assign(power.style, { color: BODY })
  power.textContent = `${station.powerKw} kW`

  const progress = document.createElement('span')
  Object.assign(progress.style, { color: BODY })
  progress.textContent = `${formatKm(station.progressKm)} du départ`

  root.append(name, power, progress)

  if (stopIndex !== undefined) {
    const recommended = document.createElement('span')
    Object.assign(recommended.style, {
      color: WARNING_TEXT,
      fontWeight: '600',
      marginTop: '4px',
    })
    recommended.textContent = `Arrêt conseillé n°${stopIndex + 1}`
    root.append(recommended)
  }

  return root
}

export default function MapView({
  places,
  localities,
  planned,
  result,
  activeStationId,
  stationActivation,
  onStationSelect,
}: MapViewProps) {
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const cityLayerRef = useRef<L.LayerGroup | null>(null)
  const routeLayerRef = useRef<L.LayerGroup | null>(null)
  const startEndLayerRef = useRef<L.LayerGroup | null>(null)
  const stationsLayerRef = useRef<L.LayerGroup | null>(null)
  const markersByIdRef = useRef<Map<string, L.Marker>>(new Map())
  const plannedRef = useRef<PlannedTrip | null>(null)
  const onStationSelectRef = useRef(onStationSelect)

  useEffect(() => {
    onStationSelectRef.current = onStationSelect
  }, [onStationSelect])

  useEffect(() => {
    if (!mapRef.current) return

    const map = L.map(mapRef.current, {
      zoomControl: true,
      scrollWheelZoom: true,
    }).setView([34.0, 9.5], 7)

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map)
    L.control.scale().addTo(map)

    mapInstanceRef.current = map
    cityLayerRef.current = L.layerGroup().addTo(map)
    routeLayerRef.current = L.layerGroup().addTo(map)
    startEndLayerRef.current = L.layerGroup().addTo(map)
    stationsLayerRef.current = L.layerGroup().addTo(map)

    return () => {
      map.remove()
      mapInstanceRef.current = null
      cityLayerRef.current = null
      routeLayerRef.current = null
      startEndLayerRef.current = null
      stationsLayerRef.current = null
      markersByIdRef.current = new Map()
      plannedRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapInstanceRef.current
    const cityLayer = cityLayerRef.current
    if (!map || !cityLayer) return

    const canvas = L.canvas()

    const renderCities = () => {
      cityLayer.clearLayers()
      const zoom = map.getZoom()

      if (zoom < 9) {
        for (const place of mainPlaces(places)) {
          L.marker([place.lat, place.lng], {
            icon: cityLabelIcon(place),
            keyboard: false,
          }).addTo(cityLayer)
        }
        return
      }

      for (const place of places) {
        L.marker([place.lat, place.lng], {
          icon: cityDotIcon(),
          keyboard: false,
        })
          .bindTooltip(tooltipContent(place))
          .addTo(cityLayer)
      }

      if (zoom >= 12) {
        for (const locality of localities) {
          L.circleMarker([locality.lat, locality.lng], {
            renderer: canvas,
            radius: 2.5,
            color: '#a0aaba',
            weight: 1,
            fillOpacity: 0.6,
          }).addTo(cityLayer)
        }
      }
    }

    renderCities()
    map.on('zoomend', renderCities)

    return () => {
      map.off('zoomend', renderCities)
      cityLayer.clearLayers()
    }
  }, [places, localities])

  useEffect(() => {
    const map = mapInstanceRef.current
    const routeLayer = routeLayerRef.current
    const startEndLayer = startEndLayerRef.current
    const stationsLayer = stationsLayerRef.current
    if (!map || !routeLayer || !startEndLayer || !stationsLayer) return

    routeLayer.clearLayers()
    startEndLayer.clearLayers()
    stationsLayer.clearLayers()
    markersByIdRef.current = new Map()
    map.closePopup()
    plannedRef.current = planned

    if (!planned) return

    const geometry = planned.route.geometry.map(
      (point): L.LatLngTuple => [point.lat, point.lng],
    )

    L.polyline(geometry, { color: ACTION, weight: 5, opacity: 0.9 }).addTo(
      routeLayer,
    )

    L.marker([planned.from.lat, planned.from.lng], {
      icon: endpointIcon('A', 'Départ', ACTION),
      title: 'Départ',
      keyboard: false,
    }).addTo(startEndLayer)

    L.marker([planned.to.lat, planned.to.lng], {
      icon: endpointIcon('B', 'Destination', INK),
      title: 'Destination',
      keyboard: false,
    }).addTo(startEndLayer)

    for (const station of planned.corridor) {
      const marker = L.marker([station.lat, station.lng], {
        icon: stationIcon(undefined),
        title: station.name,
      })
        .bindPopup(stationPopup(station, undefined))
        .on('click', () => onStationSelectRef.current(station.id))
      marker.addTo(stationsLayer)
      markersByIdRef.current.set(station.id, marker)
    }

    if (geometry.length > 0) {
      map.fitBounds(L.latLngBounds(geometry), {
        paddingTopLeft: [32, 32],
        paddingBottomRight: [136, 32],
      })
    }
  }, [planned])

  useEffect(() => {
    const plannedTrip = plannedRef.current
    if (!plannedTrip) return

    const recommended = new Map(
      (result?.stops ?? []).map((stop, index) => [stop.station.id, index]),
    )

    for (const station of plannedTrip.corridor) {
      const marker = markersByIdRef.current.get(station.id)
      if (!marker) continue
      const stopIndex = recommended.get(station.id)
      marker.setIcon(stationIcon(stopIndex))
      marker.setPopupContent(stationPopup(station, stopIndex))
    }
  }, [result])

  useEffect(() => {
    if (!activeStationId) return
    const map = mapInstanceRef.current
    const marker = markersByIdRef.current.get(activeStationId)
    if (!map || !marker) return
    marker.openPopup()
    map.panTo(marker.getLatLng(), { animate: true })
  }, [activeStationId, stationActivation])

  return (
    <div className="relative h-full w-full">
      <div
        ref={mapRef}
        className="h-full w-full"
        role="region"
        aria-label="Carte du trajet"
      />
      {planned && (
        <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex items-end justify-between rounded-lg border border-rule bg-white/95 px-3 py-2 shadow-lift lg:right-auto lg:min-w-[280px]">
          <div className="min-w-0">
            <p className="text-xs text-muted">Itinéraire</p>
            <p className="mt-0.5 truncate text-sm font-medium text-ink">
              {planned.from.name} → {planned.to.name}
            </p>
          </div>
          <span className="ml-4 shrink-0 text-sm font-medium tabular-nums text-ink">
            {formatKm(planned.route.distanceKm)}
          </span>
        </div>
      )}
    </div>
  )
}
