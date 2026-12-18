import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import CarCard from './components/CarCard'
import MapView from './components/MapView'
import TripForm from './components/TripForm'
import { tripCheck } from './lib/battery'
import { findCorridorStations } from './lib/corridor'
import { loadAppData } from './lib/data'
import { fetchRoute } from './lib/osrm'
import type { AppData, Place, PlannedTrip } from './lib/types'

const VERDICT_LABELS = {
  direct: 'Trajet direct possible.',
  stops: 'Arrêts de recharge nécessaires.',
  impossible: 'Trajet impossible avec la charge actuelle.',
} as const

export default function App() {
  const [data, setData] = useState<AppData | null>(null)
  const [dataError, setDataError] = useState(false)
  const [soc, setSoc] = useState(0)
  const [from, setFrom] = useState<Place | null>(null)
  const [to, setTo] = useState<Place | null>(null)
  const [planning, setPlanning] = useState(false)
  const [planError, setPlanError] = useState<string | null>(null)
  const [planned, setPlanned] = useState<PlannedTrip | null>(null)
  const requestIdRef = useRef(0)

  const load = useCallback(() => {
    setDataError(false)
    loadAppData()
      .then((loaded) => {
        setData(loaded)
        setSoc(loaded.car.defaultSoc)
      })
      .catch(() => setDataError(true))
  }, [])

  useEffect(load, [load])

  const canPlan = Boolean(from && to && from.id !== to.id)

  const handlePlan = async () => {
    if (!canPlan || !from || !to || !data) return
    const id = ++requestIdRef.current
    setPlanning(true)
    setPlanError(null)
    try {
      const route = await fetchRoute(from, to)
      if (id !== requestIdRef.current) return
      const corridor = findCorridorStations(route.geometry, route.distanceKm, data.stations)
      setPlanned({ from, to, route, corridor })
    } catch {
      if (id !== requestIdRef.current) return
      setPlanError(
        "Service d'itinéraire indisponible. Vérifiez votre connexion et réessayez.",
      )
    } finally {
      if (id === requestIdRef.current) setPlanning(false)
    }
  }

  const handleSwap = () => {
    setFrom(to)
    setTo(from)
  }

  const result = useMemo(
    () =>
      planned && data
        ? tripCheck({
            distanceKm: planned.route.distanceKm,
            corridor: planned.corridor,
            car: data.car,
            startSoc: soc,
          })
        : null,
    [planned, data, soc],
  )

  if (dataError) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 text-center">
        <p className="text-body">
          Impossible de charger les données de l'application.
        </p>
        <button type="button" className="btn-secondary" onClick={load}>
          Réessayer
        </button>
      </main>
    )
  }

  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4 text-center text-body">
        Chargement des données…
      </main>
    )
  }

  return (
    <div className="min-h-screen bg-white">
      <header className="h-[63px] border-b border-rule bg-white/77 backdrop-blur">
        <div className="mx-auto flex h-full max-w-[1440px] items-center gap-3 px-4 sm:px-[43.2px]">
          <span className="text-[19px] font-bold text-ink">
            Trajet Électrique
          </span>
          <span className="badge">Tunisie</span>
        </div>
      </header>
      <main className="mx-auto grid max-w-[1440px] items-start gap-6 px-4 py-6 sm:px-[43.2px] lg:grid-cols-[400px_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <CarCard car={data.car} soc={soc} onSocChange={setSoc} />
          <TripForm
            places={data.municipalities.places}
            from={from}
            to={to}
            onFromChange={setFrom}
            onToChange={setTo}
            onSwap={handleSwap}
            onPlan={handlePlan}
            planning={planning}
            canPlan={canPlan}
          />
          {planError && (
            <div
              role="alert"
              className="rounded-xl border border-warning-edge bg-warning-wash p-4 text-warning-text"
            >
              {planError}
            </div>
          )}
          {result && (
            <p role="status" className="rounded-xl border border-rule bg-wash p-4 text-body">
              {VERDICT_LABELS[result.verdict]}
            </p>
          )}
        </div>
        <section
          className="media-stage"
          style={{
            height: 'calc(100vh - 63px - 48px)',
            minHeight: 520,
          }}
        >
          <MapView
            places={data.municipalities.places}
            localities={data.municipalities.localities}
          />
        </section>
      </main>
    </div>
  )
}
