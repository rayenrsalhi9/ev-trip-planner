import { describe, expect, it } from 'vitest'
import { ceil5, rangeKm, tripCheck } from './battery'
import type { CorridorStation } from './types'

const car = { capacityKwh: 43.2, consumptionKwhPer100Km: 13.4, reservePercent: 10 }
const r = 13.4 / 43.2

const cs = (id: string, progressKm: number, lateralKm = 0, powerKw = 50): CorridorStation => ({
  id,
  name: id,
  governorate: 'Test',
  delegation: 'Test',
  locality: 'Test',
  lat: 0,
  lng: 0,
  powerKw: powerKw as CorridorStation['powerKw'],
  progressKm,
  lateralKm,
})

describe('tripCheck', () => {
  it('plans a direct trip when the destination is reachable', () => {
    const result = tripCheck({
      distanceKm: 134,
      corridor: [cs('a', 40), cs('b', 80)],
      car,
      startSoc: 60,
    })
    expect(result.verdict).toBe('direct')
    expect(result.finalArrivalSoc).toBeCloseTo(60 - r * 134, 6)
    expect(result.directArrivalSoc).toBeCloseTo(60 - r * 134, 6)
    expect(result.stops).toEqual([])
    expect(result.failure).toBeUndefined()
    expect(result.ratePerKm).toBeCloseTo(0.310185, 6)
  })

  it('picks a single stop and charges just enough for the last leg', () => {
    const result = tripCheck({
      distanceKm: 134,
      corridor: [cs('a', 40), cs('b', 80), cs('c', 120)],
      car,
      startSoc: 40,
    })
    expect(result.verdict).toBe('stops')
    expect(result.stops).toHaveLength(1)
    const [stop] = result.stops
    expect(stop.station.progressKm).toBe(80)
    expect(stop.legKm).toBe(80)
    expect(stop.arrivalSoc).toBeCloseTo(40 - r * 80, 6)
    expect(stop.targetSoc).toBe(30)
    expect(stop.chargeMinutes).toBe(10)
    expect(result.finalArrivalSoc).toBeCloseTo(30 - r * 54, 6)
  })

  it('greedily takes the farthest reachable station on multi-stop trips', () => {
    const result = tripCheck({
      distanceKm: 530,
      corridor: [cs('a', 90), cs('b', 200), cs('c', 300), cs('d', 380), cs('e', 470)],
      car,
      startSoc: 60,
    })
    expect(result.verdict).toBe('stops')
    expect(result.stops.map((s) => s.station.progressKm)).toEqual([90, 380])
    expect(result.stops.map((s) => s.targetSoc)).toEqual([100, 60])
    expect(result.stops.map((s) => s.chargeMinutes)).toEqual([35, 25])
    expect(result.finalArrivalSoc).toBeCloseTo(60 - r * 150, 6)
  })

  it('fails with the reachable distance when a gap is too long', () => {
    const result = tripCheck({
      distanceKm: 500,
      corridor: [cs('a', 150), cs('b', 450)],
      car,
      startSoc: 100,
    })
    expect(result.verdict).toBe('impossible')
    expect(result.stops).toEqual([])
    expect(result.finalArrivalSoc).toBeNull()
    expect(result.failure?.fromProgressKm).toBe(150)
    expect(result.failure?.reachableKm).toBeCloseTo(90 / r, 6)
    expect(result.lowStartWarning).toBe(false)
  })

  it('counts arrival at the reserve boundary as reachable despite float drift', () => {
    const direct = tripCheck({ distanceKm: 100, corridor: [], car, startSoc: 10 + r * 100 })
    expect(direct.verdict).toBe('direct')
    expect(direct.finalArrivalSoc).toBeCloseTo(10, 6)

    const drift = tripCheck({ distanceKm: 20.413, corridor: [], car, startSoc: 10 + r * 20.413 })
    expect(drift.directArrivalSoc).toBeLessThan(10)
    expect(drift.verdict).toBe('direct')

    const legDrift = tripCheck({
      distanceKm: 280,
      corridor: [cs('edge', 20.413)],
      car,
      startSoc: 10 + r * 20.413,
    })
    expect(legDrift.verdict).toBe('stops')
    expect(legDrift.stops[0].station.id).toBe('edge')
    expect(legDrift.stops[0].arrivalSoc).toBeLessThan(10)

    const edgeProgress = (40 - 10) / r
    const withStop = tripCheck({
      distanceKm: 300,
      corridor: [cs('edge', edgeProgress), cs('far', 200)],
      car,
      startSoc: 40,
    })
    expect(withStop.verdict).toBe('stops')
    expect(withStop.stops[0].station.id).toBe('edge')
  })

  it('adds the lateral detour on both ends of a leg', () => {
    const result = tripCheck({
      distanceKm: 100,
      corridor: [cs('s', 50, 4, 50)],
      car,
      startSoc: 30,
    })
    expect(result.verdict).toBe('stops')
    const [stop] = result.stops
    expect(stop.legKm).toBe(54)
    expect(stop.arrivalSoc).toBeCloseTo(30 - r * 54, 6)
    expect(stop.targetSoc).toBe(30)
    expect(result.finalArrivalSoc).toBeCloseTo(30 - r * 54, 6)
  })

  it('subtracts the lateral detour from reachable route progress', () => {
    const result = tripCheck({
      distanceKm: 500,
      corridor: [cs('s', 100, 20, 50)],
      car,
      startSoc: 100,
    })

    expect(result.verdict).toBe('impossible')
    expect(result.failure?.fromProgressKm).toBe(100)
    expect(result.failure?.reachableKm).toBeCloseTo(90 / r - 20, 6)
  })

  it('warns and fails when the start charge is below the reserve', () => {
    const low = tripCheck({ distanceKm: 20, corridor: [], car, startSoc: 5 })
    expect(low.lowStartWarning).toBe(true)
    expect(low.verdict).toBe('impossible')
    expect(low.failure?.fromProgressKm).toBe(0)
    expect(low.failure?.reachableKm).toBe(0)

    const zero = tripCheck({ distanceKm: 20, corridor: [cs('a', 10)], car, startSoc: 0 })
    expect(zero.lowStartWarning).toBe(true)
    expect(Number.isFinite(zero.ratePerKm)).toBe(true)
    expect(Number.isFinite(zero.directArrivalSoc)).toBe(true)
    expect(zero.stops).toEqual([])
  })

  it('keeps a nearer reachable station when the farther one dead-ends on lateral detours', () => {
    const result = tripCheck({
      distanceKm: 520,
      corridor: [cs('near', 235, 2), cs('far', 240, 12)],
      car,
      startSoc: 90,
    })
    expect(result.verdict).toBe('stops')
    expect(result.stops.map((s) => s.station.id)).toEqual(['near'])
    expect(result.finalArrivalSoc).toBeGreaterThanOrEqual(10)
  })

  it('terminates with duplicate progress and never charges at progress 0', () => {
    const result = tripCheck({
      distanceKm: 300,
      corridor: [cs('z', 0), cs('lo', 100, 0, 50), cs('hi', 100, 0, 150)],
      car,
      startSoc: 100,
    })
    expect(result.verdict).toBe('stops')
    expect(result.stops).toHaveLength(1)
    expect(result.stops[0].station.id).toBe('hi')
    expect(result.stops[0].targetSoc).toBe(75)
    expect(result.finalArrivalSoc).toBeCloseTo(75 - r * 200, 6)
  })
})

describe('ceil5', () => {
  it('rounds up to the next 5 percent', () => {
    expect(ceil5(26.75)).toBe(30)
    expect(ceil5(30)).toBe(30)
    expect(ceil5(0.1)).toBe(5)
    expect(ceil5(56.53)).toBe(60)
  })
})

describe('rangeKm', () => {
  it('converts state of charge to range', () => {
    expect(rangeKm(car, 60)).toBeCloseTo(193.43, 2)
  })
})
