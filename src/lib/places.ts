import type { Place } from './types'

const ARABIC_TATWEEL_AND_MARKS = /[\u064B-\u065F\u0670\u0640]/g

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(ARABIC_TATWEEL_AND_MARKS, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

export function searchPlaces(places: Place[], query: string, limit = 40): Place[] {
  const tokens = normalizeText(query).split(' ').filter(Boolean)
  return places
    .filter((place) => {
      if (tokens.length === 0) return true
      const haystack = normalizeText(
        `${place.name} ${place.governorate} ${place.nameAr} ${place.governorateAr}`,
      )
      return tokens.every((token) => haystack.includes(token))
    })
    .sort(
      (a, b) => compare(a.governorate, b.governorate) || compare(a.name, b.name),
    )
    .slice(0, limit)
}

function pickMain(governorate: string, group: Place[]): Place {
  const normalizedGovernorate = normalizeText(governorate)
  const ville = group.find(
    (place) => normalizeText(place.name) === `${normalizedGovernorate} ville`,
  )
  if (ville) return ville
  const prefixed = group.filter((place) =>
    normalizeText(place.name).startsWith(normalizedGovernorate),
  )
  const pool = prefixed.length > 0 ? prefixed : group
  return pool.reduce((best, place) =>
    place.localityCount > best.localityCount ? place : best,
  )
}

export function mainPlaces(places: Place[]): Place[] {
  const byGovernorate = new Map<string, Place[]>()
  for (const place of places) {
    const group = byGovernorate.get(place.governorate) ?? []
    group.push(place)
    byGovernorate.set(place.governorate, group)
  }
  return [...byGovernorate.entries()]
    .sort(([a], [b]) => compare(a, b))
    .map(([governorate, group]) => pickMain(governorate, group))
}
