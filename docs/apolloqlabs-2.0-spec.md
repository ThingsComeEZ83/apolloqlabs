# ApolloQLabs 2.0 — Trend Gauge + Options Flow + Position Cards spec

Prepared 2026-12-23 for Joe, updated later that night. Status: **handed to Grok/builders by Joe on 2026-12-23** ("Hand the 2.0 spec to Grok instead"). Structural redesign was paused after the first Trend Gauge attempt broke the app and was reverted; the paint-only layer IS live (see below). The Trend Gauge modal, Options Flow layout, and Position Card variants in this spec are not live yet. Build only in the staged rollout below, with Joe visual check after each stage.

Design references (Joe's images, held by Joe/Muse — ask Joe if you need them; not in this repo):
- Trend Gauge modal: `workspace/user/media_library/image/image-e5b1c989.png`
- Trend Gauge launch button: `workspace/user/media_library/image/image-f31d8649.png`
- Options Flow tab: `workspace/user/media_library/image/image-2d11f6de.png`
- Community/Personal Position Card variants: `workspace/user/media_library/image/image-4abe8900.png`

All numbers in the mockups (META $732.04, gauge 75, $18.74M premium, etc.) are placeholders. Every value must come from the site's real published data for the selected ticker. Never hardcode mockup numbers, and never change pricing/model logic to match a mockup.

## Non-negotiables (from AGENTS.md in the repo — read it first)

- Pull latest `origin/main` before building. Never build from a stale bundle or point `index.html` back at an older bundle (NB-114 did this and wiped the Watch reels).
- Preserve, and grep-verify in the final bundle before every push:
  - 12 Watch Facebook Reels with thumbnails in `window.AQSocialVideos`
  - PRO locks: Watch, Markets Charts, Options Flow (including `#flow` deep link), Store merch categories, Risk Index (`#navRiskBtn`), Seasonality (`#navSeasonBtn`), Market-Moving Reports (`#calOpenBtn`, marker `aq-reports-lock`)
  - Live X stock company news feed in Market-Moving Reports (cached per-account iframes + Reload feed) and CSP `frame-src` for `https://syndication.twitter.com` + `https://platform.twitter.com`
  - Charts STYLE selector ULTRA-only (Free/Pro get ULTRA pill, sent to Store `plan-ultra`)
  - Existing preset / Playbook / My Stats CSV / Ultra locks
  - 2.0 paint block in `index.html` (marked `2.0 paint pass`): Trade tab is the visual standard (near-black navy, gold active states, teal CTA, hairline borders). Paint-only properties; do not delete/overwrite the block, and recompute CSP `style-src` hash if regenerating `index.html`
- Leave the rest of the site layout alone. No gold-neon theme (tried, broke the app, reverted).
- Bundle scheme: `lazy/app.<first 12 hex of sha256>.js`, update refs in `index.html` + `sw.js`, bump build `0.9.0-YYYYMMDDHHMM` in `index.html`, `sw.js`, `manifest.webmanifest`, `node --check` every bundle.
- Reconcile automated data commits by fetching, never overwrite them.

## Why the first attempt failed — and the rule it creates

Trend Gauge 2.0 shipped 2026-12-23 (commits 94740f4 / 9272b12), Joe reported "you broke it again," and it was reverted (7476c12) back to bundle `lazy/app.0ee33d70a488.js`. Root cause was never confirmed — Joe didn't specify what broke, and verification was code-level only (no signed-in visual check).

Rule for the retry: **one small, independently revertible step at a time, with a signed-in visual check by Joe (or a screenshot from him) after each step before the next.** Do not swap the whole bundle in one shot with a full redesign inside it. If a step breaks anything, revert that step only.

Suggested staging:
1. Scoped CSS only (`aq-tg2-` / `aq-of2-` prefixes), no markup or JS behavior change. Push, Joe hard-refreshes, confirms site normal.
2. Static shell of the new panel behind the existing entry point, fed by existing data, no new interactions.
3. Wire interactions (range chips, tabs, filters) one group at a time.
4. Polish pass against the design image, phone width included.
Each stage: marker grep above + build bump + one commit with a clear message.

## Part 1 — Trend Gauge 2.0 modal

Entry point: clicking the existing "ApolloQLabs Trend Gauge" button (ticker pill on the right) opens the modal. Keep existing dialog behavior: Esc, backdrop click, focus return, circular close X.

Layout, top to bottom:
- Header: Λ logo, "APOLLOQLABS 2.0 / Trend Gauge", gold/blue glow wave.
- Ticker strip: ticker tile, symbol + company name, close price + date, Above/Below 200-day (✓/✗), vs 200-day %, 1-day %, 12M %, From High %.
- Left: Overall Trend Gauge — semicircular red-yellow-green gauge, needle, score, label pill (e.g. STRONG BULLISH); Trend Outlook checklist (price vs 200-day MA, long-term trend, momentum) and Watch For warnings (VIX elevated, near recent high), derived from the ticker's own data.
- Right: Price & Key Levels chart — candles from daily bars (line for 1Y), 1D/5D/1M/3M/6M/1Y chips (6M default), 50D/200D MA lines with price/MA tags, axis labels.
- Five metric cards, each mini gauge + value + label pill + one-line explanation: Technical Score, Forward P/E, Pattern Signal, Edge Scanner, VIX Backdrop.
- Summary & Trade Insight bar generated from trend/edge/VIX, with educational disclaimer.
- Footer: data-source line ("From ApolloQLabs Data: <TICKER>'s daily closing prices, … updated each weekday evening"), "View Full Analysis" (→ Technicals tab, ticker carried over), "Trade Ideas for <TICKER>" (→ Finder, ticker carried over).

Data mapping (existing published readings, as used in the reverted attempt):
- Overall score: `scoreFor` + windowReading; Technical Score: bundled series; Forward P/E: fundData fwdEps ÷ latest close; Pattern: scan tf; Edge: edgeData; VIX: scan vx; strip/chart/outlook: daily bars (`rowsFor`/`stats`).
- Missing data must show an honest empty state (dim gauge, "—", NO READING YET / NO ESTIMATE / NOT SCANNED pill, plain-English caption). No invented numbers.
- Forward P/E label bands (Cheap/Fair/Rich) are display-only.

## Part 2 — Options Flow 2.0 tab

Header area:
- Markets sub-nav: Market Overview, Options Flow (active), Unusual Activity, Earnings Calendar, Economic Calendar, Sector Heatmap.
- Title "Options Flow", subtitle "Real-time unusual options activity, volume, and premium", Last Update timestamp, Live Data indicator, refresh control.
- Ticker search + company name + price/change, range chips 1D/5D/10D/1M/3M, "Unusual Only" / "All Activity" toggle.

Stat cards row: Total Volume (vs 20D avg), Total Premium (vs 20D avg), Call Flow (% + $), Put Flow (% + $), Bullish Flow Net, Flow Sentiment gauge.
Right rail: Flow Breakdown (Premium) donut with Calls/Puts split; Premium by Strike (Top 5) bars; Options Flow Heatmap (Calls vs Puts) by strike × expiration.
Main table: Options Activity Feed with tabs — Largest Premium, Highest POP, Unusual Volume, Sweep Flow. Columns: Time (ET), Type (CALL/PUT pill), Strike, Expiration, Premium, Volume, OI, Prob. of Profit, Flow (Bullish/Strong/etc. pill).
Footer: Flow Insight bar — one or two generated sentences (dominant side, % and $ of premium, largest strikes, volume/premium vs 20-day average).

Data rules:
- Respect the existing Options Flow tier lock exactly as it behaves today; the redesign changes presentation, not gating.
- Flow labels, POP, and sentiment come from existing calculations — presentation only, no model changes.
- Empty/loading states for tickers with no flow data; never show mockup rows.

## Paint layer — DONE 2026-12-23 (do not redo)

Joe asked what could be "paint, not plumbing" and approved a paint-only pass.
- Commit `2157576` "ApolloQLabs 2.0 paint pass (CSS colors/glow only)": navy glass, neon borders/glow, gold active nav. Joe said it did not match the Trade tab; every other tab matched Practice.
- Joe chose "Make every tab match Trade." Commit `ccf81d3` "Retune 2.0 paint to match Trade tab", build `0.9.0-202612230121`: near-black navy `#050a18`/`#070d1f`, hairline borders, reduced glow, gold active states (main nav `.aq-nav-btn[aria-current=page]`, Practice segmented), teal primary buttons, P/L green `#4ade80` / red `#fb7185`.
- CSS-only in `index.html` (plus version bumps/CSP hash); JS bundle unchanged (`lazy/app.0ee33d70a488.js`); zero layout properties. Joe had not yet confirmed the retune visually when the conversation went quiet — ask/compare Practice vs Trade before further paint changes.
- Rule Joe validated: paint (colors/glow) is low-risk and revertible in one commit; new interactive JS/layout is plumbing and needs small checked steps. Trade is the visual reference standard now, not Practice and not the design images alone.

## Part 3 — Position Card variants (Community + Personal tabs)

Joe handed the 2.0 redesign, including these Community/Personal Position Card variants, to Grok/builders on 2026-12-23.
- Three densities: Standard Compact (8 per screen), Compact (12), Ultra Compact (16).
- Each card: P/L, POP/POMP, payoff mini-chart, Greeks, breakeven.
- Plumbing, not paint: new card layouts/densities. Stage it like the other parts, one density at a time, Joe visual check after each; preserve existing tier gating and position data exactly.

## Acceptance checklist (every stage, before calling it done)

- [ ] Joe hard-refreshes and confirms the site loads and the changed panel renders (signed-in; Watch/PRO areas can't be verified signed-out).
- [ ] Free vs Pro vs Ultra: PRO pills on Watch, Markets Charts, Store merch, Risk Index, Seasonality, Market-Moving Reports; STYLE selector ULTRA-only; clicks land on the right Store plan with the upgrade toast.
- [ ] X feed in Market-Moving Reports renders; switching accounts doesn't reload; Reload feed works.
- [ ] Watch shows 12 Facebook Reels, all with thumbnails.
- [ ] Phone width: panels stack, no horizontal overflow.
- [ ] Marker grep on the final bundle passes (list above); `node --check` passes; build version bumped in all three files.
- [ ] One commit per stage, message naming the stage, so any stage can be reverted alone.

## Open items Joe still needs to spot-check from 2026-12-23 (pre-2.0 work)

- Free vs Ultra PRO locks and that the X feed renders after the rate-limit fix (commit 681a379).
- STYLE selector with tier set to Pro, then Ultra (head 94ecb4f).
