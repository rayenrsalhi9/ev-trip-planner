import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import type {
  Car,
  Locality,
  MunicipalityData,
  Place,
  RawGovernorate,
  RawLocality,
  Station,
  StationPowerKw,
} from '../src/lib/types';

export const SEED = 20261217;

export const STATION_COUNTS: Record<string, number> = {
  ARIANA: 12,
  BEJA: 5,
  'BEN AROUS': 12,
  BIZERTE: 8,
  GABES: 6,
  GAFSA: 6,
  JENDOUBA: 5,
  KAIROUAN: 8,
  KASSERINE: 4,
  KEBILI: 3,
  KEF: 4,
  MAHDIA: 6,
  MANNOUBA: 8,
  MEDENINE: 6,
  MONASTIR: 8,
  NABEUL: 10,
  SFAX: 16,
  'SIDI BOUZID': 4,
  SILIANA: 3,
  SOUSSE: 16,
  TATAOUINE: 3,
  TOZEUR: 4,
  TUNIS: 22,
  ZAGHOUAN: 4,
};

const MAIN_PLACE_SHARE = 0.55;
const TIER_1 = new Set([
  'TUNIS', 'ARIANA', 'BEN AROUS', 'MANNOUBA', 'SOUSSE', 'SFAX',
  'NABEUL', 'MONASTIR', 'BIZERTE', 'MAHDIA', 'MEDENINE', 'GABES',
]);
const TIER_3 = new Set(['KEBILI', 'TATAOUINE']);
// 22 / 50 / 150 kW shares per tier
const POWER_MIX: Array<[number, number, number]> = [
  [0.2, 0.5, 0.3],
  [0.4, 0.45, 0.15],
  [0.65, 0.3, 0.05],
];

const CAR: Car = {
  label: 'BYD Dolphin Surf',
  chemistry: 'Lithium-ion (Li-ion)',
  capacityKwh: 43.2,
  consumptionKwhPer100Km: 13.4,
  defaultSoc: 60,
  reservePercent: 10,
};

const API_URL = 'https://tn-municipality-api.vercel.app/api/municipalities';

export function titleCase(value: string): string {
  return value
    .toLowerCase()
    .replace(/(^|[\s(])(\p{L})/gu, (_match, prefix: string, letter: string) => prefix + letter.toUpperCase())
    .replace(/\s+/g, ' ');
}

function stripParenthetical(value: string): string {
  return value.replace(/\([^)]*\)/g, '').replace(/[()]/g, '').replace(/\s+/g, ' ').trim();
}

function mean(values: number[]): number {
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

const CORRUPT_LOCALITY_NAMES: Record<string, string> = {
  'MANNOUBA::EL BATTAN::EL BATTAN (Ferme NÂ¦7)': 'EL BATTAN (Ferme N°7)',
  'TUNIS::SIDI EL BECHIR::SIDI EL BECHIR (Maakel EzzaÂ¤M)':
    'SIDI EL BECHIR (Maakel Ezzaïm)',
};

const CORRUPT_LOCALITY_NAME_AR: Record<string, string> = {
  'ARIANA::SIDI THABET::SIDI THABET (Bejaoua 2)': 'سيدي ثابت (بجاوة 2)',
};

function repairLocality(govValue: string, loc: RawLocality): RawLocality {
  const key = `${govValue}::${loc.Value}::${loc.Name}`;
  const name = CORRUPT_LOCALITY_NAMES[key] ?? loc.Name;
  let nameAr = CORRUPT_LOCALITY_NAME_AR[key] ?? loc.NameAr;
  // Moknine localities were mislabelled with the Monastir governorate name.
  if (govValue === 'MONASTIR' && loc.Value === 'MOKNINE' && nameAr.startsWith('المنستير')) {
    nameAr = `المكنين${nameAr.slice('المنستير'.length)}`;
  }
  return name === loc.Name && nameAr === loc.NameAr ? loc : { ...loc, Name: name, NameAr: nameAr };
}

export function buildMunicipalities(raw: RawGovernorate[]): MunicipalityData {
  const governorates = raw.map((gov) => ({ name: titleCase(gov.Name), nameAr: gov.NameAr }));
  const places: Place[] = [];
  const localities: Locality[] = [];

  function toLocality(loc: RawLocality, governorate: string): Locality {
    return {
      name: titleCase(loc.Name),
      nameAr: loc.NameAr,
      postalCode: loc.PostalCode,
      lat: loc.Latitude,
      lng: loc.Longitude,
      delegation: titleCase(loc.Value),
      governorate,
    };
  }

  for (const gov of raw) {
    const governorate = titleCase(gov.Name);
    const byDelegation = new Map<string, RawLocality[]>();
    for (const sourceLoc of gov.Delegations) {
      const loc = repairLocality(gov.Value, sourceLoc);
      localities.push(toLocality(loc, governorate));
      const group = byDelegation.get(loc.Value) ?? [];
      group.push(loc);
      byDelegation.set(loc.Value, group);
    }
    for (const [value, group] of byDelegation) {
      const centreLat = mean(group.map((l) => l.Latitude));
      const centreLng = mean(group.map((l) => l.Longitude));
      let nearest = group[0];
      let nearestDistance = Infinity;
      for (const loc of group) {
        const distance = (loc.Latitude - centreLat) ** 2 + (loc.Longitude - centreLng) ** 2;
        if (distance < nearestDistance) {
          nearest = loc;
          nearestDistance = distance;
        }
      }
      places.push({
        id: `${gov.Value}::${value}`,
        name: titleCase(value),
        nameAr: stripParenthetical(group[0].NameAr) || group[0].NameAr.trim(),
        governorate,
        governorateAr: gov.NameAr,
        lat: nearest.Latitude,
        lng: nearest.Longitude,
        localityCount: group.length,
      });
    }
  }

  return { governorates, places, localities };
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mainPlaceOf(governorate: string, places: Place[]): Place {
  const ville = places.find((p) => p.name.toLowerCase() === `${governorate} ville`.toLowerCase());
  if (ville) return ville;
  // Several delegations can share the governorate prefix (e.g. "Kebili Nord"/"Kebili Sud").
  const prefixMatches = places.filter((p) => p.name.toLowerCase().startsWith(governorate.toLowerCase()));
  if (prefixMatches.length > 0) {
    return prefixMatches.reduce((best, p) => (p.localityCount > best.localityCount ? p : best));
  }
  return places.reduce((best, p) => (p.localityCount > best.localityCount ? p : best), places[0]);
}

function weightedPick(rng: () => number, places: Place[]): Place {
  const total = places.reduce((sum, p) => sum + p.localityCount, 0);
  let target = rng() * total;
  for (const place of places) {
    target -= place.localityCount;
    if (target < 0) return place;
  }
  return places[places.length - 1];
}

function pickPowerKw(rng: () => number, governorate: string): StationPowerKw {
  const tier = TIER_1.has(governorate) ? 0 : TIER_3.has(governorate) ? 2 : 1;
  const [low, mid] = POWER_MIX[tier];
  const draw = rng();
  return draw < low ? 22 : draw < low + mid ? 50 : 150;
}

export function generateStations(municipalities: MunicipalityData, seed = SEED): Station[] {
  const rng = mulberry32(seed);
  const localitiesByPlace = new Map<string, typeof municipalities.localities>();
  for (const locality of municipalities.localities) {
    const key = `${locality.governorate}::${locality.delegation}`;
    const list = localitiesByPlace.get(key) ?? [];
    list.push(locality);
    localitiesByPlace.set(key, list);
  }

  const placesByGovernorate = new Map<string, Place[]>();
  for (const place of municipalities.places) {
    const list = placesByGovernorate.get(place.governorate) ?? [];
    list.push(place);
    placesByGovernorate.set(place.governorate, list);
  }

  const stations: Station[] = [];
  const nameCounters = new Map<string, number>();
  for (const [governorate, places] of placesByGovernorate) {
    const count = STATION_COUNTS[governorate.toUpperCase()] ?? 0;
    if (count === 0) continue;
    const main = mainPlaceOf(governorate, places);
    const others = places.filter((p) => p !== main);
    const mainCount = Math.round(count * MAIN_PLACE_SHARE);
    const targets: Place[] = [];
    for (let i = 0; i < count; i++) {
      targets.push(i < mainCount || others.length === 0 ? main : weightedPick(rng, others));
    }
    for (const place of targets) {
      const localities = localitiesByPlace.get(`${place.governorate}::${place.name}`) ?? [];
      const locality = localities[Math.floor(rng() * localities.length)];
      const counter = (nameCounters.get(place.id) ?? 0) + 1;
      nameCounters.set(place.id, counter);
      stations.push({
        id: `st-${String(stations.length + 1).padStart(3, '0')}`,
        name: `Borne ${place.name} ${counter}`,
        governorate: place.governorate,
        delegation: place.name,
        locality: locality.name,
        lat: locality.lat,
        lng: locality.lng,
        powerKw: pickPowerKw(rng, governorate.toUpperCase()),
      });
    }
  }
  return stations;
}

// --- informational coverage summary (straight-line, informational only) ---

const KM_PER_DEG_LAT = 110.57;
const KM_PER_DEG_LNG = 111.32 * Math.cos((34 * Math.PI) / 180);

function toKm(point: { lat: number; lng: number }): [number, number] {
  return [point.lng * KM_PER_DEG_LNG, point.lat * KM_PER_DEG_LAT];
}

function segmentDistanceKm(point: { lat: number; lng: number }, from: { lat: number; lng: number }, to: { lat: number; lng: number }): number {
  const [px, py] = toKm(point);
  const [ax, ay] = toKm(from);
  const [bx, by] = toKm(to);
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function segmentProgressKm(point: { lat: number; lng: number }, from: { lat: number; lng: number }, to: { lat: number; lng: number }): number {
  const [px, py] = toKm(point);
  const [ax, ay] = toKm(from);
  const [bx, by] = toKm(to);
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSq));
  return t * Math.sqrt(lengthSq);
}

function reportCoverage(municipalities: MunicipalityData, stations: Station[], pairs: Array<[string, string]>): void {
  console.log('\nReference trips (straight-line corridor, informational only):');
  for (const [fromGov, toGov] of pairs) {
    const fromPlaces = municipalities.places.filter((p) => p.governorate === fromGov);
    const toPlaces = municipalities.places.filter((p) => p.governorate === toGov);
    if (fromPlaces.length === 0 || toPlaces.length === 0) continue;
    const from = mainPlaceOf(fromGov, fromPlaces);
    const to = mainPlaceOf(toGov, toPlaces);
    const [ax, ay] = toKm(from);
    const [bx, by] = toKm(to);
    const lengthKm = Math.hypot(bx - ax, by - ay);
    const corridor = stations
      .filter((s) => segmentDistanceKm(s, from, to) <= 15)
      .map((s) => ({ station: s, progressKm: segmentProgressKm(s, from, to) }))
      .sort((a, b) => a.progressKm - b.progressKm);
    let previous = 0;
    let maxGap = 0;
    for (const entry of corridor) {
      maxGap = Math.max(maxGap, entry.progressKm - previous);
      previous = entry.progressKm;
    }
    maxGap = Math.max(maxGap, lengthKm - previous);
    const stops = corridor.map((e) => `${e.station.name}@${e.progressKm.toFixed(0)}km`).join(', ');
    console.log(
      `${from.name} → ${to.name}: ${lengthKm.toFixed(0)} km, max gap ${maxGap.toFixed(0)} km, ${corridor.length} stations within 15 km: ${stops}`
    );
  }
}

async function main(): Promise<void> {
  const response = await fetch(API_URL);
  if (!response.ok) throw new Error(`municipality API returned ${response.status}`);
  const raw = (await response.json()) as RawGovernorate[];
  if (raw.length !== 24) throw new Error(`expected 24 governorates, got ${raw.length}`);

  const municipalities = buildMunicipalities(raw);
  const stations = generateStations(municipalities);

  mkdirSync('public/data', { recursive: true });
  writeFileSync('public/data/municipalities.json', JSON.stringify(municipalities, null, 2) + '\n');
  writeFileSync('public/data/stations.json', JSON.stringify(stations, null, 2) + '\n');
  writeFileSync('public/data/car.json', JSON.stringify(CAR, null, 2) + '\n');

  console.log(`Governorates: ${municipalities.governorates.length}, places: ${municipalities.places.length}, localities: ${municipalities.localities.length}`);
  for (const [gov, count] of Object.entries(STATION_COUNTS)) {
    const generated = stations.filter((s) => s.governorate === titleCase(gov)).length;
    console.log(`${titleCase(gov)}: ${generated}/${count}${generated === count ? '' : '  <-- MISMATCH'}`);
  }
  console.log(`Stations: ${stations.length}`);
  reportCoverage(municipalities, stations, [
    ['Tunis', 'Medenine'],
    ['Tunis', 'Tozeur'],
    ['Sousse', 'Sfax'],
    ['Tunis', 'Tataouine'],
  ]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
