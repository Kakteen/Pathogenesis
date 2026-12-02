# Pathogenesis Plan

## Approved direction

- **Art:** Bioluminescent lab, with glowing organic signals on a dark, microscope-inspired world map.
- **Pathogens:** Bacterium, Virus, Mycelium, Symbiont, Silent Protein, and Nano-swarm.
- **UI:** Preact for lightweight menus and accessible interface controls; PixiJS v8 for the interactive map.

## Architecture

- Strict TypeScript + Vite; simulation rules in `src/sim/` stay deterministic and independent of rendering.
- `src/map/` decodes bundled Natural Earth / TopoJSON data and provides the PixiJS world view and touch camera.
- `src/app/` contains Preact screens, panels, and synthesized audio. Pathogen and trait definitions live in `src/data/`.
- Browser storage keeps the current game and preferences. The local service worker caches the app shell and loaded assets for offline play.

## Milestones

1. Establish the app, responsive visual system, tooling, CI, and Pages deployment workflow.
2. Render the bundled world map with country inspection, pan, pinch zoom, and signal collection.
3. Implement and test deterministic spread, evolution, human response, and six pathogen goals.
4. Finish the tutorial, scoring, saves, sound, accessibility settings, and offline support.
5. Run checks, publish through GitHub Pages, verify the live URL, and prepare the v1.0.0 release.
