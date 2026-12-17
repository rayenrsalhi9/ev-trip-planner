import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildMunicipalities, generateStations, STATION_COUNTS, titleCase } from './generate-data';
import type { RawGovernorate } from '../src/lib/types';

const raw: RawGovernorate[] = [
  { Name: 'ARIANA', NameAr: 'أريانة', Value: 'ARIANA', Delegations: [
    { Name: 'ARIANA VILLE (Residence Kortoba)', NameAr: 'أريانة المدينة (إقامة قرطبة)', Value: 'ARIANA VILLE', PostalCode: '2058', Latitude: 36.866, Longitude: 10.194 },
    { Name: 'ARIANA VILLE (Centre)', NameAr: 'أريانة المدينة (المركز)', Value: 'ARIANA VILLE', PostalCode: '2058', Latitude: 36.86, Longitude: 10.19 },
    { Name: 'RAOUED (Centre)', NameAr: 'رواد (المركز)', Value: 'RAOUED', PostalCode: '2056', Latitude: 36.95, Longitude: 10.25 },
  ]},
  { Name: 'KEBILI', NameAr: 'قبلي', Value: 'KEBILI', Delegations: [
    { Name: 'KEBILI (Centre)', NameAr: 'قبلي (المركز)', Value: 'KEBILI', PostalCode: '4200', Latitude: 33.7, Longitude: 8.97 },
    { Name: 'KEBILI (Nord)', NameAr: 'قبلي (الشمال)', Value: 'KEBILI', PostalCode: '4200', Latitude: 33.72, Longitude: 8.98 },
  ]},
];

it('titleCase normalises API names', () => {
  expect(titleCase('SOUSSE VILLE')).toBe('Sousse Ville');
  expect(titleCase('BEN AROUS')).toBe('Ben Arous');
});

it('buildMunicipalities groups delegations into places with cleaned Arabic names', () => {
  const m = buildMunicipalities(raw);
  expect(m.places).toHaveLength(3);
  const ariana = m.places.find((p) => p.id === 'ARIANA::ARIANA VILLE')!;
  expect(ariana).toMatchObject({ name: 'Ariana Ville', nameAr: 'أريانة المدينة', governorate: 'Ariana', localityCount: 2 });
  expect(ariana.lat).toBeCloseTo(36.866);
  expect(m.localities).toHaveLength(5);
  expect(m.localities[0].delegation).toBe('Ariana Ville');
});

it('generateStations is deterministic, respects counts, main-city share and locality coordinates', () => {
  const m = buildMunicipalities(raw);
  const a = generateStations(m, 42);
  expect(a).toEqual(generateStations(m, 42));
  expect(a).not.toEqual(generateStations(m, 43));
  const ariana = a.filter((s) => s.governorate === 'Ariana');
  expect(ariana).toHaveLength(STATION_COUNTS.ARIANA);
  expect(ariana.filter((s) => s.delegation === 'Ariana Ville')).toHaveLength(Math.round(STATION_COUNTS.ARIANA * 0.55));
  expect(a.filter((s) => s.governorate === 'Kebili')).toHaveLength(STATION_COUNTS.KEBILI);
  for (const s of a) {
    expect([22, 50, 150]).toContain(s.powerKw);
    expect(m.localities.some((l) => l.lat === s.lat && l.lng === s.lng && l.governorate === s.governorate)).toBe(true);
  }
});

it('committed data files satisfy invariants', () => {
  const m = JSON.parse(readFileSync('public/data/municipalities.json', 'utf8'));
  const stations = JSON.parse(readFileSync('public/data/stations.json', 'utf8'));
  const car = JSON.parse(readFileSync('public/data/car.json', 'utf8'));
  expect(m.governorates).toHaveLength(24);
  expect(m.places).toHaveLength(261);
  expect(m.localities).toHaveLength(4790);
  expect(stations).toHaveLength(183);
  for (const [gov, count] of Object.entries(STATION_COUNTS)) {
    expect(stations.filter((s: { governorate: string }) => s.governorate === titleCase(gov))).toHaveLength(count);
  }
  for (const s of stations) {
    expect(s.lat).toBeGreaterThan(30); expect(s.lat).toBeLessThan(38);
    expect(s.lng).toBeGreaterThan(7); expect(s.lng).toBeLessThan(12);
  }
  expect(car).toEqual({
    label: 'BYD Dolphin Surf', chemistry: 'Lithium-ion (Li-ion)', capacityKwh: 43.2,
    consumptionKwhPer100Km: 13.4, defaultSoc: 60, reservePercent: 10,
  });
});
