import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import CarCard from './components/CarCard'
import Itinerary from './components/Itinerary'
import MapView from './components/MapView'
import StationList from './components/StationList'
import TripForm from './components/TripForm'
import VerdictBanner from './components/VerdictBanner'
import logo from './assets/brand/logo-horizontal-color.svg'
import { tripCheck } from './lib/battery'
import { findCorridorStations } from './lib/corridor'
import { loadAppData } from './lib/data'
import { fetchRoute } from './lib/osrm'
import type { AppData, Place, PlannedTrip } from './lib/types'

export default function App() {
  const [data, setData] = useState<AppData | null>(null)
  const [dataError, setDataError] = useState(false)
  const [soc, setSoc] = useState(0)
  const [from, setFrom] = useState<Place | null>(null)
  const [to, setTo] = useState<Place | null>(null)
  const [planning, setPlanning] = useState(false)
  const [planError, setPlanError] = useState<string | null>(null)
  const [planned, setPlanned] = useState<PlannedTrip | null>(null)
  const [activeStationId, setActiveStationId] = useState<string | null>(null)
  const [stationActivation, setStationActivation] = useState(0)
  const requestIdRef = useRef(0)
  const loadIdRef = useRef(0)

  const load = useCallback(() => {
    const id = ++loadIdRef.current
    setDataError(false)
    loadAppData()
      .then((loaded) => {
        if (id !== loadIdRef.current) return
        setDataError(false)
        setData(loaded)
        setSoc(loaded.car.defaultSoc)
      })
      .catch(() => {
        if (id === loadIdRef.current) setDataError(true)
      })
  }, [])

  useEffect(() => {
    load()
    return () => {
      loadIdRef.current++
    }
  }, [load])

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
      setActiveStationId(null)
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

  const handleStationSelect = (id: string) => {
    setActiveStationId(id)
    setStationActivation((value) => value + 1)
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
    <div className="min-h-screen bg-wash">
      <header className="app-header sticky top-0 z-40 h-16 border-b border-rule">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between px-4 lg:px-8">
          <a href="./" aria-label="Trajet Électrique — Accueil" className="inline-flex items-center">
            <img src={logo} alt="" className="h-9 w-auto" />
          </a>
          <div className="flex items-center gap-2 text-sm text-body">
            <span className="h-2 w-2 rounded-full border border-white bg-action shadow-[0_0_0_1px_rgba(0,122,252,0.18)]" />
            Tunisie
          </div>
        </div>
      </header>
      <main className="mx-auto grid max-w-[1440px] grid-cols-1 items-start gap-4 px-4 py-4 lg:grid-cols-[392px_minmax(0,1fr)] lg:gap-6 lg:px-8 lg:py-6">
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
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
          {!planned && (
            <p className="text-sm text-body/70">
              Choisissez un départ et une destination, puis planifiez votre trajet.
            </p>
          )}
          {planned && result && (
            <div className="contents lg:flex lg:flex-col lg:gap-4">
              <VerdictBanner result={result} reservePercent={data.car.reservePercent} />
              <div className="order-[6]">
                <Itinerary planned={planned} result={result} startSoc={soc} />
              </div>
              <div className="order-[7]">
                <StationList
                  planned={planned}
                  result={result}
                  activeStationId={activeStationId}
                  onStationSelect={handleStationSelect}
                />
              </div>
            </div>
          )}
        </div>
        <section className="media-stage isolate order-[5] h-[380px] w-full min-w-0 lg:sticky lg:top-[88px] lg:order-none lg:col-start-2 lg:row-start-1 lg:h-[calc(100vh-64px-48px)] lg:min-h-[520px]">
          <MapView
            places={data.municipalities.places}
            localities={data.municipalities.localities}
            planned={planned}
            result={result}
            activeStationId={activeStationId}
            stationActivation={stationActivation}
            onStationSelect={handleStationSelect}
          />
        </section>
      </main>
    </div>
  )
}
