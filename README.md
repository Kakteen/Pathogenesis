# Pathogenesis

**Design a life. Change the world.** Pathogenesis is a touch-first, real-time world-map biological strategy simulation game. Choose one of six distinct pathogen strains, plant Patient Zero anywhere on Earth, evolve transmissions, symptoms, and resistances across an interactive evolution web, and outmaneuver humanity's global containment and cure research.

![Pathogenesis live world-map outbreak gameplay](docs/screenshots/gameplay-map.png)

## Features

- **Six Distinct Pathogen Strains:** Bacterium, Virus, Mycelium, Symbiont, Silent Protein, and Nano-swarm, each with unique mechanics and progression unlocks.
- **Four Difficulty Tiers + Ultra Gold Medals:** Casual, Normal, Brutal, and a near-impossible **Ultra Mode** with scarce DNA, mandatory genomic screening, rapid lockdowns, and ruthless cure research—earn a Gold Medal for each strain conquered on Ultra.
- **Randomized & Custom Patient Zero:** Starts with a randomized spawn nation that you can reroll or override by tapping any country on the 172-nation world map.
- **Disease Evolution Lab & World Intel:** Evolve traits across Transmission, Symptoms, and Abilities, unlock damage combos, pop Bio/DNA/Cure bubbles, and track live world news, border closures, and cure progress.
- **Custom Theme Creator:** Pick from 5 laboratory themes or create a Custom palette from any main color with automatic accent generation and Dark / Light / System surface modes.

## Gameplay Screenshots

| Outbreak Setup & Ultra Difficulty | Patient Zero Selection |
| :---: | :---: |
| ![Title screen with pathogen selector and Ultra Mode](docs/screenshots/title-screen.png) | ![Patient Zero map selector with randomized start and reroll](docs/screenshots/patient-zero.png) |

| Disease Evolution Lab | Live Global Pandemic & News |
| :---: | :---: |
| ![Disease Evolution Lab transmission tree and trait inspector](docs/screenshots/disease-lab.png) | ![Active global outbreak with breaking world news and bubbles](docs/screenshots/gameplay-map.png) |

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

- TypeScript strict mode and Vite, with the site base configured for `/Pathogenesis/` on GitHub Pages.
- PixiJS v8 for the cached, touch-controlled world map. Preact provides the compact, accessible UI layer.
- Simulation logic is deterministic TypeScript and does not depend on PixiJS.
- The map is Natural Earth 1:110m data from the `world-atlas` package, bundled locally at build time. Natural Earth geographic data is public domain; `world-atlas` is ISC-licensed.
- Browser storage saves the current culture, progression, medals, and settings. A service worker caches the application shell and fetched build assets for offline play.

## Add a pathogen

1. Add a `PathogenDefinition` in `src/data/pathogens.ts`, including its spread profile, signature mechanic, and win description.
2. Add its mechanic rules to `advanceDay` and its win threshold to the outcome calculation in `src/sim/simulation.ts`.
3. Add a simulation test in `tests/simulation.test.ts`, then check the selection card and strategy text in the UI.

Trait costs and prerequisites are configured in `src/data/traits.ts`. English UI strings start in `src/data/strings.ts` so other languages can be added as separate dictionaries.

## Controls

Drag with one finger or a mouse to pan; pinch or use the mouse wheel to zoom; tap a country to inspect it; double-tap to zoom in. The bottom controls pause or resume the simulation and select 1×, 2×, or 3× speed. Evolution, world intel, custom color themes, sound, and haptic settings are available in the interface.

## License

The game source is MIT licensed. Map geometry is distributed under its upstream `world-atlas` ISC license and derived from Natural Earth public-domain data.
