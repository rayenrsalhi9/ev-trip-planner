import { formatKm, formatMinutes, formatPercent } from '../lib/format'
import type { TripCheckResult } from '../lib/battery'
import type { PlannedTrip } from '../lib/types'

interface ItineraryProps {
  planned: PlannedTrip
  result: TripCheckResult
  startSoc: number
}

const DOT = (
  <span aria-hidden="true" className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-action" />
)

export default function Itinerary({ planned, result, startSoc }: ItineraryProps) {
  if (result.verdict === 'impossible') return null

  const last = result.stops[result.stops.length - 1]
  const finalLegKm = last
    ? planned.route.distanceKm - last.station.progressKm + last.station.lateralKm
    : planned.route.distanceKm

  return (
    <section className="card">
      <h2 className="text-[22px] font-bold">Itinéraire</h2>

      <ol className="mt-4 space-y-3">
        <li className="flex items-start gap-3">
          {DOT}
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.1em] text-body/60">
              Départ
            </p>
            <p className="font-medium text-ink">{planned.from.name}</p>
            <p className="text-[13px] text-body/70" lang="ar">
              {planned.from.nameAr}
            </p>
            <p className="text-sm text-body">{Math.round(startSoc)} %</p>
          </div>
        </li>

        {result.stops.map((stop, index) => (
          <li key={stop.station.id} className="pl-[22px]">
            <p className="text-sm text-body/70">+ {formatKm(stop.legKm)}</p>
            <div className="mt-2 rounded-xl border border-warning-edge bg-warning-wash p-3">
              <span className="badge">Arrêt n°{index + 1}</span>
              <p className="mt-2 font-medium text-ink">{stop.station.name}</p>
              <p className="text-sm text-body">{stop.station.powerKw} kW</p>
              <p className="mt-2 text-sm text-body">
                Arrivée {formatPercent(stop.arrivalSoc)} → Chargez jusqu'à{' '}
                {Math.round(stop.targetSoc)} %
              </p>
              <p className="text-sm text-body">
                ≈ {formatMinutes(stop.chargeMinutes)} de recharge
              </p>
            </div>
          </li>
        ))}

        <li className="pl-[22px] text-sm text-body/70">
          {last ? '+ ' : '≈ '}
          {formatKm(finalLegKm)}
        </li>

        <li className="flex items-start gap-3">
          {DOT}
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.1em] text-body/60">
              Destination
            </p>
            <p className="font-medium text-ink">{planned.to.name}</p>
            <p className="text-[13px] text-body/70" lang="ar">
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
