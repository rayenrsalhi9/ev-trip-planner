import { formatKm } from '../lib/format'
import { CORRIDOR_KM } from '../lib/corridor'
import type { TripCheckResult } from '../lib/battery'
import type { PlannedTrip } from '../lib/types'

interface StationListProps {
  planned: PlannedTrip
  result: TripCheckResult | null
  activeStationId: string | null
  onStationSelect: (id: string) => void
}

export default function StationList({
  planned,
  result,
  activeStationId,
  onStationSelect,
}: StationListProps) {
  const recommended = new Map(
    (result?.stops ?? []).map((stop, index) => [stop.station.id, index]),
  )

  return (
    <section className="card">
      <div className="flex items-center justify-between">
        <h2 className="text-[20px] font-medium">Bornes sur le trajet</h2>
        <span className="text-xs tabular-nums text-muted">{planned.corridor.length}</span>
      </div>

      {planned.corridor.length === 0 ? (
        <p className="mt-4 text-sm text-body">
          Aucune borne à moins de {CORRIDOR_KM} km de ce trajet.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-rule overflow-hidden rounded-xl border border-rule">
          {planned.corridor.map((station) => {
            const stopIndex = recommended.get(station.id)
            const active = activeStationId === station.id
            return (
              <li key={station.id}>
                <button
                  type="button"
                  onClick={() => onStationSelect(station.id)}
                  className={`flex w-full flex-col items-start gap-1 px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-inset ${
                    stopIndex !== undefined ? 'bg-warning-wash' : 'bg-white hover:bg-wash'
                  } ${active ? 'ring-2 ring-action ring-inset' : ''}`}
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-ink">{station.name}</span>
                    {stopIndex !== undefined && <span className="badge">Arrêt n°{stopIndex + 1}</span>}
                  </span>
                  <span className="text-sm text-body">
                    {formatKm(station.progressKm)} du départ · {station.powerKw} kW
                    {station.lateralKm >= 1 &&
                      ` · à ${station.lateralKm.toFixed(1).replace('.', ',')} km du trajet`}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
