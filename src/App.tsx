import { useCallback, useEffect, useState } from 'react'
import MapView from './components/MapView'
import { loadAppData } from './lib/data'
import type { AppData } from './lib/types'

export default function App() {
  const [data, setData] = useState<AppData | null>(null)
  const [dataError, setDataError] = useState(false)
  const [, setSoc] = useState(0)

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
        <section className="card">
          <h1 className="text-[28px] font-bold">Planificateur de trajet</h1>
        </section>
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
