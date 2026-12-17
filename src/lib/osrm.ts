import type { LatLng, RouteResult } from './types'

const OSRM_BASE = 'https://router.project-osrm.org/route/v1/driving'
const DEFAULT_TIMEOUT_MS = 10000

export class RouteError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'RouteError'
  }
}

interface OsrmResponse {
  code?: unknown
  routes?: unknown
}

export async function fetchRoute(
  from: LatLng,
  to: LatLng,
  options?: { signal?: AbortSignal; timeoutMs?: number },
): Promise<RouteResult> {
  const controller = new AbortController()
  const externalSignal = options?.signal
  const onExternalAbort = () => controller.abort()
  if (externalSignal?.aborted) controller.abort()
  else externalSignal?.addEventListener('abort', onExternalAbort, { once: true })

  const timeout = setTimeout(() => controller.abort(), options?.timeoutMs ?? DEFAULT_TIMEOUT_MS)
  const url = `${OSRM_BASE}/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson&steps=false`

  try {
    let response: Response
    try {
      response = await fetch(url, { signal: controller.signal })
    } catch (err) {
      throw new RouteError(err instanceof Error ? err.message : String(err))
    }
    if (!response.ok) throw new RouteError(`OSRM HTTP ${response.status}`)

    let body: OsrmResponse
    try {
      body = (await response.json()) as OsrmResponse
    } catch (err) {
      throw new RouteError(err instanceof Error ? err.message : String(err))
    }

    if (body?.code !== 'Ok') throw new RouteError(`OSRM code: ${String(body?.code)}`)
    const route = Array.isArray(body.routes) ? (body.routes[0] as Record<string, unknown> | undefined) : undefined
    if (!route) throw new RouteError('OSRM response has no route')

    const distance = route.distance
    if (typeof distance !== 'number' || !Number.isFinite(distance) || distance < 0) {
      throw new RouteError('OSRM route has invalid distance')
    }

    const geometry = route.geometry as { coordinates?: unknown } | undefined
    const coordinates = geometry?.coordinates
    if (!Array.isArray(coordinates) || coordinates.length < 2) {
      throw new RouteError('OSRM route geometry has fewer than 2 points')
    }

    const points: LatLng[] = coordinates.map((point) => {
      if (
        !Array.isArray(point) ||
        point.length < 2 ||
        typeof point[0] !== 'number' ||
        typeof point[1] !== 'number' ||
        !Number.isFinite(point[0]) ||
        !Number.isFinite(point[1])
      ) {
        throw new RouteError('OSRM route geometry has invalid coordinates')
      }
      return { lat: point[1], lng: point[0] }
    })

    return { distanceKm: distance / 1000, geometry: points }
  } finally {
    clearTimeout(timeout)
    externalSignal?.removeEventListener('abort', onExternalAbort)
  }
}
