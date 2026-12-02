# Repository Guidelines

## Project Structure

- `src/app/` contains Preact screens and UI controls; `src/map/` owns PixiJS rendering and bundled Natural Earth geometry.
- `src/sim/` is the renderer-independent deterministic game model. `src/data/` holds pathogen, trait, and English string definitions.
- `public/` contains the offline shell, web manifest, and icon. `tests/` contains Vitest simulation tests.

## Development Commands

- `npm install` installs the pinned project dependencies; use Node.js 22.12 or newer.
- `npm run dev` starts Vite locally; `npm run build` runs strict TypeScript build checks and produces `dist/`.
- `npm run lint`, `npm run typecheck`, and `npm test` run ESLint, TypeScript, and Vitest respectively.

## Style & Testing

Use TypeScript strict mode, two-space indentation, single quotes, and trailing commas. Prettier configuration is in `.prettierrc.json`; ESLint uses `eslint.config.js`. Keep simulation rules in `src/sim/` and add or update deterministic tests for gameplay changes. Test UI changes at phone-sized viewports when possible.

## Commits & Pull Requests

Use concise imperative Conventional Commit subjects, such as `feat: add climate adaptation` or `fix: preserve map selection`. Pull requests should explain the player-facing change, list checks run, link related issues, and include screenshots for visible changes.

## Configuration

Do not commit credentials or local environment files. The game has no runtime API or secret configuration; saves and preferences stay in browser storage.
