# EV Trip Planner (Tunisia) — Design Doc

Date: 2026-12-17
Status: draft for approval

## Intent and why

A client wants a web app that helps an electric-car driver in Tunisia plan a trip between two places: pick a departure and a destination, see the real road distance in km and the route on a map, and see charging stations along or near that route. The car is an electric car with a lithium battery; the app shows its current battery percentage as if the car were already connected remotely.

The app is a **decision tool**, not just a map. After planning, it must actively check the trip against the car's current charge: simulate battery drain along the road, say whether the trip is doable in one go, warn when the current charge is not enough, and recommend which charging station(s) to stop at (with expected battery levels and charging times), so the driver can decide easily.

Real charging stations do not exist yet on the ground. This phase is a **concept demo** to test look and behaviour: the stations are fictional, generated once from the municipality dataset and stored in a static JSON file. No backend is wanted for now.

## Goals

- Choose a departure and a destination among Tunisian cities (from the municipality dataset, grouped by governorate), searchable by Latin or Arabic name.
- Show the real road route on a realistic interactive map (Leaflet + OpenStreetMap tiles: pan, zoom in/out, visible cities, route, stations).
- Show the real road distance in km, obtained from public OSRM routing called directly from the browser.
- Show the simulated connected car: lithium-ion battery, current charge %, estimated remaining range; the charge % is editable so scenarios can be tested.
- Generate fictional charging stations distributed realistically (dense in Tunis and big coastal cities, sparse in remote interior and south), stable and stored as static JSON.
- Actively check the trip: simulate battery drain along the real route, with a safety reserve; produce a clear verdict (direct / charging stop(s) needed / impossible), and when stops are needed, recommend concrete stations and show the step-by-step itinerary with arrival %, charge target % and estimated charging time.
- Show the corridor stations (on route or nearby) on the map and in a list, with recommended stops highlighted.
- Be a fully static build (no own server, no database, no API key), with all trip data in static JSON files.
- Ship the source code in a public GitHub repository with a README, and deliver a **deployed public URL** the client can share with teammates, so they can try the app and decide whether the idea should become real.

## Non-goals (this phase)

- No real charging stations, no real-time station availability or pricing.
- No real connected-car integration or telemetry: car data is simulated/static.
- No backend, database, accounts, login, persistence or trip saving.
- No runtime calls to the municipality API (data is snapshotted into JSON).
- No precomputed route matrix between a limited set of cities.
- No turn-by-turn navigation, no traffic, no weather, elevation or temperature effects on consumption.
- No battery charging-curve modelling (charging time is a simple linear estimate).
- No multi-car catalogue, no multi-stop waypoints, no round trips.
- No offline map tiles, no PWA, no i18n framework (UI copy in French; Arabic appears as place-name subtitle).

## Anti-goals (failure even if it technically works)

- A static mockup where the battery check does not actually react to the chosen route, battery % and station data.
- Optimistic distances (straight line) that tell the driver "you can make it" when the road is longer.
- So many fictional stations that the battery check never produces a warning or a stop recommendation; or so few that almost every trip is impossible.
- Dumping all stations on the map with no recommendation, leaving the driver to decide alone.
- Requiring a server, an API key or a build-time secret to run the demo.

## Constraints

- **Municipality data**: `https://tn-municipality-api.vercel.app/api/municipalities` (no API key, no CORS headers). Used offline at generation time only. Full snapshot: 24 governorates, 4,790 localities (all with lat/lng), 261 distinct delegation `Value`s grouping localities; Latin and Arabic names; ~765 KB raw.
- **Routing**: public OSRM demo `https://router.project-osrm.org/route/v1/driving/...`. Tested: reachable, CORS `*`, gives road distance (Sousse → Sfax ≈ 134 km), duration and full GeoJSON geometry. Best-effort, rate-limited, no SLA: one request per planned trip, errors shown clearly.
- **Map tiles**: OpenStreetMap standard tiles (attribution required, internet needed at runtime, no key).
- **Stack**: React + TypeScript + Vite + Tailwind CSS + Leaflet (OSM tiles). Static output.
- **Station data** is fictional and deterministic (seeded generator), committed as JSON so the demo is reproducible.
- **Coordinates**: WGS84 lat/lng from the dataset; OSRM expects `lng,lat` order.
- **Delivery**: public GitHub repo + static hosting on GitHub Pages deployed by a GitHub Actions workflow on push to `main` (no server, no secrets). Vite `base` is configured for the repo subpath; the app uses relative asset/data paths. Verified from the public URL (tiles, OSRM, data files).

## Approaches

Three ways of building this were considered in conversation:

1. **Fullstack Next.js + server + OSRM** — server serves data, proxies the municipality API, caches routes, hosts the simulated car endpoint. Grounded, but more moving parts; rejected for this phase because the user wants a static concept test with no server work.
2. **Static SPA + straight-line geometry** — no routing service, Haversine distance and straight line on the map. Simplest, but real roads are 20–40% longer; would make the battery verdict optimistic and undermine the app's core promise. Rejected.
3. **Static SPA + precomputed road routes** — real routes precomputed at build time, but limited to a fixed list of city pairs; defeats the rich city list. Rejected.

**Chosen: static React SPA with JSON data and Leaflet, calling OSRM directly from the browser.** This keeps real road geometry and real distance without any server of our own; the only runtime dependencies are OSM tiles and the public OSRM endpoint. If OSRM fails, the app says so instead of guessing.

## How it works

### Project layout

```
ev-trip-planner/
  docs/superpowers/specs/2026-12-17-ev-trip-planner-design.md
  .github/workflows/deploy.yml    # build + deploy to GitHub Pages on main
  README.md                       # what it is, how to run, how to regenerate data, demo link
  scripts/generate-data.ts        # offline: fetch snapshot + generate stations -> JSON
  public/data/municipalities.json # trimmed snapshot: governorates, delegations (places), localities
  public/data/stations.json       # fictional stations
  public/data/car.json            # simulated connected car
  src/                            # app (components, pages, styles)
  src/lib/                        # geo, routing, battery/trip check, types
```

The app fetches the JSON files from `/data/` at startup; the data generator is a dev-time script run once, its output is committed. Exact component split and code organisation are left to the builder.

### Data model

**Places (for the pickers and map cities).** Selectable places are the 261 delegations: group localities by `Value` within each governorate. A place has: id (`GOV::DELEGATION`), delegation name (title-cased Latin), Arabic delegation name (Arabic part of the delegated localities' `NameAr`, without the parenthesis part), governorate name/NameAr, coordinate, locality count. Coordinate = the delegate locality closest to the mean lat/lng of the delegation's localities (always a real dataset point; avoids a coastal centroid landing offshore where OSRM would snap to a far road). Pickers search places by Latin or Arabic name (case/accent-insensitive) and group results by governorate; each shows its Arabic name as subtitle. The JSON also keeps the 4,790 localities (name, Arabic name, postal code, coordinates, delegation) so the map can show finer locality dots when zoomed in.

**Stations.** Each station: `id`, `name` (e.g. "Borne Sousse Ville 1"), `governorate`, `delegation`, `locality`, `lat`, `lng`, `powerKw` (22, 50 or 150). All fictional, always available. Counts per governorate (total ≈ 183), reflecting urban hierarchy:

| Tier | Governorates (count) |
|---|---|
| Grand Tunis | Tunis 22, Ariana 12, Ben Arous 12, Manouba 8 |
| Big coastal cities | Sousse 16, Sfax 16, Nabeul 10, Monastir 8, Bizerte 8, Mahdia 6, Medenine 6, Gabes 6 |
| Interior hubs | Kairouan 8, Gafsa 6, Beja 5, Jendouba 5, Kef 4, Siliana 3, Zaghouan 4, Kasserine 4, Sidi Bouzid 4, Tozeur 4 |
| Remote south | Kebili 3, Tataouine 3 |

Placement rules (fixed seed, deterministic):
- About 55% of a governorate's stations go to its main city delegation (the delegation named `<GOV> VILLE` if present, else the one containing the governorate name, else the one with most localities), the rest spread over the other delegations weighted by locality count.
- A station sits on a randomly chosen locality of its delegation (no extra jitter needed).
- Power mix by tier: Grand Tunis & big coastal → 22 kW 20%, 50 kW 50%, 150 kW 30%; interior hubs → 40/45/15; remote south → 65/30/5.
- A generator validation step reports station counts, bounds, determinism (same seed → same file) and sample long-trip feasibility (e.g. Tunis → Djerba, Tunis → Tozeur, Sousse → Sfax, Tunis → Tataouine). If reference trips show unreasonable gaps, tune weights/counts; it is acceptable that some remote legs are genuinely impossible (that is what the red verdict is for).

**Car (`car.json` + assets).** One simulated connected car: a **BYD Dolphin Surf** (display label), battery chemistry **Lithium-ion (Li-ion)** (client insists on this; shown as "Batterie Lithium-ion (Li-ion)"), capacity 43.2 kWh, consumption 13.4 kWh/100 km (full range ≈ 322 km), default current charge 60%, usable reserve floor 10%. Charging-power examples give realistic stop times. Capacity and consumption are fixed and displayed; current charge % is editable in the UI (slider 0–100) to test scenarios.

The client supplied four transparent `.webp` renders of the car (`byd.webp` 3/4 front, `byd-front.webp`, `byd-side.webp`, `byd-back.webp`, currently in `Desktop/`); they are copied into the repo (`src/assets/car/`). The car card shows `byd.webp` as the main image and offers a compact view switcher to cycle the four supplied views.

### Trip check (core logic)

Units: SoC in %, consumption rate `r = consumption(kWh/100km) / capacity(kWh)` in % per km (≈ 0.310 with defaults). Reserve floor `R = 10 %`. Corridor width 10 km. Constants are named and easy to tune.

1. **Route**: call OSRM once per planned trip (departure → destination). Use `route.distance` (m → km) and `route.geometry.coordinates`; simplify geometry if needed for projection speed, but total distance stays OSRM's.
2. **Corridor stations**: project each station onto the route polyline. Each corridor station gets `lateralKm` (perpendicular distance to the route) and `progressKm` (distance from start along the route to the projection). Keep stations with `lateralKm ≤ 10 km`, sorted by `progressKm`; drop stations within ~0.5 km of the destination (useless as charging stops). Start and destination have `lateralKm = 0`, `progressKm = 0` and `totalKm`.
3. **Leg consumption**: from a point A to a point B ahead on the route (A = start, station or destination; B = station or destination), the consumption is `r × (progressKm_B − progressKm_A + lateralKm_A + lateralKm_B)` SoC points (leaving a station back to the route and detouring to the next station are both counted). Arrival SoC = departure SoC − leg consumption.
4. **Direct check**: `arrivalSoC = startSoC − r × totalKm`. If `arrivalSoC ≥ R` → verdict **direct** ("Trajet faisable sans recharge"), arrival % shown, stop there (no stations recommended even if they exist).
5. **Pass 1 — choose the stop sequence, assuming a full charge (100 %) at every stop**: start at (progress 0, available SoC = startSoC). At each step: if the destination is reachable from the current point with the available SoC leaving ≥ R at arrival, the sequence is complete. Otherwise consider corridor stations ahead (`progressKm` strictly greater than the current point) whose arrival SoC with the available SoC is ≥ R, and pick the **farthest reachable** (tie-break: higher `powerKw`); the new current point is that station with available SoC = 100. If no station is reachable → verdict **impossible**. Because everything lies on one line and a 100 % departure dominates any lower charge, farthest-reachable greedy yields a valid sequence with the fewest stops whenever any valid sequence exists: "impossible" means no valid plan exists with the corridor stations and the reserve. Each step strictly increases progress, so the loop is bounded.
6. **Pass 2 — charge targets and arrival levels over the chosen sequence**: for each stop i followed by the next point P (next stop or destination), the SoC needed on departure is `need_i = R + r × (progressKm_P − progressKm_i + lateralKm_i + lateralKm_P)`; the displayed target is `targetSoC_i = min(100, ceil5(need_i))` (pass 1 guarantees `need_i ≤ 100`). Arrival SoC at each stop/destination = departure SoC − leg consumption, where departure from the start = startSoC and departure from stop j = `targetSoC_j`. Units rounded for display only (integers).
7. **Charging time estimate** per stop: `addedKWh = (targetSoC_i − arrivalSoC_i)/100 × capacity`; `minutes = addedKWh / powerKw × 60`, rounded to 5 min; labelled as an estimate (no charging curve).
8. **Warnings / reasons**: `startSoC < R` is flagged. When impossible, the red verdict gives the reason (e.g. "aucune borne atteignable avant la réserve de 10 %") and the maximum distance reachable from the start while keeping the reserve, `(startSoC − R)/r` km, so the driver knows what charge increase would unlock the trip.

The check is a pure function of (route, corridor stations, car, start/destination) with no UI dependency, so it is unit-testable. Once a route is planned, changing the charge slider (or any car input) immediately re-runs the check on the cached route and corridor stations — no new OSRM call — updating verdict, itinerary and map highlights live. Before any trip is planned, moving the slider only updates the car card (charge %, range).

### Interface (single page)

Desktop: left panel (~380 px) + map filling the rest. Mobile: stacked (map on top or below the panel). Language: **French** UI copy; place names show Latin name + Arabic subtitle.

**Visual system.** The client supplied `mapbox.com-DESIGN.md` (copied into the repo as `docs/design/mapbox-design-system.md`). This is a tool screen, so we take its tokens and component recipes rather than its marketing page flow (no invented Mapbox names or logos):
- Colors: action blue `#007afc` (actions, links, route, selected states), ink `#0e1012` (headings, secondary button text), body copy `#333943`, white canvas `#ffffff`, cool wash `#f7f9fc` (section/pale surfaces), hairline `#e0e4ec`, control edge `#d5dae2`, secondary edge `#a0aaba`, media-stage gradient `#eceff5 → #f7f9fc`. Verdict colours (our additions, not in the guide): accessible green/amber/red text + pale tint backgrounds, always paired with an icon and text.
- Typography: Cera Pro is unavailable, so **DM Sans** (400/500/700, bundled via `@fontsource/dm-sans`) with Trebuchet MS fallback. Headings 700 with -0.01em tracking; generous 1.65 body leading; compact 500-weight action labels.
- Components: 52 px-high 100 px-radius capsule primary/secondary buttons (compact 38 px header action); 4 px-radius rectangular badges (e.g. "Batterie Lithium-ion (Li-ion)", "Tunisie"); 12 px-radius raised cards with the subtle blue-gray lift `0px 2px 6px 0px rgba(95, 126, 155, 0.2)`; media stages/panels 16 px radius on the cool gradient; 1 px `#e0e4ec` hairlines between joined sections; 63 px top navigation bar (`rgba(255,255,255,0.773)`, bottom hairline); 2 px blue focus-visible outline with 2 px offset; button colour transitions 0.2 s ease.
- Iconography: simple thin rounded functional icons (chevrons, swap, battery, plug) consistent with the task's restrained stroke weight.

Left panel, top to bottom:
1. **Car card**: car label, "Batterie Lithium-ion (Li-ion)" badge, big current % and battery gauge, remaining range in km, slider "Charge actuelle" (0–100%).
2. **Trip form**: "Départ" and "Destination" searchable pickers (combobox: type to filter, grouped by governorate, Latin/Arabic match), swap button, "Planifier le trajet" button enabled when both are set and different.
3. **Verdict banner** (icon + text, never colour alone):
   - green: "Trajet faisable sans recharge — arrivée prévue à X %";
   - amber: "Recharge nécessaire — N arrêt(s) recommandé(s)";
   - red: "Trajet impossible avec cette charge" + reason and advice (e.g. raise charge / nearest reachable station).
4. **Itinerary** (when planned): vertical timeline — Départ (X %) → leg (km) → station stop card (name, power, arrival %, "Chargez jusqu'à Z %", "≈ N min") → … → Destination (arrival %). Direct case shows simply Départ → Destination with distance and arrival %.
5. **Stations on the route**: all corridor stations (name, km from start, lateral detour if any, power), recommended stops marked and numbered; clicking one highlights its map marker.

Map (Leaflet + OSM):
- Zoom/pan controls and scale; attribution "© OpenStreetMap contributors".
- City markers from the places list: at country zoom, governorate/main places; as zoom increases, more places appear; locality dots appear at high zoom (canvas renderer if needed).
- After planning: fit bounds to the route; route polyline; start and destination markers; corridor station markers (recommended ones numbered and highlighted); popups with station name, power, km along route.
- Empty state before planning: Tunisia view with cities and a short hint.

States: idle; planning (button busy, fixed minimum feedback); error (OSRM unreachable/timeout 10 s → explicit French message, previous result kept or cleared, retry possible); success. Selecting a new pair without pressing Plan keeps the old result until a new plan is requested.

### Failure handling

- OSRM network error, timeout, or non-`Ok` code: no fake distance, show a clear message and allow retry.
- Map tiles unavailable: markers and route still render on the gray canvas; no crash.
- Data file fetch failure: explicit error state.
- Invalid input (same place for start and destination, missing selection): Plan disabled with a hint.

### Verification

- Unit tests (Vitest) for the trip check on synthetic routes/stations: direct feasible; direct not feasible → one stop; multiple stops; farthest-reachable greedy choice; impossible gap (no valid sequence); reserve boundary; lateral detour consumption on both ends of a leg; target rounding to 5 %; charging-time formula; low-start-charge warning; greedy vs a hand-checked case where a nearer station also exists.
- Generator self-checks: 24 governorates, station total per table, all coordinates in Tunisia bounds and matching a locality, deterministic output, reference-trip report.
- Manual demo scenarios: Sousse → Sfax (~134 km road): default 60 % → arrives ≈ 18 % → green direct; set charge to 40 % → stop recommended (amber), updates live from the slider. Tunis → Djerba (≈ 500+ km) → multiple stops. A long remote trip at low charge → red verdict.
- Build passes (`tsc` + `vite build`) and app runs from the static build.
- Deployed on GitHub Pages from the public repo; open the public URL and verify data files, map tiles, city pickers, OSRM planning and the battery check all work from that origin; README has the live link and run/regenerate instructions.

## What's left to the builder

- Visual look, layout polish, component structure, copy wording (French), icons, marker styling.
- Exact picker interaction details and map zoom thresholds for city/locality labels.
- Tuning the corridor width, reserve floor, station counts/power mix if reference trips expose problems (the car model, its constants and the four supplied car views are fixed by the client).
- Choosing the JSON trimming details (keep fields needed for pickers, stations and map).
- Test/script tooling setup (Vitest, data generator runner).
