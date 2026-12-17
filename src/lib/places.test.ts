import { describe, expect, it } from 'vitest'
import { mainPlaces, normalizeText, searchPlaces } from './places'
import type { Place } from './types'

const places: Place[] = [
  {
    id: 'sfax-ville',
    name: 'Sfax Ville',
    nameAr: 'صفاقس المدينة',
    governorate: 'Sfax',
    governorateAr: 'صفاقس',
    lat: 34.7406,
    lng: 10.7603,
    localityCount: 48,
  },
  {
    id: 'agareb',
    name: 'Agareb',
    nameAr: 'عقارب',
    governorate: 'Sfax',
    governorateAr: 'صفاقس',
    lat: 34.7422,
    lng: 10.5264,
    localityCount: 6,
  },
  {
    id: 'sousse-ville',
    name: 'Sousse Ville',
    nameAr: 'سوسة المدينة',
    governorate: 'Sousse',
    governorateAr: 'سوسة',
    lat: 35.8256,
    lng: 10.6388,
    localityCount: 32,
  },
  {
    id: 'beja-nord',
    name: 'Beja Nord',
    nameAr: 'باجة',
    governorate: 'Beja',
    governorateAr: 'باجة',
    lat: 36.7256,
    lng: 9.1817,
    localityCount: 20,
  },
]

function names(results: Place[]): string[] {
  return results.map((place) => place.name)
}

describe('normalizeText', () => {
  it('lowercases, strips accents and trims', () => {
    expect(normalizeText('  Béja  ')).toBe('beja')
    expect(normalizeText('BÉJA')).toBe('beja')
  })

  it('keeps Arabic script unchanged', () => {
    expect(normalizeText('صفاقس')).toBe('صفاقس')
  })

  it('removes Arabic diacritics and tatweel', () => {
    expect(normalizeText('صَفَاقِس')).toBe('صفاقس')
    expect(normalizeText('صفــاقس')).toBe('صفاقس')
  })

  it('collapses inner whitespace', () => {
    expect(normalizeText('  Sfax   Ville ')).toBe('sfax ville')
  })
})

describe('searchPlaces', () => {
  it('finds both Sfax places by Latin query', () => {
    expect(names(searchPlaces(places, 'sfax'))).toEqual(['Agareb', 'Sfax Ville'])
  })

  it('finds both Sfax places by Arabic query', () => {
    expect(names(searchPlaces(places, 'صفاقس'))).toEqual(['Agareb', 'Sfax Ville'])
  })

  it('matches Arabic queries that carry diacritics', () => {
    expect(names(searchPlaces(places, 'صَفَاقِس'))).toEqual(['Agareb', 'Sfax Ville'])
  })

  it('finds Sousse Ville only', () => {
    expect(names(searchPlaces(places, 'sousse'))).toEqual(['Sousse Ville'])
  })

  it('ignores accents and case in the query', () => {
    expect(names(searchPlaces(places, 'Béja'))).toEqual(['Beja Nord'])
    expect(names(searchPlaces(places, 'BEJA'))).toEqual(['Beja Nord'])
  })

  it('ignores leading and trailing spaces in the query', () => {
    expect(names(searchPlaces(places, '  sfax  '))).toEqual(['Agareb', 'Sfax Ville'])
  })

  it('requires every query token to match', () => {
    expect(names(searchPlaces(places, 'sfax ville'))).toEqual(['Sfax Ville'])
  })

  it('returns an empty array for an unknown query', () => {
    expect(searchPlaces(places, 'zzz')).toEqual([])
  })

  it('returns every place for an empty or whitespace-only query', () => {
    expect(searchPlaces(places, '')).toHaveLength(places.length)
    expect(searchPlaces(places, '   ')).toHaveLength(places.length)
  })

  it('honours the limit', () => {
    expect(searchPlaces(places, '', 1)).toHaveLength(1)
    expect(searchPlaces(places, 'sfax', 1)).toHaveLength(1)
    expect(searchPlaces(places, 'sfax', 0)).toHaveLength(0)
  })

  it('returns no duplicates', () => {
    const results = searchPlaces(places, 'sfax')
    expect(new Set(results.map((place) => place.id)).size).toBe(results.length)
  })

  it('handles an empty place list', () => {
    expect(searchPlaces([], 'sfax')).toEqual([])
    expect(searchPlaces([], '')).toEqual([])
  })
})

describe('mainPlaces', () => {
  it('returns one place per governorate', () => {
    expect(names(mainPlaces(places))).toEqual(['Beja Nord', 'Sfax Ville', 'Sousse Ville'])
  })

  it('prefers the governorate "Ville" place over one with more localities', () => {
    const sousse: Place[] = [
      places[2],
      { ...places[2], id: 'sousse-sud', name: 'Sousse Sud', nameAr: 'سوسة الجنوبية', localityCount: 99 },
    ]
    expect(names(mainPlaces(sousse))).toEqual(['Sousse Ville'])
  })

  it('falls back to the place starting with the governorate name, then to the largest', () => {
    const kairouan: Place[] = [
      { ...places[0], id: 'kairouan-nord', name: 'Kairouan Nord', governorate: 'Kairouan', localityCount: 20 },
      { ...places[0], id: 'kairouan-sud', name: 'Kairouan Sud', governorate: 'Kairouan', localityCount: 90 },
      { ...places[0], id: 'autre', name: 'Haffouz', governorate: 'Kairouan', localityCount: 120 },
      { ...places[0], id: 'sfax-2', name: 'Sfax Ville', governorate: 'Sfax', localityCount: 48 },
    ]
    expect(names(mainPlaces(kairouan))).toEqual(['Kairouan Sud', 'Sfax Ville'])
  })

  it('returns an empty array for no places', () => {
    expect(mainPlaces([])).toEqual([])
  })
})
