# ApolloQLabs — Copilot Instructions

Read [`AGENTS.md`](../AGENTS.md) at the repo root before making changes.
It is the authoritative guardrails file for every AI builder (Copilot,
Grok, Muse). In brief:

- Before editing, always `git pull origin main` and read `AGENTS.md`.
  Never build from a stale bundle or point `index.html` back at an older bundle (NB-114 `719e0d6`
  did this once and reverted the site to a 1-reel bundle).
- Bundle: `lazy/app.<first 12 hex of sha256>.js`; update refs in
  `index.html` + `sw.js`; bump build version `0.9.0-YYYYMMDDHHMM` in
  `index.html`, `sw.js`, `manifest.webmanifest`; `node --check` the bundle.
- Preserve, and verify markers in the final bundle before pushing:
  - Watch hub: 12 Facebook Reels with thumbnails (`youtubeVideoId` or
    `thumbnail` data URI) in `window.AQSocialVideos`
  - PRO gating for Free accounts (cyan PRO pill via `setPillLock`, click
    goes to Store `plan-pro`): Watch, Markets Charts, Store merch
    categories, Risk Index (`#navRiskBtn`), Seasonality (`#navSeasonBtn`),
    Market-Moving Reports (`#calOpenBtn`, `aq-reports-lock`), plus the
    existing preset/Playbook/Options Flow/Ultra locks
  - Live X stock company news feed inside Market-Moving Reports
    ("Live on X: Stock Company News", cached per-account iframes + Reload
    feed); CSP `frame-src` must keep `https://syndication.twitter.com`
    and `https://platform.twitter.com`
- Also preserve the Ultra-only Charts STYLE selector, the 2.0 Trading
  Dashboard, and its interlaid P/L graph; verify all protected features
  are still in the final bundle before pushing to `main`.
- Only change what Joe asks for; leave the rest of the site layout alone
  unless Joe explicitly asks. Do not reintroduce the reverted gold neon theme (`9a4c8f9` / `eefeddb`).
- Automated data commits land often; reconcile by fetching, never
  overwrite them.
- Copy rules: "probability" (never "chance"), "assistant" (never
  "co-pilot"), never write "plain English", and keep long text out of
  phone Markets unless it is in a popup.
- Sync any notifications via Firestore on both desktop and phone. Never
  touch Practice trades or Josh's account.
