import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadAppData } from './data'

const municipalities = {
  governorates: [{ name: 'Ariana', nameAr: 'أريانة' }],
  places: [
    {
      id: 'pl-1',
      name: 'Ariana Ville',
      nameAr: 'أريانة المدينة',
      governorate: 'Ariana',
      governorateAr: 'أريانة',
      lat: 36.86,
      lng: 10.19,
      localityCount: 1,
    },
  ],
  localities: [],
}

const stations = [
  {
    id: 'st-001',
    name: 'Borne Ariana Ville 1',
    governorate: 'Ariana',
    delegation: 'Ariana Ville',
    locality: 'Ariana Ville (Ariana)',
    lat: 36.861327,
    lng: 10.1934,
    powerKw: 50,
  },
]

const car = {
  label: 'BYD Dolphin Surf',
  chemistry: 'Lithium-ion (Li-ion)',
  capacityKwh: 43.2,
  consumptionKwhPer100Km: 13.4,
  defaultSoc: 60,
  reservePercent: 10,
}

const byFile: Record<string, unknown> = {
  'municipalities.json': municipalities,
  'stations.json': stations,
  'car.json': car,
}

function okResponse(body: unknown) {
  return { ok: true, json: async () => body } as unknown as Response
}

describe('loadAppData', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchMock = vi.fn(async (url: string) => okResponse(byFile[url.split('/').pop() ?? '']))
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads municipalities, stations and car from the static data files', async () => {
    const data = await loadAppData()

    expect(data).toEqual({ municipalities, stations, car })
    const urls = fetchMock.mock.calls.map(([url]) => url as string)
    expect(urls).toHaveLength(3)
    for (const file of ['municipalities.json', 'stations.json', 'car.json']) {
      expect(urls.some((url) => url.endsWith(`data/${file}`))).toBe(true)
    }
  })

  it('rejects with an Error when a response is not ok', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith('data/stations.json')
        ? ({ ok: false, status: 404 } as unknown as Response)
        : okResponse(byFile[url.split('/').pop() ?? '']),
    )

    await expect(loadAppData()).rejects.toBeInstanceOf(Error)
  })

  it('rejects when the network request fails', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(loadAppData()).rejects.toBeInstanceOf(Error)
  })
})
