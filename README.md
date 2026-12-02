# Pathogenesis

**Design a life. Change the world.** Pathogenesis is an original, touch-first world-map strategy game about the origins and development of disease. Guide one of six distinct cultures through a changing world, adapt in three branches, and watch awareness and countermeasure research respond.

> Screenshot / gameplay GIF coming soon.

## Play

Play the latest deployed build at <https://einkaktus64.github.io/Pathogenesis/>.

## Run locally

Requires Node.js 22.12 or newer and npm.

```sh
npm install
npm run dev
```

Use `npm run build` for a production build, `npm run preview` to serve it locally, `npm run typecheck` for strict TypeScript checks, `npm run lint` for ESLint, and `npm test` for Vitest.

## Technology

- TypeScript strict mode and Vite, with the site base configured for `/Pathogenesis/`.
- PixiJS v8 for the cached, touch-controlled world map. Preact provides the compact, accessible UI layer.
- Simulation logic is deterministic TypeScript and does not depend on PixiJS.
- The map is Natural Earth 1:110m data from the `world-atlas` package, bundled locally at build time. Natural Earth geographic data is public domain; `world-atlas` is ISC-licensed.
- Browser storage saves the current culture and settings. A service worker caches the application shell and fetched build assets for offline play.

## Add a pathogen

1. Add a `PathogenDefinition` in `src/data/pathogens.ts`, including its spread profile, signature mechanic, and win description.
2. Add its mechanic rules to `advanceDay` and its win threshold to the outcome calculation in `src/sim/simulation.ts`.
3. Add a simulation test in `tests/simulation.test.ts`, then check the selection card and strategy text in the UI.

Trait costs and prerequisites are configured in `src/data/traits.ts`. English UI strings start in `src/data/strings.ts` so other languages can be added as separate dictionaries.

## Controls

Drag with one finger or a mouse to pan; pinch or use the mouse wheel to zoom; tap a country to inspect it; double-tap to zoom in. The bottom controls pause or resume the simulation and select 1×, 2×, or 3× speed. Evolution, color palette, sound, and haptic settings are available in the interface.

## License

The game source is MIT licensed. Map geometry is distributed under its upstream `world-atlas` ISC license and derived from Natural Earth public-domain data.
