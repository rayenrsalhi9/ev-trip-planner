import type { Car, CorridorStation } from './types'

const EPS = 1e-9

export interface TripCheckInput {
  distanceKm: number
  corridor: CorridorStation[]
  car: Pick<Car, 'capacityKwh' | 'consumptionKwhPer100Km' | 'reservePercent'>
  startSoc: number
}

export interface StopRecommendation {
  station: CorridorStation
  legKm: number
  arrivalSoc: number
  targetSoc: number
  chargeMinutes: number
}

export interface TripFailure {
  fromProgressKm: number
  reachableKm: number
}

export interface TripCheckResult {
  verdict: 'direct' | 'stops' | 'impossible'
  ratePerKm: number
  directArrivalSoc: number
  stops: StopRecommendation[]
  finalArrivalSoc: number | null
  lowStartWarning: boolean
  failure?: TripFailure
}

export function ceil5(value: number): number {
  return Math.ceil(value / 5 - EPS) * 5
}

export function rangeKm(
  car: Pick<Car, 'capacityKwh' | 'consumptionKwhPer100Km'>,
  soc: number,
): number {
  return (car.capacityKwh * soc) / 100 / car.consumptionKwhPer100Km * 100
}

function findReachableSequence(
  distanceKm: number,
  corridor: CorridorStation[],
  ratePerKm: number,
  reserve: number,
  startSoc: number,
): CorridorStation[] | null {
  const ordered = [...corridor].sort(
    (a, b) => b.progressKm - a.progressKm || b.powerKw - a.powerKw,
  )
  const nodes: Array<{ station: CorridorStation; parent: number | null }> = []
  const visited = new Set<CorridorStation>()
  const pathFrom = (index: number): CorridorStation[] => {
    const path: CorridorStation[] = []
    for (let i: number | null = index; i !== null; i = nodes[i].parent) {
      path.push(nodes[i].station)
    }
    return path.reverse()
  }
  const canReachDestination = (station: CorridorStation): boolean =>
    100 - ratePerKm * (distanceKm - station.progressKm + station.lateralKm) >= reserve - EPS

  const expand = (
    entries: Array<{
      from: { progressKm: number; lateralKm: number }
      avail: number
      parent: number | null
    }>,
  ): { next: number[]; found: CorridorStation[] | null } => {
    const next: number[] = []
    for (const entry of entries) {
      for (const station of ordered) {
        if (station.progressKm <= entry.from.progressKm || visited.has(station)) continue
        const legKm =
          station.progressKm - entry.from.progressKm + entry.from.lateralKm + station.lateralKm
        if (entry.avail - ratePerKm * legKm < reserve - EPS) continue
        visited.add(station)
        const index = nodes.length
        nodes.push({ station, parent: entry.parent })
        if (canReachDestination(station)) {
          return { next, found: pathFrom(index) }
        }
        next.push(index)
      }
    }
    return { next, found: null }
  }

  const initial = expand([
    { from: { progressKm: 0, lateralKm: 0 }, avail: startSoc, parent: null },
  ])
  if (initial.found) return initial.found
  let frontier = initial.next
  while (frontier.length > 0) {
    const result = expand(
      frontier.map((index) => ({
        from: {
          progressKm: nodes[index].station.progressKm,
          lateralKm: nodes[index].station.lateralKm,
        },
        avail: 100,
        parent: index,
      })),
    )
    if (result.found) return result.found
    frontier = result.next
  }
  return null
}

function greedyFailure(
  corridor: CorridorStation[],
  ratePerKm: number,
  reserve: number,
  startSoc: number,
): TripFailure {
  let cur = { progressKm: 0, lateralKm: 0 }
  let avail = startSoc
  for (;;) {
    let best: CorridorStation | null = null
    for (const station of corridor) {
      if (station.progressKm <= cur.progressKm) continue
      const cost = ratePerKm * (station.progressKm - cur.progressKm + cur.lateralKm + station.lateralKm)
      if (avail - cost < reserve - EPS) continue
      if (
        !best ||
        station.progressKm > best.progressKm ||
        (station.progressKm === best.progressKm && station.powerKw > best.powerKw)
      ) {
        best = station
      }
    }
    if (!best) {
      return {
        fromProgressKm: cur.progressKm,
        reachableKm: Math.max(0, (avail - reserve) / ratePerKm - cur.lateralKm),
      }
    }
    cur = best
    avail = 100
  }
}

export function tripCheck(input: TripCheckInput): TripCheckResult {
  const { distanceKm, corridor, car, startSoc } = input
  const ratePerKm = car.consumptionKwhPer100Km / car.capacityKwh
  const reserve = car.reservePercent
  const lowStartWarning = startSoc < reserve - EPS
  const directArrivalSoc = startSoc - ratePerKm * distanceKm

  if (directArrivalSoc >= reserve - EPS) {
    return {
      verdict: 'direct',
      ratePerKm,
      directArrivalSoc,
      stops: [],
      finalArrivalSoc: directArrivalSoc,
      lowStartWarning,
    }
  }

  // Pass 1: find the shortest valid stop sequence, preferring farthest progress and higher power.
  const chosen = findReachableSequence(distanceKm, corridor, ratePerKm, reserve, startSoc)
  if (!chosen) {
    return {
      verdict: 'impossible',
      ratePerKm,
      directArrivalSoc,
      stops: [],
      finalArrivalSoc: null,
      lowStartWarning,
      failure: greedyFailure(corridor, ratePerKm, reserve, startSoc),
    }
  }

  // Pass 2: charge only enough to reach the next point with the reserve intact.
  const stops: StopRecommendation[] = []
  let departSoc = startSoc
  let prev = { progressKm: 0, lateralKm: 0 }
  for (let i = 0; i < chosen.length; i++) {
    const station = chosen[i]
    const legKm = station.progressKm - prev.progressKm + prev.lateralKm + station.lateralKm
    const arrivalSoc = departSoc - ratePerKm * legKm
    const next = chosen[i + 1] ?? { progressKm: distanceKm, lateralKm: 0 }
    const nextLegKm = next.progressKm - station.progressKm + station.lateralKm + next.lateralKm
    const targetSoc = Math.min(100, ceil5(reserve + ratePerKm * nextLegKm))
    const addedKwh = ((targetSoc - arrivalSoc) / 100) * car.capacityKwh
    const chargeMinutes = Math.round(((addedKwh / station.powerKw) * 60) / 5) * 5

    stops.push({ station, legKm, arrivalSoc, targetSoc, chargeMinutes })
    departSoc = targetSoc
    prev = station
  }

  const finalArrivalSoc = departSoc - ratePerKm * (distanceKm - prev.progressKm + prev.lateralKm)

  return {
    verdict: 'stops',
    ratePerKm,
    directArrivalSoc,
    stops,
    finalArrivalSoc,
    lowStartWarning,
  }
}
