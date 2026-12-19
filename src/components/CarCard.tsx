import { useState } from 'react'
import byd from '../assets/car/byd.webp'
import bydBack from '../assets/car/byd-back.webp'
import bydFront from '../assets/car/byd-front.webp'
import bydSide from '../assets/car/byd-side.webp'
import { rangeKm } from '../lib/battery'
import { formatKm, formatPercent } from '../lib/format'
import type { Car } from '../lib/types'

const views = [
  { src: byd, label: '3/4 avant' },
  { src: bydFront, label: 'Face' },
  { src: bydSide, label: 'Profil' },
  { src: bydBack, label: 'Arrière' },
]

interface CarCardProps {
  car: Car
  soc: number
  onSocChange: (soc: number) => void
}

export default function CarCard({ car, soc, onSocChange }: CarCardProps) {
  const [viewIndex, setViewIndex] = useState(0)
  const view = views[viewIndex]

  return (
    <section className="card">
      <div className="media-stage flex h-[180px] items-center justify-center">
        <img
          src={view.src}
          alt={`BYD Dolphin Surf — ${view.label}`}
          className="h-[176px] w-full object-contain"
        />
      </div>

      <div className="mt-3 grid grid-cols-4 overflow-hidden rounded-lg border border-control-edge bg-wash">
        {views.map((item, index) => (
          <button
            key={item.label}
            type="button"
            aria-pressed={index === viewIndex}
            onClick={() => setViewIndex(index)}
            className={`h-9 border-r border-control-edge px-1 text-xs font-medium transition-colors last:border-r-0 ${
              index === viewIndex
                ? 'bg-ink text-white'
                : 'bg-white text-body hover:bg-wash'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-5 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs text-muted">Véhicule</p>
          <h2 className="mt-1 text-[20px] font-medium">{car.label}</h2>
        </div>
        <span className="badge shrink-0">{car.chemistry}</span>
      </div>

      <div className="mt-5 grid grid-cols-[1fr_1fr] border-y border-rule py-4">
        <div className="border-r border-rule pr-4">
          <p className="text-xs text-muted">Charge</p>
          <p className="mt-1 text-[32px] font-medium leading-none tabular-nums text-ink">
            {formatPercent(soc)}
          </p>
        </div>
        <div className="pl-4">
          <p className="text-xs text-muted">Autonomie</p>
          <p className="mt-1 text-[32px] font-medium leading-none tabular-nums text-ink">
            {formatKm(rangeKm(car, soc))}
          </p>
        </div>
      </div>

      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-stage-shade"
        role="progressbar"
        aria-label="Niveau de charge de la batterie"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={soc}
      >
        <div
          className="h-full rounded-full bg-action"
          style={{ width: `${soc}%` }}
        />
      </div>

      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={soc}
        onChange={(event) => onSocChange(Number(event.target.value))}
        aria-label="Charge actuelle de la batterie"
        className="mt-4 w-full accent-action"
      />
      <div className="flex justify-between text-xs text-body/70">
        <span>0 %</span>
        <span>100 %</span>
      </div>

      <p className="mt-4 text-xs text-body/60">
        Voiture connectée (simulation) — données fictives
      </p>
    </section>
  )
}
