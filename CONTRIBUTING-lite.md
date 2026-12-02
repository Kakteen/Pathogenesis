# Contributing

Thanks for helping improve Pathogenesis. Keep changes focused, preserve the original bioluminescent lab identity, and keep simulation rules deterministic and separate from rendering.

## Before opening a pull request

```sh
npm install
npm run lint
npm run typecheck
npm test
npm run build
```

Add or update Vitest coverage for simulation changes. Check the game at a narrow mobile viewport for UI or map-input changes. Pull requests should explain the player-facing change, list checks run, link related issues, and include screenshots for visible changes.

Use concise imperative commit subjects such as `feat: add fungal climate adaptation` or `fix: preserve map selection after zoom`.
