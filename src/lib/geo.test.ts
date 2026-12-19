import { describe, expect, it } from 'vitest'
import { haversineKm, projectOntoRoute } from './geo'

describe('haversineKm', () => {
  it('haversine is plausible', () => {
    expect(haversineKm({ lat: 36.8, lng: 10.0 }, { lat: 36.8, lng: 10.1 })).toBeCloseTo(8.91, 1)
  })
})

describe('projectOntoRoute', () => {
  it('projects a point beside the route onto its progress and lateral distance', () => {
    const route = [
      { lat: 36.8, lng: 10.0 },
      { lat: 36.8, lng: 10.1 },
      { lat: 36.8, lng: 10.2 },
    ]
    const mid = projectOntoRoute(route, { lat: 36.8, lng: 10.1 })
    expect(mid.lateralKm).toBeCloseTo(0, 5)
    expect(mid.progressKm).toBeCloseTo(haversineKm(route[0], route[2]) / 2, 1)
    const north = projectOntoRoute(route, { lat: 36.85, lng: 10.1 })
    expect(north.progressKm).toBeCloseTo(mid.progressKm, 1)
    expect(north.lateralKm).toBeCloseTo(
      haversineKm({ lat: 36.8, lng: 10.1 }, { lat: 36.85, lng: 10.1 }),
      1,
    )
  })

  it('handles a point beyond the route end and zero-length segments without NaN', () => {
    const route = [
      { lat: 36.8, lng: 10.0 },
      { lat: 36.8, lng: 10.0 },
      { lat: 36.8, lng: 10.1 },
    ]
    const beyond = projectOntoRoute(route, { lat: 36.8, lng: 10.3 })
    expect(Number.isFinite(beyond.progressKm)).toBe(true)
    expect(Number.isFinite(beyond.lateralKm)).toBe(true)
    expect(beyond.progressKm).toBeCloseTo(haversineKm(route[0], route[2]), 1)
  })

  it('returns zeros for empty and single-point routes', () => {
    expect(projectOntoRoute([], { lat: 36.8, lng: 10.1 })).toEqual({
      progressKm: 0,
      lateralKm: 0,
    })
    expect(projectOntoRoute([{ lat: 36.8, lng: 10.0 }], { lat: 36.8, lng: 10.1 })).toEqual({
      progressKm: 0,
      lateralKm: 0,
    })
  })

  it('returns finite zeros for a route made only of identical points', () => {
    const route = [
      { lat: 36.8, lng: 10.0 },
      { lat: 36.8, lng: 10.0 },
      { lat: 36.8, lng: 10.0 },
    ]
    const projection = projectOntoRoute(route, { lat: 36.85, lng: 10.0 })
    expect(projection).toEqual({ progressKm: 0, lateralKm: 0 })
  })
})
