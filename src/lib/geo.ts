import type { LatLng } from './types'

const EARTH_RADIUS_KM = 6371
const KM_PER_DEG_LAT = 110.574
const KM_PER_DEG_LNG = 111.32

const toRad = (deg: number): number => (deg * Math.PI) / 180

export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function projectOntoRoute(
  route: LatLng[],
  point: LatLng,
): { progressKm: number; lateralKm: number } {
  if (route.length < 2) return { progressKm: 0, lateralKm: 0 }

  let cumulativeKm = 0
  let bestDistSq = Infinity
  let bestProgressKm = 0

  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i]
    const b = route[i + 1]
    const segmentKm = haversineKm(a, b)
    if (segmentKm < 1e-9) continue

    const cosLat = Math.cos(toRad(a.lat))
    const abx = (b.lng - a.lng) * KM_PER_DEG_LNG * cosLat
    const aby = (b.lat - a.lat) * KM_PER_DEG_LAT
    const apx = (point.lng - a.lng) * KM_PER_DEG_LNG * cosLat
    const apy = (point.lat - a.lat) * KM_PER_DEG_LAT
    const lengthSq = abx * abx + aby * aby
    const t = Math.min(1, Math.max(0, (apx * abx + apy * aby) / lengthSq))
    const dx = apx - t * abx
    const dy = apy - t * aby
    const distSq = dx * dx + dy * dy

    if (distSq < bestDistSq) {
      bestDistSq = distSq
      bestProgressKm = cumulativeKm + t * segmentKm
    }
    cumulativeKm += segmentKm
  }

  if (!Number.isFinite(bestDistSq)) return { progressKm: 0, lateralKm: 0 }
  return { progressKm: bestProgressKm, lateralKm: Math.sqrt(bestDistSq) }
}
