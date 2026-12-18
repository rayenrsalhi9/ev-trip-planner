import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { mainPlaces } from '../lib/places'
import type { Locality, Place } from '../lib/types'

interface MapViewProps {
  places: Place[]
  localities: Locality[]
}

function cityLabelIcon(place: Place): L.DivIcon {
  const label = document.createElement('span')
  Object.assign(label.style, {
    display: 'inline-block',
    transform: 'translate(-50%, -50%)',
    background: '#fff',
    border: '1px solid #d5dae2',
    borderRadius: '100px',
    padding: '2px 8px',
    color: '#0e1012',
    fontSize: '12px',
    fontWeight: '500',
    lineHeight: '1.4',
    whiteSpace: 'nowrap',
    boxShadow: '0px 2px 6px 0px rgba(95, 126, 155, 0.2)',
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
    background: '#007afc',
    border: '1px solid #fff',
  })
  return L.divIcon({ className: '', html: dot, iconSize: [0, 0] })
}

function tooltipContent(place: Place): HTMLElement {
  const label = document.createElement('span')
  label.textContent = `${place.name} — ${place.nameAr}`
  return label
}

export default function MapView({ places, localities }: MapViewProps) {
  const mapRef = useRef<HTMLDivElement>(null)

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

    const cityLayer = L.layerGroup().addTo(map)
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
      map.remove()
    }
  }, [places, localities])

  return (
    <div
      ref={mapRef}
      className="h-full w-full"
      role="region"
      aria-label="Carte du trajet"
    />
  )
}
