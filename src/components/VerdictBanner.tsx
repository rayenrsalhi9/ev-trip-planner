import { formatKm, formatPercent } from '../lib/format'
import type { TripCheckResult } from '../lib/battery'

const STYLES: Record<TripCheckResult['verdict'], string> = {
  direct: 'border-success-edge bg-success-wash text-success-text',
  stops: 'border-warning-edge bg-warning-wash text-warning-text',
  impossible: 'border-danger-edge bg-danger-wash text-danger-text',
}

const ICON_PATHS: Record<TripCheckResult['verdict'], string[]> = {
  direct: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', 'm8 12 3 3 5-6'],
  stops: ['M12 3 2 21h20L12 3Z', 'M12 10v5', 'M12 18h.01'],
  impossible: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', 'm9 9 6 6', 'm15 9-6 6'],
}

interface VerdictBannerProps {
  result: TripCheckResult
  reservePercent: number
}

export default function VerdictBanner({ result, reservePercent }: VerdictBannerProps) {
  const count = result.stops.length
  let title: string
  let detail: string

  if (result.verdict === 'direct') {
    title = 'Trajet faisable sans recharge'
    detail = `Arrivée prévue à ${formatPercent(result.finalArrivalSoc!)}`
  } else if (result.verdict === 'stops') {
    title = 'Recharge nécessaire'
    detail = `${count} arrêt${count > 1 ? 's' : ''} recommandé${count > 1 ? 's' : ''}`
  } else {
    title = 'Trajet impossible avec cette charge'
    const reachable = (result.failure?.fromProgressKm ?? 0) + (result.failure?.reachableKm ?? 0)
    detail = `Impossible d’atteindre la destination avant la réserve de ${reservePercent} %. En tenant compte des recharges intermédiaires, vous pouvez parcourir ≈ ${formatKm(reachable)} avec cette charge.`
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-start gap-3 rounded-xl border p-4 ${STYLES[result.verdict]}`}
    >
      <svg
        viewBox="0 0 24 24"
        className="mt-0.5 h-5 w-5 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {ICON_PATHS[result.verdict].map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
      <div>
        <p className="text-[15px] font-medium">{title}</p>
        <p className="mt-1 text-sm leading-5">{detail}</p>
        {result.lowStartWarning && (
          <p className="mt-1 text-sm">
            Charge de départ sous la réserve de {reservePercent} %.
          </p>
        )}
      </div>
    </div>
  )
}
