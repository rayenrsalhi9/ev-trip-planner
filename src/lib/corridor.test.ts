import { describe, expect, it } from 'vitest'
import { haversineKm } from './geo'
import { DESTINATION_EXCLUSION_KM, findCorridorStations } from './corridor'
import type { Station } from './types'

const st = (id: string, lat: number, lng: number, powerKw: Station['powerKw'] = 50): Station => ({
  id,
  name: id,
  governorate: 'Test',
  delegation: 'Test',
  locality: 'Test',
  lat,
  lng,
  powerKw,
})

const route = [
  { lat: 36.8, lng: 10.0 },
  { lat: 36.8, lng: 10.1 },
]
const total = haversineKm(route[0], route[1])

describe('findCorridorStations', () => {
  it('keeps stations within 10 km laterally, ordered by progress, dropping those at the destination', () => {
    const stations = [
      st('far', 36.95, 10.05), // ~16 km north → excluded
      st('near-end', 36.8, 10.1), // progress == total → excluded
      st('late', 36.82, 10.08), // included, progress ~0.8*total
      st('early', 36.8, 10.02), // included, progress ~0.2*total
    ]
    const result = findCorridorStations(route, total, stations)
    expect(result.map((s) => s.id)).toEqual(['early', 'late'])
    expect(result[0].lateralKm).toBeCloseTo(0, 2)
    expect(result[1].lateralKm).toBeGreaterThan(2)
    expect(result.every((s) => s.lateralKm <= 10)).toBe(true)
  })

  it('returns empty for no stations', () => {
    expect(findCorridorStations(route, total, [])).toEqual([])
  })

  it('tie-breaks equal progress on higher power', () => {
    const stations = [st('slow', 36.8, 10.05, 22), st('fast', 36.8, 10.05, 150)]
    expect(findCorridorStations(route, total, stations).map((s) => s.id)).toEqual(['fast', 'slow'])
  })

  it('honours the destination exclusion distance', () => {
    const stations = [
      st('middle', 36.8, 10.05),
      st('near-end', 36.8, 10.098),
    ]
    const progressKm = haversineKm(route[0], { lat: 36.8, lng: 10.05 })
    const nearEndKm = haversineKm(route[0], { lat: 36.8, lng: 10.098 })
    expect(progressKm).toBeLessThan(total - DESTINATION_EXCLUSION_KM)
    expect(total - nearEndKm).toBeLessThan(DESTINATION_EXCLUSION_KM)
    expect(findCorridorStations(route, total, stations).map((s) => s.id)).toEqual(['middle'])
  })

  it('normalises progress onto the supplied route distance and excludes the scaled destination zone', () => {
    const stations = [
      st('middle', 36.8, 10.05),
      st('near-end', 36.8, 10.098),
    ]
    const routeDistanceKm = total * 1.3
    const result = findCorridorStations(route, routeDistanceKm, stations)
    expect(result.map((s) => s.id)).toEqual(['middle'])
    expect(result[0].progressKm).toBeCloseTo((0.5 * routeDistanceKm), 1)
    expect(result[0].progressKm).toBeGreaterThan(haversineKm(route[0], { lat: 36.8, lng: 10.05 }))
  })
})
