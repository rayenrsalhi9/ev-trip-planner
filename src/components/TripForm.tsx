import PlacePicker from './PlacePicker'
import type { Place } from '../lib/types'

interface TripFormProps {
  places: Place[]
  from: Place | null
  to: Place | null
  onFromChange: (place: Place | null) => void
  onToChange: (place: Place | null) => void
  onSwap: () => void
  onPlan: () => void
  planning: boolean
  canPlan: boolean
}

export default function TripForm({
  places,
  from,
  to,
  onFromChange,
  onToChange,
  onSwap,
  onPlan,
  planning,
  canPlan,
}: TripFormProps) {
  return (
    <section className="card">
      <div className="flex items-center justify-between">
        <h2 className="text-[20px] font-medium">Planifier un trajet</h2>
        <span className="text-xs text-muted">Étapes 1–2</span>
      </div>

      <div className="mt-5">
        <PlacePicker label="Départ" places={places} value={from} onChange={onFromChange} />
      </div>

      <div className="-my-1 flex justify-end pr-1">
        <button
          type="button"
          aria-label="Inverser le départ et la destination"
          onClick={onSwap}
          className="relative z-10 flex h-9 w-9 items-center justify-center rounded-lg border border-control-edge bg-white text-body shadow-[0_1px_2px_rgba(51,57,67,0.06)] hover:border-ink hover:text-ink"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M7 4v16m0 0-3-3m3 3 3-3M17 20V4m0 0-3 3m3-3 3 3" />
          </svg>
        </button>
      </div>

      <PlacePicker label="Destination" places={places} value={to} onChange={onToChange} />

      {from && to && from.id === to.id && (
        <p className="mt-2 text-sm text-warning-text">Choisissez deux lieux différents.</p>
      )}

      <button
        type="button"
        className="btn-primary mt-4 w-full"
        disabled={!canPlan || planning}
        onClick={onPlan}
      >
        {planning ? 'Planification…' : 'Planifier le trajet'}
      </button>
    </section>
  )
}
