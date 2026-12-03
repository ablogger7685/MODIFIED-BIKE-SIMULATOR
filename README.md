# Modified Bikes Simulator

A retro 2D side-view Indian motorcycle modification and riding simulator built with pure HTML, CSS, and modular JavaScript.

## Project Structure

- `index.html` — Main game shell, retro garage menu, garage, collection, settings, and riding HUD
- `css/style.css` — Retro workshop styling and responsive landscape mobile touch controls
- `js/config.js` — Global constants, physics tuning, reward rates, and default settings
- `js/bikes.js` — Expandable catalog of 7 classic Indian motorcycles
- `js/garage.js` — 8-category modification system and stat calculations
- `js/roads.js` — 3 Indian road environments (Highway, City Road, Village Road) and surface elevation
- `js/weather.js` — Day, Evening, Night, and Auto-Cycle lighting with automatic headlights
- `js/physics.js` — Gear ratios, wheel rotation, suspension travel, engine vibration, wheelies, and silencer flames
- `js/controls.js` — Keyboard and multi-touch pointer controls
- `js/audio.js` — Procedural Web Audio synthesizer for thumpers, 2-strokes, gear shifts, and backfires
- `js/renderer.js` — 2D pixel-art Canvas renderer for bikes, modifications, roads, and lighting
- `js/storage.js` — `localStorage` persistence for cash, unlocked bikes, mods, paint, and settings
- `js/game.js` — Main 60fps loop and screen state orchestrator
- `assets/` — Modular assets for bikes, roads, UI icons, and audio timbre profiles

## Running Locally

1. Install dependencies (if using the Vite dev server): `npm install`
2. Start the server: `npm run dev`
3. Open `http://localhost:3000` in a browser, or build static output with `npm run build` (`dist/`).

## Android APK Compatibility

The `dist/` build output (or root static files) is pure client-side HTML/CSS/JS with relative paths, ready to wrap with Capacitor (`@capacitor/android`) in a GitHub Actions workflow using `webDir: "dist"` and landscape orientation lock.
