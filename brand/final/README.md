# Trajet Électrique — brand mark handoff

Chosen direction: **B — Switchback** (lightning bolt read as a switchback road, departure dot → arrival dot).

Colours: Action blue `#007afc` (symbol) · Ink `#0e1012` (wordmark) · White `#ffffff` (reversed).

## Files

| File | Use |
| --- | --- |
| `switchback-logo-horizontal-color.svg` | Navbar / light surfaces (blue symbol + ink wordmark "Trajet Électrique") |
| `switchback-logo-horizontal-dark.svg` | Dark surfaces (blue symbol + white wordmark) |
| `switchback-logo-horizontal-mono.svg` | One-colour ink printing |
| `switchback-symbol-color.svg` | Symbol alone (blue) |
| `switchback-symbol-small.svg` | Simplified small-size cut (thicker bolt, larger dots) |
| `web/` | Favicon / app-icon set, webmanifest, head snippet |

Ready-to-ship copies already placed in the app:
`public/` (favicon set + webmanifest) and `src/assets/brand/` (navbar logo + symbol).

## Usage

Navbar: import `logo-horizontal-color.svg` (or `logo-horizontal-dark.svg` on dark headers) and render at
**height 36 px** (28–40 px range); wrap it in a link with `aria-label="Trajet Électrique — Accueil"`.
Wordmark is outlined DM Sans Bold — no font dependency.

`index.html` head (matches `public/`):

```html
<link rel="icon" href="favicon.ico" sizes="48x48">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="manifest" href="site.webmanifest">
<meta name="theme-color" content="#007afc">
```

Paths are relative so the GitHub Pages subpath works.

## Rules

- Clear space around the lockup: at least the diameter of the arrival dot (≈ 1/5 of symbol height).
- Minimum sizes: symbol 16 px; horizontal lockup 120 px wide.
- Do not stretch, add shadows/gradients, recolor the wordmark blue, or place the blue symbol on mid-blue.
- On blue fills use the white symbol or mono version.

## Notes

- The bolt is built with a round-capped stroke (clean SVG, scales correctly); expand strokes to filled
  outlines in a vector editor before print, cutting or embroidery handoff.
- Favicon/app icons use the thicker small-size cut with a blue `#007afc` tile and white mark.
- Trademark clearance not performed — run a search before public launch.
