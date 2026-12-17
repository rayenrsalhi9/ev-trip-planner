import type { CorridorStation, LatLng, Station } from './types'
import { projectOntoRoute } from './geo'

export const CORRIDOR_KM = 10
export const DESTINATION_EXCLUSION_KM = 0.5

export function findCorridorStations(
  route: LatLng[],
  routeDistanceKm: number,
  stations: Station[],
  maxLateralKm = CORRIDOR_KM,
): CorridorStation[] {
  return stations
    .map((station) => ({ ...station, ...projectOntoRoute(route, station) }))
    .filter(
      (station) =>
        station.lateralKm <= maxLateralKm &&
        station.progressKm > 0 &&
        station.progressKm < routeDistanceKm - DESTINATION_EXCLUSION_KM,
    )
    .sort((a, b) => a.progressKm - b.progressKm || b.powerKw - a.powerKw)
}
