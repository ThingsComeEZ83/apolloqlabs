# ApolloQLabs — Instructions for AI Builders

This file is for every AI builder working on this repo: Grok, GitHub Copilot,
Muse, and any other agent. Joe (the owner) asked that these changes be
protected from being overwritten. Read this before building or pushing.

## 1. Always start from the latest main

- Before editing `ThingsComeEZ83/apolloqlabs`, always `git pull origin main`
  and read this `AGENTS.md` file first. Never build from a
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
- Bump the build version `0.9.0-YYYYMMDDHHMM` in all four files:
  `index.html`, `sw.js`, `manifest.webmanifest`, and
  `fact-check/index.html` (this busts the service worker cache and keeps
  the fact-check page on the same asset version).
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
The **6 PRO locks**: Free accounts are locked out of the following;
Pro and Ultra are not.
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

### 2.0 Trading Dashboard and P/L graph
- Do not overwrite or remove the **2.0 Trading Dashboard** or its
  **interlaid P/L graph**. Carry both over intact in any bundle or
  `index.html` regeneration, and confirm they are still present in the
  final build before pushing.

### ApolloQLabs 2.0 paint (commits `2157576`, `ccf81d3`, `50e0db8`)
- The marked `2.0 paint pass` CSS block at the end of the `<style>` in
  `index.html` is the site-wide 2.0 paint layer. **Trade tab is the visual
  standard**: near-black navy (`#050a18`/`#070d1f`), gold (`#f0b93a`)
  active states, teal primary CTA, hairline borders, subtle glow. Every
  tab should match Trade.
- Paint-only rules: only `color`, `background`, `border-color`,
  `box-shadow`, `text-shadow`, and scrollbar colors in that block. No
  sizing, positioning, display, flex/grid, font-size, overflow, z-index,
  transform, border-width/radius, or content changes — those broke the
  app before (gold theme, Trend Gauge 2.0). No JS changes for paint.
- Do not delete or overwrite the paint block when editing `index.html`;
  if you regenerate `index.html`, carry the block over and recompute the
  CSP `style-src` SHA-256 hash for the new style content.

## 4. Joe's standing rules

- **Leave the site layout alone** unless Joe explicitly asks for a design
  change. Data-only and gating changes are fine; redesigns are not.
- The gold neon theme (`9a4c8f9`) broke the app and was reverted
  (`eefeddb`). Do not reintroduce it.
- Do not change pricing/model logic unless Joe asks.
- **Only change what Joe asks for**; leave the rest of the site alone.
- Copy rules: use **"probability"** (never "chance") and **"assistant"**
  (never "co-pilot"); never write "plain English"; keep long text out of
  phone Markets unless it is in a popup.
- Sync any notifications via **Firestore** on both desktop and phone.
- **Never touch Practice trades or Josh's account.**

## 5. Pre-push checklist

Grep your final bundle and confirm all of these are present:

- `AQSocialVideos` with 12 Facebook reels, each with `youtubeVideoId` or
  `thumbnail`
- `aq-reports-lock`
- a PRO lock wired to `#navRiskBtn` and `#navSeasonBtn`
- `Live on X: Stock Company News`
- Watch / Charts / Store merch PRO locks
- `2.0 paint pass` block present in `index.html` (Trade-matched paint)
- 2.0 Trading Dashboard and interlaid P/L graph present
- Charts STYLE selector still ULTRA-only

And confirm `index.html` references your new bundle and the CSP still
allows the X syndication domains. If anything is missing, stop and restore
it from the latest `origin/main` bundle before pushing.

## 6. ApolloQLabs 2.0 redesign spec (for Grok/builders)

Joe handed the structural 2.0 redesign to Grok/builders on 2026-12-23.
Read `docs/apolloqlabs-2.0-spec.md` before any 2.0 work: Trend Gauge
modal, Options Flow tab, and Community/Personal Position Card variants,
with staged rollout (scoped CSS, shell, interactions, polish), one
revertible commit per stage, and Joe's visual check after each stage.
The preserve list and pre-push checklist above apply to every stage.
Leave layout alone outside the spec'd areas; no pricing/model logic
changes; never hardcode mockup numbers.
