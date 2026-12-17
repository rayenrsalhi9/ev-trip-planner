# EV Trip Planner (Tunisia) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static French-language React app that plans a trip between two Tunisian places on a real road route, visualises a simulated BYD Dolphin Surf's lithium battery, and recommends fictional charging stops, deployed on GitHub Pages.

**Architecture:** Pure static Vite SPA. A dev-time script snapshots the municipality API and generates deterministic fictional stations into `public/data/*.json`. The browser calls public OSRM for the road route, then a pure two-pass trip-check function decides direct / stops / impossible and is re-run live from the charge slider. Leaflet + OSM tiles render the map; no backend.

**Tech Stack:** React + TypeScript + Vite, Tailwind CSS v4 (`@tailwindcss/vite`), Leaflet, `@fontsource/dm-sans`, Vitest, `tsx`; GitHub Actions → GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-17-ev-trip-planner-design.md` (read it and `docs/design/mapbox-design-system.md` with this plan).

## Global Constraints

- UI copy in **French**; places show Latin name + Arabic subtitle. Hover/aria labels in French.
- No backend, database, accounts, secrets or env vars. Static JSON lives in `public/data/` and is fetched at runtime via `${import.meta.env.BASE_URL}data/<file>`; Vite `base: './'` for GitHub Pages.
- Stack: Vite + React + TypeScript, Tailwind v4, Leaflet + OSM tiles (`https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`, attribution "© OpenStreetMap contributors"), `@fontsource/dm-sans` weights 400/500/700.
- Design tokens (from `docs/design/mapbox-design-system.md`): action `#007afc`, hover `#3195ff`, ink `#0e1012`, body `#333943`, wash `#f7f9fc`, rule `#e0e4ec`, control edge `#d5dae2`, secondary edge `#a0aaba`, stage shade `#eceff5`, tag wash `#cbe4ff`, lift shadow `0px 2px 6px 0px rgba(95, 126, 155, 0.2)`; buttons 52px high / 100px radius (compact 38px header), badges 4px radius, cards 12px radius, media stages 16px radius, focus-visible 2px `#007afc` outline offset 2px. Verdict colours: success text `#0f6b43` / bg `#e8f6ee` / border `#b9e2cc`; warning text `#8a4b00` / bg `#fff4e0` / border `#f2d29b`; danger text `#a42323` / bg `#fdecec` / border `#f2bcbc`.
- Car: **BYD Dolphin Surf**, chemistry "Lithium-ion (Li-ion)", 43.2 kWh, 13.4 kWh/100 km (range ≈ 322 km), default charge 60 %, reserve floor **10 %**. Car views are the four supplied images copied to `src/assets/car/` (`byd.webp` 3/4 avant, `byd-front.webp`, `byd-side.webp`, `byd-back.webp`).
- Constants: `CORRIDOR_KM = 10`, destination exclusion `0.5 km`, charge target rounded up to next 5 % (`ceil5`), charging minutes rounded to 5 min, generator `SEED = 20261217`, total stations **183**, station counts per governorate as in the spec table, languages fr only.
- OSRM: `https://router.project-osrm.org/route/v1/driving/{lng},{lat};{lng},{lat}?overview=full&geometries=geojson&steps=false`, 10 s timeout, one request per Plan press, no fake distance on error.
- Stations are fictional (generator output committed in `public/data/stations.json`); never call the municipality API at runtime.
- Commit after every task (conventional short messages); `npm test` and `npm run build` must pass at every commit.

## Review Focus

1. **Reserve boundary float drift** — an arrival exactly at 10 % (or a few ulps below due to floating point) must still count as reachable; `tripCheck` compares with a `1e-9` epsilon. Tested in Task 4.
2. **Zero-length route segments / duplicate points** — projection must skip degenerate segments and never return `NaN`/`Infinity` progress or lateral distance. Tested in Task 3.
3. **Repeated progress / loop safety** — stations at progress 0, or several stations sharing the same `progressKm`, must not be chosen twice and must not loop forever; farthest reachable tie-breaks on higher `powerKw`. Tested in Task 4.
4. **Place search inputs** — Arabic script, accents/case differences, leading/trailing spaces, empty query, unknown query and `limit` must all behave and never crash. Tested in Task 6.
5. **Low start charge (including 0 %)** — values below the 10 % reserve must set `lowStartWarning`, produce a valid impossible/direct verdict and no `NaN`. Tested in Task 4.

## File Structure

```
ev-trip-planner/
  .github/workflows/deploy.yml          # build/test + deploy to GitHub Pages
  .gitignore
  README.md
  index.html                            # lang="fr", title, favicon
  package.json  vite.config.ts  tsconfig*.json
  docs/design/mapbox-design-system.md   # copied client design system
  docs/superpowers/{specs,plans}/...    # existing docs
  scripts/generate-data.ts              # fetch API + build places/stations/car JSON
  scripts/generate-data.test.ts
  public/data/{municipalities,stations,car}.json
  src/main.tsx  src/index.css  src/App.tsx
  src/assets/car/{byd,byd-front,byd-side,byd-back}.webp
  src/lib/types.ts                      # shared domain types
  src/lib/geo.ts + geo.test.ts          # haversine, projection onto polyline
  src/lib/corridor.ts + corridor.test.ts
  src/lib/battery.ts + battery.test.ts  # tripCheck, ceil5, rangeKm
  src/lib/osrm.ts + osrm.test.ts
  src/lib/places.ts + places.test.ts    # normalizeText, searchPlaces, mainPlaces
  src/lib/format.ts + format.test.ts
  src/lib/data.ts + data.test.ts        # loadAppData
  src/components/{CarCard,TripForm,PlacePicker,VerdictBanner,Itinerary,StationList,MapView}.tsx
```

---

### Task 1: Project scaffold, design tokens, assets

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `index.html`, `.gitignore`, `src/main.tsx`, `src/index.css`, `src/App.tsx`, `src/vite-env.d.ts`
- Copy: `docs/design/mapbox-design-system.md`, `src/assets/car/byd*.webp`

**Interfaces:**
- Produces: buildable `npm run build`, test runner `npm test` (Vitest, node env), class utilities `.btn-primary`, `.btn-secondary`, `.btn-compact`, `.badge`, `.card`, `.media-stage`, design tokens as Tailwind `@theme` colours (`action`, `ink`, `body`, `wash`, `rule`, `control-edge`, `secondary-edge`, `stage-shade`, `tag-wash`, `shadow-lift`).

- [ ] **Step 1: Initialise repo and dependencies**

```bash
cd /home/rayen/Desktop/ev-trip-planner
# The controller has already initialised this repo on branch feat/ev-trip-planner with remote origin. Do NOT run git init.
mkdir -p src/assets/car docs/design
cp /home/rayen/Desktop/byd.webp /home/rayen/Desktop/byd-front.webp /home/rayen/Desktop/byd-side.webp /home/rayen/Desktop/byd-back.webp src/assets/car/
cp "/home/rayen/Desktop/mapbox.com-DESIGN.md" docs/design/mapbox-design-system.md
npm init -y
npm i react react-dom leaflet @fontsource/dm-sans
npm i -D typescript vite @vitejs/plugin-react tailwindcss @tailwindcss/vite vitest tsx @types/react @types/react-dom @types/leaflet
```

- [ ] **Step 2: Configure tooling**

- `package.json` scripts: `"dev": "vite"`, `"build": "tsc -b && vite build"`, `"preview": "vite preview"`, `"test": "vitest run"`.
- `vite.config.ts`: `base: './'`, plugins `react()` + `tailwindcss()` from `@tailwindcss/vite`, `test: { environment: 'node' }`.
- TS configs: strict, `jsx: react-jsx`, include `src` and `scripts` (node types via `tsx`).
- `.gitignore`: `node_modules`, `dist`, `.DS_Store`, `*.local`.
- `index.html`: `<html lang="fr">`, `<meta name="viewport" ...>`, title `Trajet Électrique — Planificateur de trajet en Tunisie`; favicon optional inline SVG.

- [ ] **Step 3: Design tokens and base utility classes (`src/index.css`)**

`@import "tailwindcss";` then `@theme` with colour/font/shadow tokens from Global Constraints (`--font-sans: "DM Sans", "Trebuchet MS", sans-serif`). `@layer components` defines:
- `.btn-primary` — inline-flex centered, height 52px, padding 0 24px, `background:#007afc`, white text, border 1px solid #007afc, radius 100px, font 500 16–18px, transition background/border-color 0.2s; hover/active background & border `#3195ff`; disabled opacity 0.5 + cursor not-allowed.
- `.btn-secondary` — same shape, transparent bg, ink text, 1px solid `#a0aaba`; hover border-color `#0e1012`.
- `.btn-compact` — 38px height, padding 0 16px, font 15px.
- `.badge` — inline-flex, `#f7f9fc` bg, ink text, 1px solid `#d5dae2`, radius 4px, padding 4px 8px, font 500 12px uppercase letter-spacing 0.1em.
- `.card` — white bg, 1px solid `#e0e4ec`, radius 12px, shadow `var(--shadow-lift)`, padding 24–32px.
- `.media-stage` — `linear-gradient(#eceff5, #f7f9fc)`, radius 16px, overflow hidden.
- Body: font DM Sans, ink headings, body copy `#333943`, `:focus-visible { outline: 2px solid #007afc; outline-offset: 2px; }`.

- [ ] **Step 4: Minimal mount** — `src/main.tsx` imports the three `@fontsource/dm-sans/{400,500,700}.css` files, `leaflet/dist/leaflet.css`, `./index.css`, renders `<App />`; `App.tsx` is a placeholder `<main>Chargement…</main>` for now.

- [ ] **Step 5: Verify**

Run: `npm run build` — Expected: `tsc` + Vite build succeed, `dist/index.html` uses `./assets/...`.

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "chore: scaffold vite react app with design tokens and car assets"
```

---

### Task 2: Domain types and deterministic data generator

**Files:**
- Create: `src/lib/types.ts`, `scripts/generate-data.ts`, `scripts/generate-data.test.ts`
- Generate: `public/data/municipalities.json`, `public/data/stations.json`, `public/data/car.json`

**Interfaces:**
- Produces (`src/lib/types.ts`): `LatLng {lat,lng}`, `RouteResult {distanceKm, geometry: LatLng[]}`, `Governorate {name,nameAr}`, `Place {id,name,nameAr,governorate,governorateAr,lat,lng,localityCount}`, `Locality {name,nameAr,postalCode,lat,lng,delegation,governorate}`, `MunicipalityData {governorates,places,localities}`, `StationPowerKw = 22|50|150`, `Station {id,name,governorate,delegation,locality,lat,lng,powerKw}`, `Car {label,chemistry,capacityKwh,consumptionKwhPer100Km,defaultSoc,reservePercent}`, `CorridorStation extends Station {progressKm,lateralKm}`, `PlannedTrip {from,to,route,corridor}`, `AppData {municipalities,stations,car}`, `RawLocality {Name,NameAr,Value,PostalCode,Latitude,Longitude}`, `RawGovernorate {Name,NameAr,Value,Delegations: RawLocality[]}`.
- Produces (`scripts/generate-data.ts`): `SEED = 20261217`, `STATION_COUNTS: Record<string, number>` (uppercase API governorate names, total 183), `titleCase(value: string): string`, `buildMunicipalities(raw: RawGovernorate[]): MunicipalityData`, `generateStations(municipalities: MunicipalityData, seed?: number): Station[]` (`seed` defaults to `SEED`).

- [ ] **Step 1: Write failing tests (`scripts/generate-data.test.ts`)**

```ts
import { describe, expect, it } from 'vitest';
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
```

- [ ] **Step 2: Run tests, expect failure** — `npx vitest run scripts/generate-data.test.ts` → module not found.

- [ ] **Step 3: Implement generator (`scripts/generate-data.ts`)**

- `titleCase`: lowercase each space-separated word, capitalise first letter (also after `(`).
- `buildMunicipalities`: per raw governorate (`name = titleCase(Name)`, `nameAr = NameAr`), group localities by `Value` (delegation): `Place.id = `${gov.Value}::${loc.Value}``, `name = titleCase(loc.Value)`, `nameAr` = first nameAr with parenthetical `(...)` stripped and trimmed (fallback raw), `governorate`, `governorateAr`, `localityCount`; coordinate = the delegation locality closest to the mean lat/lng. Locality entries: `name = titleCase(Name)`, `nameAr`, `postalCode`, `lat`, `lng`, `delegation = titleCase(Value)`, `governorate`.
- `STATION_COUNTS` (uppercase API names): ARIANA 12, BEJA 5, BEN AROUS 12, BIZERTE 8, GABES 6, GAFSA 6, JENDOUBA 5, KAIROUAN 8, KASSERINE 4, KEBILI 3, KEF 4, MAHDIA 6, MANNOUBA 8, MEDENINE 6, MONASTIR 8, NABEUL 10, SFAX 16, SIDI BOUZID 4, SILIANA 3, SOUSSE 16, TATAOUINE 3, TOZEUR 4, TUNIS 22, ZAGHOUAN 4 (total 183).
- PRNG: `mulberry32(seed)`; all draws use one sequential `rng` created per `generateStations` call.
- Iterate governorates in `municipalities.places` order (grouped by governorate). For each governorate with count `c`: main place = place named `${governorate} Ville` (case-insensitive), else place whose name starts with the governorate name, else the place with most localities. `mainCount = Math.round(c * 0.55)`; remaining stations pick a non-main delegation weighted by `localityCount` (if the governorate has no other delegation, put all in main). Each station picks a locality uniformly within its place's localities; `id = 'st-' + String(globalIndex + 1).padStart(3, '0')`; `name = 'Borne ' + place.name + ' ' + (perDelegationCounter++)`; `locality = locality.name`; `governorate = place.governorate`; `delegation = place.name`; `powerKw` by tier: tier 1 (TUNIS, ARIANA, BEN AROUS, MANNOUBA, SOUSSE, SFAX, NABEUL, MONASTIR, BIZERTE, MAHDIA, MEDENINE, GABES) → 22/50/150 with probs 0.20/0.50/0.30; tier 2 (KAIROUAN, GAFSA, BEJA, JENDOUBA, KEF, SILIANA, ZAGHOUAN, KASSERINE, SIDI BOUZID, TOZEUR) → 0.40/0.45/0.15; tier 3 (KEBILI, TATAOUINE) → 0.65/0.30/0.05.
- `main()` (run only when executed directly): fetch `https://tn-municipality-api.vercel.app/api/municipalities`, require 24 governorates, write pretty JSON to `public/data/{municipalities,stations,car}.json`, print counts per governorate + a console reference-trip coverage summary (for main places of TUNIS→MEDENINE, TUNIS→TOZEUR, SOUSSE→SFAX, TUNIS→TATAOUINE, list corridor stations within 15 km of the straight segment and max gap km — informational only).

- [ ] **Step 4: Generate data and run tests** — `npx tsx scripts/generate-data.ts` (network needed) then `npx vitest run scripts/generate-data.test.ts` → PASS.

- [ ] **Step 5: Commit** — `git add src/lib/types.ts scripts public/data && git commit -m "feat: generate municipality snapshot and fictional charging stations"`

---

### Task 3: Geo projection and corridor filtering

**Files:**
- Create: `src/lib/geo.ts`, `src/lib/geo.test.ts`, `src/lib/corridor.ts`, `src/lib/corridor.test.ts`

**Interfaces:**
- Produces `geo.ts`: `haversineKm(a: LatLng, b: LatLng): number`, `projectOntoRoute(route: LatLng[], point: LatLng): { progressKm: number; lateralKm: number }`.
- Produces `corridor.ts`: `CORRIDOR_KM = 10`, `DESTINATION_EXCLUSION_KM = 0.5`, `findCorridorStations(route: LatLng[], routeDistanceKm: number, stations: Station[], maxLateralKm = CORRIDOR_KM): CorridorStation[]`.

- [ ] **Step 1: Write failing tests**

`geo.test.ts`:
```ts
it('haversine is plausible', () => {
  expect(haversineKm({ lat: 36.8, lng: 10.0 }, { lat: 36.8, lng: 10.1 })).toBeCloseTo(8.91, 1);
});
it('projects a point beside the route onto its progress and lateral distance', () => {
  const route = [{ lat: 36.8, lng: 10.0 }, { lat: 36.8, lng: 10.1 }, { lat: 36.8, lng: 10.2 }];
  const mid = projectOntoRoute(route, { lat: 36.8, lng: 10.1 });
  expect(mid.lateralKm).toBeCloseTo(0, 5);
  expect(mid.progressKm).toBeCloseTo(haversineKm(route[0], route[2]) / 2, 1);
  const north = projectOntoRoute(route, { lat: 36.85, lng: 10.1 });
  expect(north.progressKm).toBeCloseTo(mid.progressKm, 1);
  expect(north.lateralKm).toBeCloseTo(haversineKm({ lat: 36.8, lng: 10.1 }, { lat: 36.85, lng: 10.1 }), 1);
});
it('handles a point beyond the route end and zero-length segments without NaN', () => {
  const route = [{ lat: 36.8, lng: 10.0 }, { lat: 36.8, lng: 10.0 }, { lat: 36.8, lng: 10.1 }];
  const beyond = projectOntoRoute(route, { lat: 36.8, lng: 10.3 });
  expect(Number.isFinite(beyond.progressKm)).toBe(true);
  expect(Number.isFinite(beyond.lateralKm)).toBe(true);
  expect(beyond.progressKm).toBeCloseTo(haversineKm(route[0], route[2]), 1);
});
```
`corridor.test.ts` (build a horizontal route at lat 36.8 from lng 10.0→10.1, `total = haversineKm(first,last)`; helper `st(id, lat, lng)` returns a valid `Station`):
```ts
it('keeps stations within 10 km laterally, ordered by progress, dropping those at the destination', () => {
  const route = [{ lat: 36.8, lng: 10.0 }, { lat: 36.8, lng: 10.1 }];
  const total = haversineKm(route[0], route[1]);
  const stations = [
    st('far', 36.95, 10.05),      // ~16 km north → excluded
    st('near-end', 36.8, 10.1),   // progress == total → excluded
    st('late', 36.82, 10.08),     // included, progress ~0.8*total
    st('early', 36.8, 10.02),     // included, progress ~0.2*total
  ];
  const result = findCorridorStations(route, total, stations);
  expect(result.map((s) => s.id)).toEqual(['early', 'late']);
  expect(result[0].lateralKm).toBeCloseTo(0, 2);
  expect(result[1].lateralKm).toBeGreaterThan(2);
  expect(result.every((s) => s.lateralKm <= 10)).toBe(true);
});
it('returns empty for no stations', () => {
  expect(findCorridorStations([{ lat: 36.8, lng: 10 }, { lat: 36.8, lng: 10.1 }], 8.9, [])).toEqual([]);
});
```

- [ ] **Step 2: Run tests, expect failure** — `npx vitest run src/lib/geo.test.ts src/lib/corridor.test.ts`.

- [ ] **Step 3: Implement**

- `haversineKm`: standard haversine, Earth radius 6371 km.
- `projectOntoRoute`: convert to local planar km per segment (equirectangular: `x = Δlng·cos(lat)·111.32`, `y = Δlat·110.574`), for each segment compute `t = clamp(((p−a)·(b−a)) / |b−a|², 0, 1)`, skip segments shorter than 1e-9 km, track min squared distance; `progressKm` = cumulative haversine length to segment start + `t × segmentLengthKm`; `lateralKm = sqrt(minDistSq)`. Handle single-point/empty routes defensively (return zeros).
- `findCorridorStations`: for each station compute projection; keep `lateralKm ≤ maxLateralKm` and `progressKm < routeDistanceKm - DESTINATION_EXCLUSION_KM` and `progressKm > 0`; sort by `progressKm` ascending, tie-break `powerKw` descending.

- [ ] **Step 4: Run tests pass + commit** — `git add src/lib/geo* src/lib/corridor* && git commit -m "feat: add geo projection and route corridor filtering"`

---

### Task 4: Battery trip check (core)

**Files:**
- Create: `src/lib/battery.ts`, `src/lib/battery.test.ts`

**Interfaces:**
- Produces:
```ts
export interface TripCheckInput { distanceKm: number; corridor: CorridorStation[]; car: Pick<Car, 'capacityKwh' | 'consumptionKwhPer100Km' | 'reservePercent'>; startSoc: number; }
export interface StopRecommendation { station: CorridorStation; legKm: number; arrivalSoc: number; targetSoc: number; chargeMinutes: number; }
export interface TripFailure { fromProgressKm: number; reachableKm: number; }
export interface TripCheckResult { verdict: 'direct' | 'stops' | 'impossible'; ratePerKm: number; directArrivalSoc: number; stops: StopRecommendation[]; finalArrivalSoc: number | null; lowStartWarning: boolean; failure?: TripFailure; }
export function ceil5(value: number): number;
export function rangeKm(car: Pick<Car, 'capacityKwh' | 'consumptionKwhPer100Km'>, soc: number): number;
export function tripCheck(input: TripCheckInput): TripCheckResult;
```
- Rule: `ratePerKm = consumptionKwhPer100Km / capacityKwh` (% per km, ≈ 0.310185 with defaults); comparisons use `EPS = 1e-9` (`>= R - EPS` counts as reachable); `ceil5(x) = Math.ceil(x / 5 - 1e-9) * 5`; `rangeKm = capacityKwh * soc / 100 / consumptionKwhPer100Km * 100`.

- [ ] **Step 1: Write failing tests (`battery.test.ts`)**

Car fixture: `{ capacityKwh: 43.2, consumptionKwhPer100Km: 13.4, reservePercent: 10 }`; `r = 13.4 / 43.2`. Helper `cs(id, progressKm, lateralKm = 0, powerKw = 50): CorridorStation`.
Assertions:
1. Direct: `tripCheck({ distanceKm: 134, corridor: [cs('a', 40), cs('b', 80)], car, startSoc: 60 })` → `verdict 'direct'`, `finalArrivalSoc ≈ 60 − r*134` (≈ 18.435), `stops []`, `failure undefined`.
2. One stop: distance 134, `startSoc: 40`, stations at 40/80/120 (all lateral 0, power 50) → chosen station progress 80 only; `stops[0].arrivalSoc ≈ 40 − r*80`, `targetSoc === 30`, `chargeMinutes === 10`, `legKm === 80`, `finalArrivalSoc ≈ 30 − r*54` (≈ 13.25).
3. Multiple stops, farthest-reachable greedy: distance 530, `startSoc: 60`, stations at 90/200/300/380/470 → chosen progress `[90, 380]`; targets `[100, 60]`; finalArrivalSoc ≈ `60 − r*150` (≈ 13.47); chargeMinutes `[35, 25]`.
4. Impossible gap: distance 500, `startSoc: 100`, stations at 150 and 450 → `verdict 'impossible'`, `stops []`, `finalArrivalSoc null`, `failure.fromProgressKm === 150`, `failure.reachableKm ≈ 90 / r`, `lowStartWarning false`.
5. Reserve boundary with float drift: distance 100, `startSoc: 10 + r * 100` → `verdict 'direct'`; also distance 300, `startSoc: 40`, stations at progress `(40 − 10) / r` (exactly at the reserve boundary, id `'edge'`) and at 200 → verdict `'stops'`, `stops[0].station.id === 'edge'` (the farther one is out of range).
6. Lateral detours on both ends: distance 100, `startSoc: 30`, one station `cs('s', 50, 4, 50)` → `stops[0].legKm === 54`, `arrivalSoc ≈ 30 − r*54`, `targetSoc === 30`, `finalArrivalSoc ≈ 30 − r*54`.
7. `ceil5`: 26.75→30, 30→30, 0.1→5, 56.53→60; `rangeKm(car, 60) ≈ 193.43`.
8. Low start: `startSoc: 5`, distance 20, no stations → `lowStartWarning true`, `verdict 'impossible'`, `failure.fromProgressKm === 0`, `failure.reachableKm === 0`; `startSoc: 0` yields finite numbers (`Number.isFinite(ratePerKm)` etc., no NaN).
9. Loop / repeated progress: distance 300, `startSoc: 100`, stations `cs('z', 0)`, `cs('lo', 100, 0, 50)`, `cs('hi', 100, 0, 150)` → terminates, single stop picks `'hi'` (higher power tie-break), `targetSoc === 75`, `finalArrivalSoc ≈ 75 − r*200` (≈ 12.96).

- [ ] **Step 2: Run tests, expect failure** — `npx vitest run src/lib/battery.test.ts`.

- [ ] **Step 3: Implement `tripCheck` per spec**

- Direct check: `directArrivalSoc = startSoc - r * distanceKm`; `lowStartWarning = startSoc < R - EPS`; if `directArrivalSoc >= R - EPS` return direct with `finalArrivalSoc: directArrivalSoc`.
- Pass 1 (full charge at stops): current point `{progressKm:0, lateralKm:0}`, `avail = startSoc`; loop: if destination reachable from current point (`avail - r * (distanceKm - cur.progressKm + cur.lateralKm) >= R - EPS`) stop; else among corridor stations with `progressKm > cur.progressKm` compute `cost = r * (s.progressKm - cur.progressKm + cur.lateralKm + s.lateralKm)` and keep `avail - cost >= R - EPS`; pick max `progressKm`, tie-break max `powerKw`; if none return impossible (`failure = { fromProgressKm: cur.progressKm, reachableKm: Math.max(0, (avail - R) / r) }`); else push station, `cur = s`, `avail = 100`.
- Pass 2 (charge targets): walk chosen stops with `departSoc = startSoc`, `prev = start point`: `legKm = s.progressKm - prev.progressKm + prev.lateralKm + s.lateralKm`; `arrivalSoc = departSoc - r * legKm`; next point = next chosen station or destination (`progressKm: distanceKm, lateralKm: 0`); `nextLegKm = next.progressKm - s.progressKm + s.lateralKm + next.lateralKm`; `targetSoc = Math.min(100, ceil5(R + r * nextLegKm))`; `addedKwh = (targetSoc - arrivalSoc) / 100 * capacityKwh`; `chargeMinutes = Math.round(addedKwh / powerKw * 60 / 5) * 5`; push recommendation; `departSoc = targetSoc`, `prev = s`. Final: `finalArrivalSoc = departSoc - r * (distanceKm - prev.progressKm + prev.lateralKm)`.

- [ ] **Step 4: Run tests pass + commit** — `git add src/lib/battery* && git commit -m "feat: implement two-pass battery trip check"`

---

### Task 5: OSRM routing client

**Files:**
- Create: `src/lib/osrm.ts`, `src/lib/osrm.test.ts`

**Interfaces:**
- Produces: `class RouteError extends Error {}`, `fetchRoute(from: LatLng, to: LatLng, options?: { signal?: AbortSignal; timeoutMs?: number }): Promise<RouteResult>`.

- [ ] **Step 1: Write failing tests** (mock `globalThis.fetch` with `vi.fn()`; restore in `afterEach`)

1. Success: fetch resolves `{ ok: true, json: async () => ({ code: 'Ok', routes: [{ distance: 134144.2, geometry: { coordinates: [[10.6388, 35.8256], [10.7603, 34.7406]] } }] }) }` → `fetchRoute({ lat: 35.8256, lng: 10.6388 }, { lat: 34.7406, lng: 10.7603 })` returns `distanceKm ≈ 134.1442` and `geometry` equal to `[{ lat: 35.8256, lng: 10.6388 }, { lat: 34.7406, lng: 10.7603 }]`; called URL starts with `https://router.project-osrm.org/route/v1/driving/10.6388,35.8256;10.7603,34.7406?` and contains `overview=full`, `geometries=geojson`.
2. Non-`Ok` code, HTTP 500, network rejection, missing route, or a geometry with fewer than 2 points → rejects with `RouteError`.
3. Timeout: `vi.useFakeTimers()`, fetch returns a promise rejecting with an abort error when `init.signal` aborts; call with `{ timeoutMs: 100 }`, advance timers by 100 → rejects `RouteError`. External `options.signal` aborted → rejects `RouteError`.

- [ ] **Step 2: Run tests, expect failure** — `npx vitest run src/lib/osrm.test.ts`.

- [ ] **Step 3: Implement** — own `AbortController`; link external signal via `addEventListener('abort', () => controller.abort(), { once: true })`; `setTimeout(..., timeoutMs ?? 10000)` cleared in `finally`; build the URL with coordinates `lng,lat` (no rounding beyond raw numbers); validate response; wrap fetch/abort/parse errors into `RouteError` (keep original message); map GeoJSON `[lng, lat]` to `{ lat, lng }`.

- [ ] **Step 4: Run tests pass + commit** — `git add src/lib/osrm* && git commit -m "feat: add osrm routing client"`

---

### Task 6: Place search, main places and formatting helpers

**Files:**
- Create: `src/lib/places.ts`, `src/lib/places.test.ts`, `src/lib/format.ts`, `src/lib/format.test.ts`

**Interfaces:**
- Produces `places.ts`: `normalizeText(text: string): string`, `searchPlaces(places: Place[], query: string, limit = 40): Place[]`, `mainPlaces(places: Place[]): Place[]`.
- Produces `format.ts`: `formatKm(km: number): string`, `formatPercent(soc: number): string`, `formatMinutes(minutes: number): string`.

- [ ] **Step 1: Write failing tests**

`places.test.ts` fixture: Sfax Ville (nameAr `صفاقس المدينة`, governorate Sfax, governorateAr `صفاقس`, localityCount 48), Agareb (عقارب, Sfax), Sousse Ville (سوسة المدينة, Sousse), Beja Nord (باجة, Beja).
- `normalizeText('  Béja  ') === 'beja'`; `normalizeText('صفاقس') === 'صفاقس'`; Arabic diacritics removed.
- `searchPlaces(places, 'sfax')` returns both Sfax places; `'صفاقس'` returns both Sfax places; `'sousse'` returns Sousse Ville only; `'Béja'` and `'BEJA'` return Beja Nord; `'zzz'` returns `[]`; `''` and `'   '` return all places up to `limit`; `limit = 1` returns 1; result contains no duplicates.
- `mainPlaces` on the fixture returns one place per governorate: Sfax Ville (name matches `${governorate} Ville`) and Beja Nord (only place); with two Sousse places, prefers `Sousse Ville` over one with more localities.

`format.test.ts`: `formatKm(134.4) === '134 km'`, `formatKm(0) === '0 km'`; `formatPercent(18.44) === '18 %'`, `formatPercent(18.5) === '19 %'`; `formatMinutes(35) === '35 min'`, `formatMinutes(60) === '1 h'`, `formatMinutes(65) === '1 h 05'`. (Use plain spaces, not narrow no-break spaces.)

- [ ] **Step 2: Run tests, expect failure** — `npx vitest run src/lib/places.test.ts src/lib/format.test.ts`.

- [ ] **Step 3: Implement** — `normalizeText`: lowercase, NFD remove combining marks (`\p{M}`), remove Arabic tatweel/tashkeel range `[\u064B-\u065F\u0670\u0640]`, collapse whitespace, trim. `searchPlaces`: normalized query tokens must all appear in `normalizeText(name + ' ' + governorate + ' ' + nameAr + ' ' + governorateAr)`; sort matches by governorate then name; slice `limit`. `mainPlaces`: group by governorate; choose place named `${governorate} Ville` (case-insensitive) else place whose name starts with governorate (case-insensitive) with max localityCount else max localityCount. `formatKm`/`formatPercent`: `Math.round` + unit with plain space; `formatMinutes`: `< 60` → `${m} min`, else `${h} h` + optional ` ${String(mins).padStart(2, '0')}`.

- [ ] **Step 4: Run tests pass + commit** — `git add src/lib/places* src/lib/format* && git commit -m "feat: add place search and display formatting helpers"`

---

### Task 7: App shell, data loading, header, base map with cities

**Files:**
- Create: `src/lib/data.ts`, `src/lib/data.test.ts`, `src/components/MapView.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Produces `data.ts`: `loadAppData(): Promise<AppData>` fetching `${import.meta.env.BASE_URL}data/{municipalities,stations,car}.json`.
- Produces `MapView` (initial props in this task: `{ places: Place[]; localities: Locality[] }`; extended in Task 11).

- [ ] **Step 1: Write failing test (`data.test.ts`)** — mock fetch returning JSON per filename; assert `loadAppData()` resolves `{ municipalities, stations, car }` and requests paths ending in `data/municipalities.json`, `data/stations.json`, `data/car.json`; a non-ok response rejects with an Error.

- [ ] **Step 2: Run test, expect failure** — `npx vitest run src/lib/data.test.ts`.

- [ ] **Step 3: Implement `data.ts`** — `Promise.all` of three fetches, check `res.ok`, `res.json()`, return typed object.

- [ ] **Step 4: Build App shell**

- `App`: on mount `loadAppData()`; states `data: AppData | null`, `dataError: boolean`, `soc: number` (set to `data.car.defaultSoc` when loaded). Loading view: centered "Chargement des données…". Error view: "Impossible de charger les données de l'application." + secondary button "Réessayer" re-running load.
- Header: 63px nav bar (`bg-white/77 backdrop-blur border-b border-rule`), container padding 43.2px desktop/16px mobile: wordmark "Trajet Électrique" (ink 700) + `.badge` "Tunisie".
- Main: max-width 1440px, padding 24–43.2px, two-column desktop grid (`lg:grid-cols-[400px_minmax(0,1fr)]`, gap 24px): left column card stack (placeholder text "Planificateur de trajet" for now), right column map panel with `.media-stage` frame, height `calc(100vh - 63px - 48px)` minimum 520px, rounded 16px, containing `<MapView places={data.municipalities.places} localities={data.municipalities.localities} />`.

- [ ] **Step 5: Implement `MapView` base**

- `useEffect` on mount: `L.map(divRef.current, { zoomControl: true, scrollWheelZoom: true }).setView([34.0, 9.5], 7)`; tile layer `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png` with `attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'`, `maxZoom: 19`; cleanup `map.remove()`.
- City layer on `zoomend` (and once after init): zoom < 9 → `mainPlaces(places)` as `L.divIcon` labels (white pill, ink text, hairline border); 9 ≤ zoom < 12 → all places as small dot `divIcon`s (6px blue dot) with tooltip showing `name — nameAr`; zoom ≥ 12 → the place dots plus localities as `L.circleMarker` (radius 2.5, color `#a0aaba`, weight 1, fillOpacity 0.6) drawn with the canvas renderer `L.canvas()`.
- Map container has `aria-label="Carte du trajet"` and `role="region"`.

- [ ] **Step 6: Verify** — `npm run build`; `npm run dev` and open localhost:5173: map shows Tunisia with OSM tiles, zoom controls work, city labels appear at low zoom, dots at closer zoom. Commit: `git add ... && git commit -m "feat: load static data and render base map with cities"`

---

### Task 8: Car card with BYD assets and charge slider

**Files:**
- Create: `src/components/CarCard.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `Car`, `rangeKm` (Task 4), `formatKm/formatPercent` (Task 6), images from `src/assets/car/`.
- Produces: `CarCard({ car, soc, onSocChange }: { car: Car; soc: number; onSocChange: (soc: number) => void })`.

- [ ] **Step 1: Implement `CarCard`**

- Views array: `byd.webp` ("3/4 avant"), `byd-front.webp` ("Face"), `byd-side.webp` ("Profil"), `byd-back.webp` ("Arrière"); local state `viewIndex`, default 0. Main image inside `.media-stage` (`<img src={views[viewIndex].src} alt={`BYD Dolphin Surf — ${views[viewIndex].label}`} className="max-h-44 w-full object-contain" />`); 4 view buttons below/beside with `aria-pressed`, compact pill style; active = ink background/white text, inactive = white with hairline border.
- Title `<h2>{car.label}</h2>` + `.badge` showing `Batterie ${car.chemistry}` (i.e. "Batterie Lithium-ion (Li-ion)" — use `car.chemistry` which is "Lithium-ion (Li-ion)").
- Big SoC value `${Math.round(soc)} %` (700, ~56px, tracking -0.01em, ink); caption "Charge actuelle de la batterie"; line `Autonomie estimée : ${formatKm(rangeKm(car, soc))}`; thin gauge bar (`#eceff5` track, `#007afc` fill width `${soc}%`, rounded); range slider `<input type="range" min={0} max={100} step={1} value={soc} aria-label="Charge actuelle de la batterie" ... />` with `accent-[#007afc]`, endpoints "0 %" and "100 %"; small muted note "Voiture connectée (simulation) — données fictives".
- Wrap in `.card`.

- [ ] **Step 2: Wire into App** — replace left-column placeholder with `<CarCard car={data.car} soc={soc} onSocChange={setSoc} />`.

- [ ] **Step 3: Verify** — `npm run build`; dev server: car images display, view switcher cycles all 4 images, slider updates % and estimated range live. Commit: `git add ... && git commit -m "feat: add BYD car card with battery slider"`

---

### Task 9: Trip form, place pickers and plan orchestration

**Files:**
- Create: `src/components/PlacePicker.tsx`, `src/components/TripForm.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `Place`, `PlannedTrip`, `searchPlaces`, `fetchRoute`, `findCorridorStations`.
- Produces: `PlacePicker({ label, places, value, onChange }: { label: string; places: Place[]; value: Place | null; onChange: (place: Place | null) => void })`; `TripForm({ places, from, to, onFromChange, onToChange, onSwap, onPlan, planning, canPlan }: { places: Place[]; from: Place | null; to: Place | null; onFromChange: (p: Place | null) => void; onToChange: (p: Place | null) => void; onSwap: () => void; onPlan: () => void; planning: boolean; canPlan: boolean })`.

- [ ] **Step 1: Implement `PlacePicker` (accessible combobox)**

- Text input (`role="combobox"`, `aria-expanded`, `aria-controls`, `aria-autocomplete="list"`, `autoComplete="off"`) labelled by visible `<label>`; when closed and a place is selected, input shows `place.name`; clear button (×) with `aria-label="Effacer"` resets value/query; on focus/typing opens a `role="listbox"` listing `searchPlaces(places, query, 40)` grouped under governorate headings (render heading when governorate changes); each option `role="option"` shows Latin name (500), Arabic subtitle, governorate muted.
- Keyboard: ArrowDown/ArrowUp move active index with `aria-activedescendant`, Enter selects active option, Escape closes (restores selected name or empty), Tab closes. Pointer click/mousedown selects before blur closes (`onMouseDown` preventDefault on list). Selecting calls `onChange(place)` and closes. No results → "Aucun lieu trouvé."
- Styling: input 44px height, white, 1px solid control edge, radius 8px, focus border action; dropdown white card radius 12px, lift shadow, max-height 280px scroll, option active background `#eff7ff`.

- [ ] **Step 2: Implement `TripForm`**

- Two `PlacePicker`s labelled "Départ" and "Destination"; circular 40px secondary button between/next to them with swap icon and `aria-label="Inverser le départ et la destination"` calling `onSwap`.
- Hint when `from && to && from.id === to.id`: "Choisissez deux lieux différents."
- `.btn-primary` button `Planifier le trajet`; while `planning` label `Planification…`; `disabled={!canPlan || planning}`; icon/plug optional.

- [ ] **Step 3: Wire orchestration in `App`**

- State: `from`, `to`, `planning`, `planError: string | null`, `planned: PlannedTrip | null`, `activeStationId: string | null` (added in Task 10 when used), `requestIdRef = useRef(0)`.
- `canPlan = Boolean(from && to && from.id !== to.id)`.
- `handlePlan`: guard `canPlan && data`; `const id = ++requestIdRef.current`; `setPlanning(true); setPlanError(null)`; `const route = await fetchRoute(from, to)`; if `id !== requestIdRef.current` return; `const corridor = findCorridorStations(route.geometry, route.distanceKm, data.stations)`; `setPlanned({ from, to, route, corridor }); setActiveStationId(null)`; catch: if stale return; `setPlanError("Service d'itinéraire indisponible. Vérifiez votre connexion et réessayez.")` (previous `planned` stays); finally: if current `setPlanning(false)`.
- Live result: `const result = useMemo(() => planned && soc !== null ? tripCheck({ distanceKm: planned.route.distanceKm, corridor: planned.corridor, car: data.car, startSoc: soc }) : null, [planned, data, soc])` (import `tripCheck`).
- Swap: swaps `from`/`to` in state; does not auto-replan; existing result remains until next Plan.
- Render: TripForm after CarCard; `planError` as `role="alert"` warning box; for now a minimal `<p role="status">` summary of `result.verdict` when `result` exists (replaced by real components in Task 10).

- [ ] **Step 4: Verify** — `npm run build`; dev server: type "Sousse"/"سوسة"/"Sfax" in pickers, select, swap, Plan → network call to OSRM in devtools; blocking network shows the French error and keeps any previous summary. Commit: `git add ... && git commit -m "feat: add place pickers and trip planning flow"`

---

### Task 10: Verdict banner, itinerary and station list

**Files:**
- Create: `src/components/VerdictBanner.tsx`, `src/components/Itinerary.tsx`, `src/components/StationList.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- `VerdictBanner({ result, reservePercent }: { result: TripCheckResult; reservePercent: number })`.
- `Itinerary({ planned, result, startSoc }: { planned: PlannedTrip; result: TripCheckResult; startSoc: number })` — renders `null` when `verdict === 'impossible'`.
- `StationList({ planned, result, activeStationId, onStationSelect }: { planned: PlannedTrip; result: TripCheckResult | null; activeStationId: string | null; onStationSelect: (id: string) => void })`.

- [ ] **Step 1: Implement `VerdictBanner`**

- `role="status" aria-live="polite"` box with icon (inline SVG) + text, using verdict colour tokens (success/warning/danger from Global Constraints), never colour alone:
  - `direct`: title "Trajet faisable sans recharge", detail `Arrivée prévue à ${formatPercent(result.finalArrivalSoc!)}`.
  - `stops`: title "Recharge nécessaire", detail `${n} arrêt${n > 1 ? 's' : ''} recommandé${n > 1 ? 's' : ''}`.
  - `impossible`: title "Trajet impossible avec cette charge", detail `Aucune borne atteignable avant la réserve de ${reservePercent} %. Vous pouvez parcourir ≈ ${formatKm((result.failure?.fromProgressKm ?? 0) + (result.failure?.reachableKm ?? 0))} avec ce niveau de charge.`
  - When `result.lowStartWarning`: extra line "Charge de départ sous la réserve de ${reservePercent} %."

- [ ] **Step 2: Implement `Itinerary`**

- Card with heading "Itinéraire". Direct: rows "Départ" (`planned.from.name`, `${Math.round(startSoc)} %`) → distance line `≈ ${formatKm(planned.route.distanceKm)}` → "Destination" (`planned.to.name`, `Arrivée prévue à ${formatPercent(result.finalArrivalSoc!)}`).
- Stops case: start row; for each `stop` with index `i`: leg line `+ ${formatKm(stop.legKm)}`; stop card with badge `Arrêt n°${i + 1}`, station name, `${stop.station.powerKw} kW`, `Arrivée ${formatPercent(stop.arrivalSoc)}` → `Chargez jusqu'à ${Math.round(stop.targetSoc)} %`, `≈ ${formatMinutes(stop.chargeMinutes)} de recharge`; final leg line = `distanceKm − last.progressKm + last.lateralKm`; destination row `Arrivée prévue à ${formatPercent(result.finalArrivalSoc!)}`.

- [ ] **Step 3: Implement `StationList`**

- Heading `Bornes sur le trajet (${planned.corridor.length})`; empty message "Aucune borne à moins de 10 km de ce trajet."
- Rows are full-width `<button type="button">` items in a joined hairline list: station name, `${formatKm(stop.progressKm)} du départ`, `${powerKw} kW`, and when `lateralKm >= 1`: `à ${lateralKm.toFixed(1).replace('.', ',')} km du trajet`. Recommended ids = `result?.stops.map(s => s.station.id)`; recommended rows show badge `Arrêt n°${index + 1}` and amber highlight; active row (`activeStationId === station.id`) has action-blue border/outline. `onClick={() => onStationSelect(station.id)}`.

- [ ] **Step 4: Wire into App** — render after TripForm/error: if `planned && result`: `VerdictBanner`, `Itinerary`, `StationList` (StationList also shown for impossible verdict); reset `activeStationId` on new plan; if no `planned`, show hint "Choisissez un départ et une destination, puis planifiez votre trajet." before results area. Wrap result cards in a vertical stack with 16px gaps.

- [ ] **Step 5: Verify** — `npm run build`; dev server: plan Sousse → Sfax with defaults → green banner "arrivée prévue à 18 %" (presentation depends on corridor stations but direct verdict holds); drag slider to 40 % → instantly amber "Recharge nécessaire — 1 arrêt recommandé" with itinerary and station list without new network request (verify devtools); recommended station highlighted. Commit: `git add ... && git commit -m "feat: show verdict, itinerary and route station list"`

---

### Task 11: Map route, stations, popups and live highlights

**Files:**
- Modify: `src/components/MapView.tsx`, `src/App.tsx`

**Interfaces:**
- `MapView` final props: `{ places: Place[]; localities: Locality[]; planned: PlannedTrip | null; result: TripCheckResult | null; activeStationId: string | null; onStationSelect: (id: string) => void }`.

- [ ] **Step 1: Extend `MapView` with plan layers**

- Layer refs: `routeLayerRef`, `startEndLayerRef`, `stationsLayerRef` (`L.LayerGroup`), `markersByIdRef: Map<string, L.Marker>`, `plannedRef`. Base city layers from Task 7 unchanged.
- Effect on `planned`: clear route/start-end/station layers and `markersByIdRef`; if `planned` is null return. Draw polyline from `planned.route.geometry` (`{ color: '#007afc', weight: 5, opacity: 0.9 }`); start marker divIcon "A" labelled "Départ" (blue/ink), destination marker "B" labelled "Destination"; for each `planned.corridor` station create a `L.marker` with divIcon + popup; marker click calls `onStationSelect(station.id)`; add all to `stationsLayerRef`; `map.fitBounds(L.latLngBounds(geometry), { padding: [32, 32] })`. Fit bounds runs only when `planned` changes, not when `result` changes.
- Effect on `result` (runs on slider move, no refit/recreate): recommended map = station id → stop index from `result?.stops`; update each station marker icon: recommended = amber filled circle/pill with number `${index + 1}` and white text; non-recommended = white circle with action-blue border and plug glyph; popup content shows station name, `${powerKw} kW`, `${formatKm(progressKm)} du départ`, and if recommended `Arrêt conseillé n°${index + 1}`.
- Effect on `activeStationId`: find marker; `marker.openPopup()` and `map.panTo(marker.getLatLng(), { animate: true })`.
- Station icons: `L.divIcon` with `iconSize` ~28px and `iconAnchor` centered; recommended markers visually distinct from base blue.

- [ ] **Step 2: Wire props in `App`** — pass `planned`, `result`, `activeStationId`, `onStationSelect={setActiveStationId}`; StationList click and map marker click both drive `activeStationId`; new plan resets it to `null`.

- [ ] **Step 3: Verify** — `npm run build`; dev server: plan Sousse → Sfax: route fits map, start/end and corridor station markers visible, clicking a list row pans/opens popup, clicking a map marker highlights the row; moving slider updates numbered recommended markers live without refitting the map; planning a different pair replaces layers cleanly and fits bounds again; zooming shows city labels/dots/localities. Commit: `git add ... && git commit -m "feat: render route and stations on map with live highlights"`

---

### Task 12: Responsive polish, accessibility and demo verification

**Files:**
- Modify: `src/App.tsx`, `src/components/*.tsx`, `src/index.css` (styling only)

**Interfaces:** no API changes.

- [ ] **Step 1: Responsive layout**

- Desktop (≥1024px): two columns `400px / 1fr`; right map column sticky with height `calc(100vh - 63px - 48px)`, min 520px; left column scrolls naturally with the page.
- Mobile (<1024px): single column in this DOM order via CSS ordering: CarCard → TripForm → VerdictBanner → map (height 380px, full width, `.media-stage` radius 16px) → Itinerary → StationList; side padding 16px; header padding 16px; buttons full-width where appropriate; place lists and cards must not overflow horizontally.

- [ ] **Step 2: Accessibility & design-system pass**

- Every input/control has a label or `aria-label`; decorative images/`svg` have `aria-hidden="true"`; heading hierarchy h1 (app title in header, can be visually styled as wordmark) → h2 card/section titles; all buttons `type="button"`; keyboard-only check of pickers, swap, plan, slider, station list; visible 2px blue focus outline everywhere.
- Confirm design tokens/classes match Global Constraints (capsule buttons, badges, cards, media stages, colors, DM Sans, generous body leading); no blue full-page backgrounds; no Mapbox brand names/logos.

- [ ] **Step 3: Full manual demo verification (dev server)**

Record, for the report: Sousse → Sfax at 60 % → green direct "arrivée prévue à 18 %" (approx, after rounding); lower slider to 40 % → amber 1 stop recommended with target %/minutes; Tunis → Djerba (e.g. Djerba / Houmt Souk place) → multiple stops; a long remote trip with low charge → red verdict with reachable km; offline/blocked OSRM → French error shown, previous result kept, retry works; mobile width (~390px) screenshot/layout check; `npm run build` succeeds.

- [ ] **Step 4: Commit** — `git add -A && git commit -m "style: responsive layout, accessibility and design polish"`

---

### Task 13: README, GitHub Actions deploy and live verification

**Files:**
- Create: `README.md`, `.github/workflows/deploy.yml`

**Interfaces:** Produces public GitHub repo + live GitHub Pages URL recorded in README.

- [ ] **Step 1: Write `README.md`** (French) — title, short description, live URL placeholder to fill in Step 5, features list, stack, local commands (`npm install`, `npm run dev`, `npm test`, `npm run build`, `npm run preview`), data regeneration (`npx tsx scripts/generate-data.ts`, warning stations are fictional and municipality snapshot comes from `https://tn-municipality-api.vercel.app`), design system doc + car assets note, credits (Tunisian Municipality API, OSRM demo, OpenStreetMap contributors), disclaimer concept/demo (fictional stations, simulated connected car, public best-effort routing).

- [ ] **Step 2: Create `.github/workflows/deploy.yml`**

```yaml
name: Deploy to GitHub Pages
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm test
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

- [ ] **Step 3: Local static verification** — `npm ci && npm test && npm run build && npm run preview`; confirm `dist/index.html` references `./assets/...`, and `http://localhost:4173/data/stations.json` returns the stations JSON.

- [ ] **Step 4: Publish to GitHub**

- Check `git remote -v` and `gh auth status`. If a remote exists, push `main`. Otherwise, with `gh` authenticated: `gh repo create ev-trip-planner --public --source=. --remote=origin --push`. If `gh` is missing/unauthenticated, stop here and ask the user for the GitHub repo URL / authentication instead of guessing.
- Enable Pages from Actions: `gh api -X POST repos/{owner}/{repo}/pages -f build_type=workflow` (treat HTTP 409 "already enabled" as success).
- `git push origin main` if needed; watch the workflow with `gh run watch`; confirm conclusion success.

- [ ] **Step 5: Verify the live URL**

- Live URL: `https://<owner>.github.io/ev-trip-planner/`. Fetch it and check: HTML loads, `/data/municipalities.json`, `/data/stations.json`, `/data/car.json` return 200; load in browser and verify OSM tiles render, picking Sousse → Sfax calls OSRM and yields the route, slider recompute works.
- Put the live URL in `README.md`; commit and push (`git add README.md && git commit -m "docs: add live demo link" && git push`); confirm workflow success again.

---

## Self-review notes (checked before handoff)

- Spec coverage: data snapshot/generator (T2), stations/car constants (T2), geo/corridor (T3), two-pass trip check incl. targets/time/warnings (T4), OSRM timeout/errors (T5), search incl. Arabic/accents (T6), mapped cities/zoom (T7), BYD car assets + slider (T8), pickers/plan/stale-response guard (T9), verdict/itinerary/station list (T10), map layers/live highlights (T11), responsive/a11y/demo checks (T12), README/GitHub Pages deploy + live verification (T13); spec verification checklist covered.
- Names/types consistent across tasks: `Place`, `Station`, `Car`, `CorridorStation`, `PlannedTrip`, `TripCheckResult`, `StopRecommendation`, `fetchRoute`, `findCorridorStations`, `tripCheck`, `rangeKm`, `searchPlaces`, `mainPlaces`, `formatKm/formatPercent/formatMinutes`, `loadAppData`.
- Every Review Focus item has a test: 1→T4, 2→T3, 3→T4, 4→T6, 5→T4.
