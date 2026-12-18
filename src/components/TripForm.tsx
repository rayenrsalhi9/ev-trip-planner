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
      <h2 className="text-[22px] font-bold">Planifier un trajet</h2>

      <div className="mt-4">
        <PlacePicker label="Départ" places={places} value={from} onChange={onFromChange} />
      </div>

      <div className="my-1 flex justify-end">
        <button
          type="button"
          aria-label="Inverser le départ et la destination"
          onClick={onSwap}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-secondary-edge bg-white text-ink hover:border-ink"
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
