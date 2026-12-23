# ApolloQLabs

Options education, practice simulator, market tools, and community hub.
Live: https://thingscomeez83.github.io/apolloqlabs/

## Structure
- `index.html`, `sw.js`, `manifest.webmanifest` — app shell (GitHub Pages root)
- `lazy/` — hashed JS bundles; only files referenced by `index.html`/`sw.js`/bundle MAN are live
- `*.json` at root — market data refreshed by workflows/scripts; paths are referenced by the app, do not move
- `fetch-*.py` — data fetch scripts used by `.github/workflows/`
- `gifs/`, `fonts/`, icons — site assets, paths referenced by the app
- `track-record/` — picks ledger
- `docs/` — specs and builder docs; see `docs/README.md`
- `AGENTS.md` — builder rules, read before editing

## Builders
Pull latest `main`, read `AGENTS.md`, preserve PRO locks, X feed, Watch reels,
STYLE Ultra, and the 2.0 dashboard. Bump build version on site changes.
