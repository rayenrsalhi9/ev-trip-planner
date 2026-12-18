import type { AppData } from './types'

async function loadJson<T>(file: string): Promise<T> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${file}`)
  if (!response.ok) {
    throw new Error(`Échec du chargement de ${file} (${response.status})`)
  }
  return (await response.json()) as T
}

export async function loadAppData(): Promise<AppData> {
  const [municipalities, stations, car] = await Promise.all([
    loadJson<AppData['municipalities']>('municipalities.json'),
    loadJson<AppData['stations']>('stations.json'),
    loadJson<AppData['car']>('car.json'),
  ])
  return { municipalities, stations, car }
}
