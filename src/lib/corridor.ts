import type { CorridorStation, LatLng, Station } from './types'
import { haversineKm, projectOntoRoute } from './geo'

export const CORRIDOR_KM = 10
export const DESTINATION_EXCLUSION_KM = 0.5

export function findCorridorStations(
  route: LatLng[],
  routeDistanceKm: number,
  stations: Station[],
  maxLateralKm = CORRIDOR_KM,
): CorridorStation[] {
  let geometricTotalKm = 0
  for (let i = 0; i < route.length - 1; i++) {
    geometricTotalKm += haversineKm(route[i], route[i + 1])
  }
  const scale = geometricTotalKm > 0 ? routeDistanceKm / geometricTotalKm : 0
  return stations
    .map((station) => {
      const { progressKm, lateralKm } = projectOntoRoute(route, station)
      return { ...station, progressKm: progressKm * scale, lateralKm }
    })
    .filter(
      (station) =>
        station.lateralKm <= maxLateralKm &&
        station.progressKm > 0 &&
        station.progressKm < routeDistanceKm - DESTINATION_EXCLUSION_KM,
    )
    .sort((a, b) => a.progressKm - b.progressKm || b.powerKw - a.powerKw)
}
