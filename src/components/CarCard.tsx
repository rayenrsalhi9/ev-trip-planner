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
      <div className="media-stage">
        <img
          src={view.src}
          alt={`BYD Dolphin Surf — ${view.label}`}
          className="max-h-44 w-full object-contain"
        />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {views.map((item, index) => (
          <button
            key={item.label}
            type="button"
            aria-pressed={index === viewIndex}
            onClick={() => setViewIndex(index)}
            className={`h-8 rounded-full border px-3 text-xs font-medium transition-colors ${
              index === viewIndex
                ? 'border-ink bg-ink text-white'
                : 'border-control-edge bg-white text-ink hover:border-ink'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <h2 className="text-[22px] font-bold">{car.label}</h2>
        <span className="badge">Batterie {car.chemistry}</span>
      </div>

      <p className="mt-5 text-[56px] font-bold leading-none tracking-[-0.01em] text-ink">
        {formatPercent(soc)}
      </p>
      <p className="mt-2 text-sm text-body">Charge actuelle de la batterie</p>
      <p className="mt-1 text-body">
        Autonomie estimée : {formatKm(rangeKm(car, soc))}
      </p>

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
