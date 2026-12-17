import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchRoute, RouteError } from './osrm'

const from = { lat: 35.8256, lng: 10.6388 }
const to = { lat: 34.7406, lng: 10.7603 }

function okResponse(body: unknown) {
  return { ok: true, json: async () => body } as unknown as Response
}

describe('fetchRoute', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('returns distance and geometry from a successful OSRM response', async () => {
    fetchMock.mockResolvedValue(
      okResponse({
        code: 'Ok',
        routes: [
          {
            distance: 134144.2,
            geometry: {
              coordinates: [
                [10.6388, 35.8256],
                [10.7603, 34.7406],
              ],
            },
          },
        ],
      }),
    )

    const result = await fetchRoute(from, to)

    expect(result.distanceKm).toBeCloseTo(134.1442, 6)
    expect(result.geometry).toEqual([from, to])

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url.startsWith('https://router.project-osrm.org/route/v1/driving/10.6388,35.8256;10.7603,34.7406?')).toBe(true)
    expect(url).toContain('overview=full')
    expect(url).toContain('geometries=geojson')
    expect(url).toContain('steps=false')
  })

  it('rejects with RouteError when code is not Ok', async () => {
    fetchMock.mockResolvedValue(okResponse({ code: 'NoRoute', routes: [] }))
    await expect(fetchRoute(from, to)).rejects.toBeInstanceOf(RouteError)
  })

  it('rejects with RouteError on HTTP 500', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500 } as unknown as Response)
    await expect(fetchRoute(from, to)).rejects.toBeInstanceOf(RouteError)
  })

  it('rejects with RouteError on network rejection', async () => {
    fetchMock.mockRejectedValue(new Error('network down'))
    await expect(fetchRoute(from, to)).rejects.toBeInstanceOf(RouteError)
  })

  it('rejects with RouteError when route is missing', async () => {
    fetchMock.mockResolvedValue(okResponse({ code: 'Ok', routes: [] }))
    await expect(fetchRoute(from, to)).rejects.toBeInstanceOf(RouteError)
  })

  it('rejects with RouteError when geometry has fewer than 2 points', async () => {
    fetchMock.mockResolvedValue(
      okResponse({
        code: 'Ok',
        routes: [{ distance: 1000, geometry: { coordinates: [[10.6388, 35.8256]] } }],
      }),
    )
    await expect(fetchRoute(from, to)).rejects.toBeInstanceOf(RouteError)
  })

  it('rejects with RouteError when the timeout elapses', async () => {
    vi.useFakeTimers()
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')))
        }),
    )

    const promise = fetchRoute(from, to, { timeoutMs: 100 })
    const assertion = expect(promise).rejects.toBeInstanceOf(RouteError)
    await vi.advanceTimersByTimeAsync(100)
    await assertion
  })

  it('rejects with RouteError when the external signal aborts', async () => {
    const controller = new AbortController()
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')))
        }),
    )

    const promise = fetchRoute(from, to, { signal: controller.signal })
    const assertion = expect(promise).rejects.toBeInstanceOf(RouteError)
    controller.abort()
    await assertion
  })
})
