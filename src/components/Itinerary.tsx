import { formatKm, formatMinutes, formatPercent } from '../lib/format'
import type { TripCheckResult } from '../lib/battery'
import type { PlannedTrip } from '../lib/types'

interface ItineraryProps {
  planned: PlannedTrip
  result: TripCheckResult
  startSoc: number
}

const DOT = (
  <span aria-hidden="true" className="relative z-10 mt-1 h-3 w-3 shrink-0 rounded-full border-2 border-white bg-action shadow-[0_0_0_1px_rgba(0,122,252,0.45)]" />
)

export default function Itinerary({ planned, result, startSoc }: ItineraryProps) {
  if (result.verdict === 'impossible') return null

  const last = result.stops[result.stops.length - 1]
  const finalLegKm = last
    ? planned.route.distanceKm - last.station.progressKm + last.station.lateralKm
    : planned.route.distanceKm

  return (
    <section className="card">
      <div className="flex items-center justify-between">
        <h2 className="text-[20px] font-medium">Itinéraire</h2>
        <span className="text-xs text-muted tabular-nums">{formatKm(planned.route.distanceKm)}</span>
      </div>

      <ol className="mt-5">
        <li className="route-mark flex min-h-16 items-start gap-3 pb-4">
          {DOT}
          <div>
            <p className="text-xs text-muted">Départ</p>
            <p className="mt-1 font-medium text-ink">{planned.from.name}</p>
            <p className="mt-0.5 text-[13px] text-body/70" lang="ar">
              {planned.from.nameAr}
            </p>
            <p className="mt-1 text-sm text-body tabular-nums">{Math.round(startSoc)} %</p>
          </div>
        </li>

        {result.stops.map((stop, index) => (
          <li key={stop.station.id} className="route-mark flex items-start gap-3 pb-4">
            <span aria-hidden="true" className="relative z-10 mt-0 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-white bg-warning-text text-xs font-medium text-white shadow-[0_0_0_1px_rgba(138,75,0,0.25)]">
              {index + 1}
            </span>
            <div className="min-w-0 flex-1 rounded-lg border border-warning-edge bg-warning-wash px-3 py-3">
              <p className="text-xs text-warning-text">Recharge · {formatKm(stop.legKm)}</p>
              <p className="mt-1 font-medium text-ink">{stop.station.name}</p>
              <p className="mt-1 text-sm text-body tabular-nums">{stop.station.powerKw} kW</p>
              <div className="mt-3 grid grid-cols-2 gap-3 border-t border-warning-edge pt-3 text-sm text-body">
                <span>Arrivée {formatPercent(stop.arrivalSoc)}</span>
                <span className="text-right">Charge {Math.round(stop.targetSoc)} %</span>
              </div>
              <p className="mt-1 text-xs text-muted">≈ {formatMinutes(stop.chargeMinutes)} de recharge</p>
            </div>
          </li>
        ))}

        <li className="flex min-h-14 items-start gap-3 pt-1">
          {DOT}
          <div>
            <p className="text-xs text-muted">Destination · {last ? formatKm(finalLegKm) : '≈ ' + formatKm(finalLegKm)}</p>
            <p className="mt-1 font-medium text-ink">{planned.to.name}</p>
            <p className="mt-0.5 text-[13px] text-body/70" lang="ar">
              {planned.to.nameAr}
            </p>
            <p className="text-sm text-body">
              Arrivée prévue à {formatPercent(result.finalArrivalSoc!)}
            </p>
          </div>
        </li>
      </ol>
    </section>
  )
}
