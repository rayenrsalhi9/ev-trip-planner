# Trajet Électrique — planificateur de trajet en Tunisie

Application web statique en français pour planifier un trajet entre deux localités tunisiennes avec une voiture électrique **BYD Dolphin Surf**, visualiser sa batterie lithium-ion et obtenir des arrêts de recharge recommandés sur un vrai tracé routier.

**Démo en ligne :** [https://rayenrsalhi9.github.io/ev-trip-planner/](https://rayenrsalhi9.github.io/ev-trip-planner/)

## Fonctionnalités

- Sélection du départ et de l'arrivée parmi les délégations tunisiennes (nom latin + sous-titre arabe), avec recherche insensible aux accents, à la casse et à l'écriture arabe.
- Carte de la BYD Dolphin Surf : batterie lithium-ion 43,2 kWh, consommation 13,4 kWh/100 km, réserve de 10 %, et curseur de charge de départ (60 % par défaut) qui recalcule le verdict en direct.
- Itinéraire routier réel via OSRM (distance et tracé GeoJSON), sans fausse distance en cas d'erreur.
- Verdict en trois états : trajet direct, arrêts de recharge nécessaires, ou trajet impossible — avec avertissement si la charge de départ est sous la réserve.
- Itinéraire détaillé (charge cible arrondie à 5 %, temps de recharge arrondi à 5 min) et liste de toutes les stations du corridor, avec les arrêts recommandés identifiés.
- Carte Leaflet avec fond OpenStreetMap, tracé de la route, stations et mise en évidence de l'étape active.
- Interface responsive, navigation clavier et libellés ARIA en français.

## Stack

- React 19 + TypeScript + Vite
- Tailwind CSS v4 (`@tailwindcss/vite`)
- Leaflet + tuiles OpenStreetMap
- `@fontsource/dm-sans` (400 / 500 / 700)
- Vitest, `tsx`
- GitHub Actions → GitHub Pages

## Commandes locales

```bash
npm install       # installe les dépendances
npm run dev       # serveur de développement (http://localhost:5173)
npm test          # tests unitaires (Vitest)
npm run build     # vérification TypeScript + build de production dans dist/
npm run preview   # prévisualisation du build (http://localhost:4173)
```

## Données

Les données servies à l'exécution sont des fichiers JSON statiques dans `public/data/` (`municipalities.json`, `stations.json`, `car.json`), chargés via `${import.meta.env.BASE_URL}data/<fichier>`.

Pour les régénérer :

```bash
npx tsx scripts/generate-data.ts
```

Le script récupère un instantané des municipalités depuis `https://tn-municipality-api.vercel.app` (l'API n'est jamais appelée à l'exécution), puis génère de façon déterministe (graine `20261217`) 183 stations de recharge **fictives** réparties par gouvernorat.

> ⚠️ Les stations et leurs caractéristiques (emplacement, puissance) sont inventées pour la démonstration. Ne les utilisez pas pour planifier un vrai trajet.

## Design

Le système de design (jetons de couleur, typographie, composants) est documenté dans `docs/design/mapbox-design-system.md`. Les visuels de la voiture sont dans `src/assets/car/` (`byd.webp`, `byd-front.webp`, `byd-side.webp`, `byd-back.webp`).

## Crédits

- Données des municipalités : [Tunisian Municipality API](https://tn-municipality-api.vercel.app)
- Calcul d'itinéraire : [OSRM demo server](https://router.project-osrm.org) (meilleur effort, sans garantie de disponibilité)
- Fond de carte : © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)

## Avertissement

Projet conceptuel et démonstratif. Les stations de recharge sont fictives, la voiture connectée est simulée et le calcul d'itinéraire repose sur le serveur public de démonstration OSRM, fourni sans garantie. Ne vous fiez pas à cette application pour un trajet réel.
