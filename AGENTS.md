# ApolloQLabs — Instructions for AI Builders

This file is for every AI builder working on this repo: Grok, GitHub Copilot,
Muse, and any other agent. Joe (the owner) asked that these changes be
protected from being overwritten. Read this before building or pushing.

## 1. Always start from the latest main

- Fetch/pull the latest `origin/main` before building. Never build from a
  stale checkout, a stale bundle, or an older `index.html`.
- Never point `index.html` back at an older bundle reference.
  - NB-114 (`719e0d6`) accidentally reverted the live site to an old bundle
    with only 1 Facebook reel and no thumbnails. Do not repeat this.
- Automated data commits (headlines, market strip, VIX, etc.) land on main
  frequently. Reconcile by fetching; never overwrite them.

## 2. Bundle and build scheme

- The app bundle is `lazy/app.<first 12 hex chars of the file's sha256>.js`.
- When you change the bundle, write it under its new hash name and update the
  references in `index.html` and `sw.js`.
- Bump the build version `0.9.0-YYYYMMDDHHMM` in all three files:
  `index.html`, `sw.js`, `manifest.webmanifest` (this busts the service
  worker cache).
- Syntax-check the bundle with `node --check` before pushing.
- Only built output is committed here; there is no source/`build.py` in the
  repo. Edit the bundle that `index.html` currently references.

## 3. Features that must be preserved

Verify these markers exist in your final bundle before pushing. If any are
missing, stop and restore them — do not push a build that drops them.

### Watch hub Facebook Reels (commits `4069f87`, `21482ff`)
- `window.AQSocialVideos` in the bundle contains `facebook.reels` with
  **12 reels**, newest first.
- Every reel has a thumbnail source: a `youtubeVideoId` (thumbnail from
  YouTube) or a `thumbnail` field with a generated title-card data URI.
  Never leave a thumbnail blank.
- An hourly job refreshes these reels (7am–5pm America/Chicago). Do not
  hand-edit the reel list back to an older set.

### PRO gating for Free accounts (commits `3ab8d21`, `810fa87`, `272824e`)
Free accounts are locked out of the following; Pro and Ultra are not.
The pattern is a cyan **PRO** pill via `setPillLock(btn, id, 'pro', 'PRO')`,
which sets `data-tier-lock="pro"`; the capture-phase click interceptor sends
Free clicks to the Store Pro plan (`jumpToStore('plan-pro')`) with an
"Upgrade to Pro" toast. Deep links and tier downgrades are guarded too.

- **Watch** hub (gate panel: "Watch Is Included With Pro")
- **Markets > Charts** subnav entry
- **Store merch categories**: Merch, Apparel, Desk Gear, Drinkware,
  Accessories, Stickers & Prints (merch grid replaced by a Pro gate for
  Free; Memberships and Add-Ons stay open so Free users can upgrade)
- **Risk Index** (`#navRiskBtn`)
- **Seasonality** (`#navSeasonBtn`)
- **Market-Moving Reports** (`#calOpenBtn`, lock id `aq-reports-lock`)

Also preserve the pre-existing tier locks: strategy presets (4 free / 12
Pro), Playbook, Options Flow, My Stats CSV, and the Ultra features
(Ultra AI card, Custom Multi-Leg Scanner, 5Y IV Rank, Watchlist Triggers).
Market Mood stays free.

- **Charts STYLE selector is ULTRA-only** (Day Trader / Swing Trader /
  Options Trader / Long Term, in `lazy/chartstab.<hash>.js`): non-Ultra
  (Free and Pro) sees an ULTRA pill on the Style bar, style buttons carry
  `data-tier-lock="ultra"` so clicks go to Store `plan-ultra`, and
  `pickLayout` guards style layout ids. When editing chartstab, cascade:
  rename chartstab by sha256, update MAN file + SRI in the main bundle,
  rename main bundle, bump build version.

### Live X feed in Market-Moving Reports (commits `272824e`, `681a379`)
- Inside the Market-Moving Reports overlay, below the calendar card:
  "Live on X: Stock Company News" — a curated custom feed with account chips
  (@DeItaone default, @unusual_whales, @StockMKTNewz, @FirstSquawk,
  @LiveSquawk, @wallstengine).
- Per-account syndication iframes are cached (created once, toggled on chip
  switch — do not reload `src` on every switch; X rate-limits that) and
  there is a "Reload feed" button. The feed loads only for Pro/Ultra.
- CSP in `index.html`: `frame-src` must keep
  `https://syndication.twitter.com` and `https://platform.twitter.com`,
  or the feed will not render.

### ApolloQLabs 2.0 Trend Gauge modal (2026-12-23, Joe's design)
- Clicking the ApolloQLabs Trend Gauge launch button (`#openTrendGaugeBtn` /
  `#dashTrendBtn`) opens the 2.0 modal (`renderTrendGauge2` in the main
  bundle, scoped `aq-tg2-` CSS in `index.html`, dialog class
  `aq-tg2-dialog`): APOLLOQLABS 2.0 header, ticker strip, Overall Trend
  Gauge + Trend Outlook/Watch For, Price & Key Levels chart with
  1D/5D/1M/3M/6M/1Y chips and 50D/200D MA tags, five metric cards
  (Technical Score, Forward P/E, Pattern Signal, Edge Scanner, VIX
  Backdrop), Summary & Trade Insight, View Full Analysis / Trade Ideas
  footer buttons.
- All values are the site's existing published readings for the current
  ticker (scoreFor, bundled Technical Score, fundData Forward P/E, pattern
  scan, Edge Scanner, VIX backdrop, daily bars). Never hardcode mockup
  numbers; unavailable metrics show a clean fallback. This modal's design
  is Joe-approved; the rest of the site layout still stays alone.

## 4. Joe's standing rules

- **Leave the site layout alone** unless Joe explicitly asks for a design
  change. Data-only and gating changes are fine; redesigns are not.
- The gold neon theme (`9a4c8f9`) broke the app and was reverted
  (`eefeddb`). Do not reintroduce it.
- Do not change pricing/model logic unless Joe asks.

## 5. Pre-push checklist

Grep your final bundle and confirm all of these are present:

- `AQSocialVideos` with 12 Facebook reels, each with `youtubeVideoId` or
  `thumbnail`
- `aq-reports-lock`
- a PRO lock wired to `#navRiskBtn` and `#navSeasonBtn`
- `Live on X: Stock Company News`
- Watch / Charts / Store merch PRO locks

And confirm `index.html` references your new bundle and the CSP still
allows the X syndication domains. If anything is missing, stop and restore
it from the latest `origin/main` bundle before pushing.
