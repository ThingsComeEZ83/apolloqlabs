/* ==========================================================================
   ApolloQLabs Mobile Native Redesign (v2.1) — Scoped Strictly to <= 768px
   Composes native views reusing real DOM/data & forwarding taps to real controls.
   No innerHTML, no eval. Preserves PRO locks, #alertsBell, Practice C, Live X,
   12 Facebook Reels, original logo, and copy rules.
   ========================================================================== */
(function () {
  'use strict';
  var mq = window.matchMedia('(max-width: 768px)');
  if (!mq.matches) return;

  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
        var v = attrs[k];
        if (v == null) continue;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'onclick') el.addEventListener('click', v);
        else el.setAttribute(k, String(v));
      }
    }
    if (children) {
      for (var i = 0; i < children.length; i++) {
        var c = children[i];
        if (c == null) continue;
        el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      }
    }
    return el;
  }

  function makeHdr(id, eyebrow, whiteTxt, goldTxt, rightEl) {
    var left = h('div', null, [
      h('span', { class: 'm2-eyebrow', text: eyebrow }),
      h('h1', { class: 'm2-h1' }, [
        whiteTxt + ' ',
        h('span', { class: 'm2-gold', text: goldTxt })
      ])
    ]);
    var kids = [left];
    if (rightEl) kids.push(rightEl);
    return h('div', { id: id, class: 'm2-hdr' }, kids);
  }

  function makeSeg(id, ariaLabel, items, activeId, onChange) {
    var wrap = h('div', { id: id, class: 'm2-seg', role: 'tablist', 'aria-label': ariaLabel });
    items.forEach(function (it) {
      var btn = h('button', {
        type: 'button',
        class: 'm2-seg-btn' + (it.id === activeId ? ' is-on' : ''),
        role: 'tab',
        'aria-selected': it.id === activeId ? 'true' : 'false',
        'data-val': it.id,
        text: it.label,
        onclick: function () {
          var all = wrap.querySelectorAll('.m2-seg-btn');
          for (var j = 0; j < all.length; j++) {
            var on = all[j].getAttribute('data-val') === it.id;
            all[j].classList.toggle('is-on', on);
            all[j].setAttribute('aria-selected', on ? 'true' : 'false');
          }
          onChange(it.id);
        }
      });
      wrap.appendChild(btn);
    });
    return wrap;
  }

  function makeRow(icon, title, sub, isPro, onClick) {
    var kids = [
      h('span', { class: 'm2-row-ic', 'aria-hidden': 'true', text: icon }),
      h('span', { class: 'm2-row-txt' }, [
        h('span', { class: 'm2-row-title', text: title }),
        h('span', { class: 'm2-row-sub', text: sub })
      ])
    ];
    if (isPro) kids.push(h('span', { class: 'm2-pro-pill', text: 'PRO' }));
    kids.push(h('span', { class: 'm2-chev', 'aria-hidden': 'true', text: '›' }));
    return h('button', { type: 'button', class: 'm2-row', onclick: onClick }, kids);
  }

  /* ── 1. MARKETS: NATIVE HOME (TICKER + SEARCH + SWIPE CARDS + PANELS) ─── */
  function extractRealIndices() {
    var out = [];
    var tiles = document.querySelectorAll('#fMoodStrip .ms-tile');
    for (var i = 0; i < tiles.length && out.length < 6; i++) {
      var t = tiles[i];
      var txt = (t.textContent || '').replace(/\s+/g, ' ').trim();
      var nameEl = t.querySelector('h3, h4, .ms-name, .ms-title, strong');
      var name = nameEl ? nameEl.textContent.replace(/\?/g, '').trim() : '';
      if (!name) {
        var nm = txt.match(/^(S&P 500|Nasdaq 100|Nasdaq Futures|Dow Jones|Dow 30|Russell 2000|VIX|Gold|Crude Oil|Bitcoin|10Y Treasury)/i);
        name = nm ? nm[1] : '';
      }
      if (!name) continue;
      // Short honest label (never mislabel index value as ETF symbol)
      var shortName = name.replace(/^Dow Jones.*/i, 'Dow Jones').replace(/^Nasdaq Futures/i, 'Nasdaq Fut');
      var pxMatch = txt.match(/(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d{2,4}\.\d{2})/);
      var chgMatch = txt.match(/([+-]\d+(?:\.\d+)?%)/);
      if (!pxMatch) continue;
      var px = pxMatch[1];
      var chg = chgMatch ? chgMatch[1] : '';
      var isUp = chg ? chg.charAt(0) !== '-' : true;
      var svg = t.querySelector('svg');
      out.push({ name: shortName, px: px, chg: chg, isUp: isUp, svg: svg, tile: t });
    }
    return out;
  }

  function openMarketsPanel(panelKey) {
    var view = document.getElementById('view-markets');
    if (!view) return;
    if (panelKey === 'charts') {
      if (window.AQApp && window.AQApp.showTab) window.AQApp.showTab('charts');
      return;
    }
    if (panelKey === 'reports') {
      var cal = document.getElementById('calOpenBtn');
      if (cal) cal.click();
      return;
    }
    view.setAttribute('data-m2-mk', 'panel');
    var targetMap = {
      indices: '#fMoodStrip',
      events: '#fEventsRow, #fDailyVix',
      tbills: '.tbill-row, #tbillCard, #fRates',
      tools: '#fDailyVix, #mkToolsRow, .mk-cards-row',
      heatmaps: '#mHeatmaps, [id*="heat" i]',
      pairs: '#mPairs, [id*="pair" i]'
    };
    var sel = targetMap[panelKey] || '#fMoodStrip';
    var target = view.querySelector(sel);
    if (target) {
      try { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (_) {}
    }
  }

  function wireMarkets() {
    var view = document.getElementById('view-markets');
    if (!view) return;
    if (!view.getAttribute('data-m2-mk')) view.setAttribute('data-m2-mk', 'home');

    // Back bar when drilled into a legacy Markets panel
    if (!document.getElementById('m2MkBackBar')) {
      var backBar = h('div', { id: 'm2MkBackBar' }, [
        h('button', {
          type: 'button',
          class: 'm2-back-pill',
          text: '← Back to Markets',
          onclick: function () { view.setAttribute('data-m2-mk', 'home'); window.scrollTo(0, 0); }
        })
      ]);
      view.insertBefore(backBar, view.firstChild);
    }

    var home = document.getElementById('m2MarketsHome');
    if (!home) {
      home = h('div', { id: 'm2MarketsHome' });
      var tickerRow = h('div', { id: 'm2TickerRow', class: 'm2-ticker-row', 'aria-label': 'Major indices' });
      var hdr = makeHdr('m2MkHdr', 'Markets', 'Today at a', 'glance');

      // Native search bar forwarding to real symbol input
      var searchInp = h('input', {
        id: 'm2MkSearchInp',
        type: 'search',
        class: 'm2-search-inp',
        placeholder: 'Search a symbol — try NVDA',
        'aria-label': 'Search a stock or ETF symbol'
      });
      var doSearch = function () {
        var q = (searchInp.value || '').trim().toUpperCase();
        if (!q) return;
        var realInp = view.querySelector('input[type="text"], input[type="search"]');
        if (realInp && realInp !== searchInp) {
          realInp.value = q;
          realInp.dispatchEvent(new Event('input', { bubbles: true }));
          var realBtn = view.querySelector('button[id*="quote" i], button[id*="go" i], .m-q-go');
          if (realBtn) realBtn.click();
          else openMarketsPanel('indices');
        }
      };
      searchInp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); doSearch(); } });
      var searchBar = h('div', { class: 'm2-search-bar' }, [
        searchInp,
        h('button', { type: 'button', class: 'm2-search-go', text: 'Search', onclick: doSearch })
      ]);

      var swipeWrap = h('div', { id: 'm2IdxSwipe', class: 'm2-swipe-cards', 'aria-label': 'Index overview cards' });

      var panelsLbl = h('div', { class: 'm2-sec-lbl', text: 'Panels' });
      var panelsGroup = h('div', { class: 'm2-group' }, [
        makeRow('📈', 'Live Charts', 'Candlesticks, SMAs & volume profile', true, function () { openMarketsPanel('charts'); }),
        makeRow('📰', 'Market-Moving Reports', 'Economic calendar & Live X news', true, function () { openMarketsPanel('reports'); }),
        makeRow('🏛️', 'Economic Events & VIX', 'CPI, FOMC, jobs & daily volatility', false, function () { openMarketsPanel('events'); }),
        makeRow('🏦', 'T-Bills & Rates', 'Treasury yields & risk-free curve', false, function () { openMarketsPanel('tbills'); }),
        makeRow('🧭', 'Market Tools & Mood', 'Breadth, risk index & seasonality', false, function () { openMarketsPanel('tools'); }),
        makeRow('🗺️', 'Heatmaps & Pairs', 'Sector performance & correlations', false, function () { openMarketsPanel('heatmaps'); })
      ]);

      home.appendChild(tickerRow);
      home.appendChild(hdr);
      home.appendChild(searchBar);
      home.appendChild(swipeWrap);
      home.appendChild(panelsLbl);
      home.appendChild(panelsGroup);
      view.insertBefore(home, view.firstChild);
    }

    // Populate ticker pills & swipe cards from real DOM index data
    var indices = extractRealIndices();
    if (indices.length) {
      var tr = document.getElementById('m2TickerRow');
      var sw = document.getElementById('m2IdxSwipe');
      if (tr && !tr.getAttribute('data-m2-filled')) {
        tr.setAttribute('data-m2-filled', '1');
        while (tr.firstChild) tr.removeChild(tr.firstChild);
        indices.slice(0, 4).forEach(function (idx) {
          tr.appendChild(h('button', {
            type: 'button',
            class: 'm2-tick-pill',
            onclick: function () { openMarketsPanel('charts'); }
          }, [
            h('span', { class: 'm2-tick-name', text: idx.name }),
            h('span', { class: 'm2-tick-nums' }, [
              h('span', { class: 'm2-tick-px', text: idx.px }),
              h('span', { class: 'm2-tick-chg ' + (idx.isUp ? 'is-up' : 'is-dn'), text: idx.chg })
            ])
          ]));
        });
      }
      if (sw && !sw.getAttribute('data-m2-filled')) {
        sw.setAttribute('data-m2-filled', '1');
        while (sw.firstChild) sw.removeChild(sw.firstChild);
        indices.forEach(function (idx) {
          var sparkBox = h('div', { class: 'm2-idx-spark' });
          if (idx.svg) sparkBox.appendChild(idx.svg.cloneNode(true));
          sw.appendChild(h('button', {
            type: 'button',
            class: 'm2-idx-card',
            onclick: function () {
              if (idx.tile) idx.tile.click();
              openMarketsPanel('charts');
            }
          }, [
            h('span', { class: 'm2-idx-name', text: idx.name }),
            h('span', { class: 'm2-idx-px', text: idx.px }),
            h('span', { class: 'm2-idx-chg ' + (idx.isUp ? 'is-up' : 'is-dn'), text: (idx.chg ? idx.chg + ' 12M' : 'Delayed') }),
            sparkBox
          ]));
        });
      }
    }
  }

  /* ── 2. TRADE: KPI STRIP + VISIBLE PAPER TRADE CTA + REACHABLE TOOLS ──── */
  function readKpiVal(labelRe) {
    var kpis = document.querySelectorAll('#kpis .kpi, #view-dash .kpi');
    for (var i = 0; i < kpis.length; i++) {
      var kEl = kpis[i].querySelector('.k');
      var lbl = (kEl ? kEl.textContent : kpis[i].textContent || '').trim();
      if (labelRe.test(lbl)) {
        var vEl = kpis[i].querySelector('.v');
        var v = vEl ? vEl.textContent.trim() : '';
        if (v) return v;
      }
    }
    return '—';
  }

  function syncTradeKpis() {
    var mp = readKpiVal(/max\s*profit/i);
    var ml = readKpiVal(/max\s*loss/i);
    var pop = readKpiVal(/prob/i);
    var e1 = document.getElementById('m2KpiMp');
    var e2 = document.getElementById('m2KpiMl');
    var e3 = document.getElementById('m2KpiPop');
    if (e1 && mp !== '—') e1.textContent = mp;
    if (e2 && ml !== '—') e2.textContent = ml;
    if (e3 && pop !== '—') e3.textContent = pop;
  }

  function wireTrade() {
    var view = document.getElementById('view-dash');
    if (!view) return;
    if (!view.getAttribute('data-m2-dash')) view.setAttribute('data-m2-dash', 'overview');

    if (!document.getElementById('m2TradeHdr')) {
      var hdr = makeHdr('m2TradeHdr', 'Trade', 'Options', 'lab');
      var seg = makeSeg('m2DashSeg', 'Trade view', [
        { id: 'overview', label: 'Overview' },
        { id: 'inputs', label: 'Inputs & Legs' },
        { id: 'summary', label: 'Summary & Risk' }
      ], 'overview', function (val) {
        view.setAttribute('data-m2-dash', val);
        if (val === 'overview') syncTradeKpis();
      });

      var tools = h('div', { id: 'm2TradeTools', class: 'm2-trade-tools' }, [
        h('button', { type: 'button', class: 'm2-ttool-btn', onclick: function () { window.AQApp && window.AQApp.showTab('flow'); } }, [
          'Flow', h('span', { class: 'm2-pro-pill', text: 'PRO' })
        ]),
        h('button', { type: 'button', class: 'm2-ttool-btn', onclick: function () { window.AQApp && window.AQApp.showTab('finder'); } }, [
          'Finder', h('span', { class: 'm2-pro-pill', text: 'PRO' })
        ]),
        h('button', { type: 'button', class: 'm2-ttool-btn', text: 'Planner', onclick: function () { window.AQApp && window.AQApp.showTab('planner'); } })
      ]);

      var kpis = h('div', { id: 'm2TradeKpis', class: 'm2-trade-kpis' }, [
        h('div', { class: 'm2-tkpi' }, [
          h('span', { class: 'm2-tkpi-lbl', text: 'Max Profit' }),
          h('strong', { id: 'm2KpiMp', class: 'm2-tkpi-val is-up', text: '—' })
        ]),
        h('div', { class: 'm2-tkpi' }, [
          h('span', { class: 'm2-tkpi-lbl', text: 'Max Loss' }),
          h('strong', { id: 'm2KpiMl', class: 'm2-tkpi-val is-dn', text: '—' })
        ]),
        h('div', { class: 'm2-tkpi is-gold' }, [
          h('span', { class: 'm2-tkpi-lbl', text: 'Probability' }),
          h('strong', { id: 'm2KpiPop', class: 'm2-tkpi-val is-gold', text: '—' })
        ])
      ]);

      var ctaRow = h('div', { id: 'm2TradeCtaRow', class: 'm2-trade-cta-row' }, [
        h('button', {
          type: 'button',
          class: 'm2-gold-btn',
          text: '⚡ Paper Trade · Fake Money',
          onclick: function () {
            var realBtn = document.getElementById('saveTrade');
            if (realBtn) realBtn.click();
          }
        }),
        h('button', {
          type: 'button',
          class: 'm2-trade-sec-btn',
          text: 'Edit Legs',
          onclick: function () {
            var btn = document.querySelector('#m2DashSeg [data-val="inputs"]');
            if (btn) btn.click();
          }
        })
      ]);

      var first = view.firstChild;
      view.insertBefore(hdr, first);
      view.insertBefore(seg, first);
      view.insertBefore(tools, first);
      view.insertBefore(kpis, first);
      view.insertBefore(ctaRow, first);
    }
    syncTradeKpis();
  }

  /* ── 3. PRACTICE: FOLD DUPLICATE CARD + COMPACT OPEN POSITIONS ────────── */
  function wirePractice() {
    var view = document.getElementById('view-sim');
    if (!view) return;
    if (!document.getElementById('m2SimHdr')) {
      view.insertBefore(makeHdr('m2SimHdr', 'Practice', 'Paper', 'account'), view.firstChild);
    }

    var empty = view.querySelector('.sim-empty');
    if (empty) {
      var sub = empty.querySelector('.sim-empty-s');
      if (sub && !sub.getAttribute('data-m2-short')) {
        sub.setAttribute('data-m2-short', '1');
        sub.textContent = 'Test strategies with $100,000 fake money and real options math.';
      }
      var steps = empty.querySelector('.sim-steps');
      if (steps && !empty.querySelector('.m2-sim-steps-btn')) {
        steps.classList.add('m2-collapsed');
        // Fold content of duplicate #pcEmptyBox into the guide
        var dup = document.getElementById('pcEmptyBox');
        if (dup && !steps.getAttribute('data-m2-folded')) {
          steps.setAttribute('data-m2-folded', '1');
          var note = h('li', { text: 'Your $100,000 fake-money practice account tracks live payoff, probability, and Greeks with zero real-money risk.' });
          steps.appendChild(note);
        }
        var toggle = h('button', {
          type: 'button',
          class: 'm2-disc-btn m2-sim-steps-btn',
          text: 'How practice trades work ▾',
          onclick: function () {
            var hidden = steps.classList.toggle('m2-collapsed');
            toggle.textContent = hidden ? 'How practice trades work ▾' : 'Hide guide ▴';
          }
        });
        steps.parentElement.insertBefore(toggle, steps);
      }
    }

    // Make open position cards compact with tap-to-expand chart/Greeks
    var cards = view.querySelectorAll('#simPositions .pc-pos-card, #simPositions > .card, #simPositions > div[data-pos]');
    for (var i = 0; i < cards.length; i++) {
      (function (card) {
        if (card.getAttribute('data-m2-pos')) return;
        card.setAttribute('data-m2-pos', '1');
        card.classList.add('pc-pos-card');
        if (!card.querySelector('.m2-pos-exp')) {
          var exp = h('button', {
            type: 'button',
            class: 'm2-disc-btn m2-pos-exp',
            text: 'Payoff & Greeks ▾',
            onclick: function () {
              var open = card.classList.toggle('m2-pos-expanded');
              exp.textContent = open ? 'Hide details ▴' : 'Payoff & Greeks ▾';
            }
          });
          card.appendChild(exp);
        }
      })(cards[i]);
    }
  }

  /* ── 4. LEARN: 1-LINE PROGRESS + CONTINUE + GROUPED LESSONS ───────────── */
  function wireLearn() {
    var view = document.getElementById('view-learn');
    var hub = document.getElementById('l2Hub');
    if (!view || !hub) return;

    if (!document.getElementById('m2LearnHdr')) {
      view.insertBefore(makeHdr('m2LearnHdr', 'Academy', 'Continue', 'learning'), view.firstChild);
    }

    if (!document.getElementById('m2LearnProg')) {
      var topTxt = (hub.querySelector('.l2-top')?.textContent || '').replace(/\s+/g, ' ');
      var pctM = topTxt.match(/(\d+%)/);
      var modM = topTxt.match(/(\d+\s+of\s+\d+\s+modules)/i);
      var prog = h('div', { id: 'm2LearnProg', class: 'm2-learn-prog' }, [
        h('span', null, [
          h('span', { class: 'm2-lp-pct', text: pctM ? pctM[1] : '0%' }),
          ' · ' + (modM ? modM[1] : '0 of 27 modules')
        ]),
        h('span', { text: 'Who Invests ›', style: 'color:#f5c542;cursor:pointer;', onclick: function () { window.AQApp && window.AQApp.showTab('investors'); } })
      ]);
      hub.insertBefore(prog, hub.firstChild);
    }

    var grid = document.getElementById('l2Grid');
    if (grid && !document.getElementById('m2LearnMore')) {
      grid.classList.add('m2-learn-trimmed');
      var total = grid.children.length || 27;
      var btn = h('button', {
        id: 'm2LearnMore',
        type: 'button',
        class: 'm2-disc-btn',
        text: 'Show all ' + total + ' modules ▾',
        onclick: function () {
          var trimmed = grid.classList.toggle('m2-learn-trimmed');
          btn.textContent = trimmed ? ('Show all ' + total + ' modules ▾') : 'Show fewer modules ▴';
        }
      });
      grid.parentElement.insertBefore(btn, grid.nextSibling);
    }
  }

  /* ── 5. STORE: ONE SECTION AT A TIME + COMPACT PLANS + NFT VAULT ──────── */
  function wireStore() {
    var view = document.getElementById('view-store');
    var root = document.getElementById('stRoot');
    if (!view || !root) return;
    if (!view.getAttribute('data-m2-store')) view.setAttribute('data-m2-store', 'plans');

    if (!document.getElementById('m2StoreHdr')) {
      var cartBtn = h('button', {
        id: 'm2CartPill',
        type: 'button',
        class: 'm2-search-go',
        text: 'Cart 0',
        onclick: function () {
          var real = document.getElementById('stCartBtn');
          if (real) real.click();
        }
      });
      var hdr = makeHdr('m2StoreHdr', 'Store', 'Plans', '& gear', cartBtn);

      var cats = [
        { id: 'plans', label: 'Plans' },
        { id: 'apps', label: '66 Apps' },
        { id: 'addons', label: 'Add-Ons' },
        { id: 'merch', label: 'Merch', pro: true },
        { id: 'nft', label: 'NFT Vault' }
      ];
      var catBar = h('div', { id: 'm2StoreCats', class: 'm2-store-cats', role: 'tablist' });
      cats.forEach(function (c) {
        var kids = [c.label];
        if (c.pro) kids.push(h('span', { class: 'm2-pro-pill', text: 'PRO' }));
        var b = h('button', {
          type: 'button',
          class: 'm2-scat-btn' + (c.id === 'plans' ? ' is-on' : ''),
          'data-cat': c.id,
          onclick: function () {
            view.setAttribute('data-m2-store', c.id);
            var all = catBar.querySelectorAll('.m2-scat-btn');
            for (var j = 0; j < all.length; j++) all[j].classList.toggle('is-on', all[j] === b);
          }
        }, kids);
        catBar.appendChild(b);
      });

      root.insertBefore(catBar, root.firstChild);
      root.insertBefore(hdr, root.firstChild);
    }

    // Sync Cart count
    var realCart = document.getElementById('stCartBtn');
    var m2Cart = document.getElementById('m2CartPill');
    if (realCart && m2Cart) m2Cart.textContent = (realCart.textContent || 'Cart 0').replace(/\s+/g, ' ').trim();

    // Add "See all features" accordion to each plan card so all 3 tiers fit on screen together
    var plans = view.querySelectorAll('.st-plan');
    for (var i = 0; i < plans.length; i++) {
      (function (p) {
        if (p.querySelector('.m2-plan-tog')) return;
        var tog = h('button', {
          type: 'button',
          class: 'm2-disc-btn m2-plan-tog',
          text: 'See all features ▾',
          onclick: function () {
            var open = p.classList.toggle('m2-plan-open');
            tog.textContent = open ? 'Hide features ▴' : 'See all features ▾';
          }
        });
        p.appendChild(tog);
      })(plans[i]);
    }
  }

  /* ── 6. WATCH: NATIVE 2-COL 12-REEL GRID + YOUTUBE + SOCIAL + STORY ───── */
  function wireWatch() {
    var view = document.getElementById('view-watch');
    if (!view) return;
    var fbQuad = view.querySelector('.wt-fb');
    if (!fbQuad) return; // Locked state untouched

    if (!view.getAttribute('data-m2-wt')) view.setAttribute('data-m2-wt', 'reels');

    if (!document.getElementById('m2WatchHdr')) {
      var hdr = makeHdr('m2WatchHdr', 'Watch', 'Latest', 'reels');
      var seg = makeSeg('m2WatchSeg', 'Watch channels', [
        { id: 'reels', label: '12 Reels' },
        { id: 'yt', label: 'YouTube' },
        { id: 'social', label: 'Social' }
      ], 'reels', function (val) {
        view.setAttribute('data-m2-wt', val);
      });
      view.insertBefore(seg, view.firstChild);
      view.insertBefore(hdr, view.firstChild);
    }

    var imgs = fbQuad.querySelectorAll('img');
    if (imgs.length && !document.getElementById('m2ReelGridWrap')) {
      var grid = h('div', { class: 'm2-reel-grid' });
      for (var i = 0; i < imgs.length; i++) {
        (function (img, idx) {
          var clickTarget = img.closest('button, a, .wt-thumb, .wt-timg-w') || img;
          var card = h('button', {
            type: 'button',
            class: 'm2-reel-card',
            onclick: function () {
              // Switch to FB player or trigger real reel thumb click
              view.setAttribute('data-m2-wt', 'fb-play');
              if (clickTarget && clickTarget.click) clickTarget.click();
            }
          }, [
            h('img', { src: img.src, alt: img.alt || ('Reel ' + (idx + 1)), loading: 'lazy' }),
            h('span', { class: 'm2-reel-badge', text: '▶ Reel ' + (idx + 1) }),
            h('span', { class: 'm2-reel-title', text: img.alt || ('ApolloQLabs Reel ' + (idx + 1)) })
          ]);
          grid.appendChild(card);
        })(imgs[i], i);
      }

      // Quick links row for Live X & Story PDF
      var extras = h('div', { class: 'm2-group' }, [
        makeRow('📰', 'Live X Stock News', 'Real-time market headlines & posts', false, function () {
          var cal = document.getElementById('calOpenBtn');
          if (cal) cal.click();
        }),
        makeRow('📖', 'Our Story (PDF)', 'Read the ApolloQLabs story', false, function () {
          var st = view.querySelector('a[href*="story" i], a[href*=".pdf" i], button[class*="story" i]');
          if (st) st.click();
        })
      ]);

      var wrap = h('div', { id: 'm2ReelGridWrap' }, [grid, extras]);
      var segEl = document.getElementById('m2WatchSeg');
      if (segEl && segEl.parentElement) segEl.parentElement.insertBefore(wrap, segEl.nextSibling);
    }
  }

  /* ── 7. WHO INVESTS & OPTIONS FLOW: NATIVE HEADERS + COLLAPSED REPORTS ── */
  function wireInvestorsAndFlow() {
    var inv = document.getElementById('view-investors');
    if (inv && !document.getElementById('m2InvHdr')) {
      inv.insertBefore(makeHdr('m2InvHdr', 'IRS Tax Data', 'Who', 'invests'), inv.firstChild);
    }
    var invGrid = document.querySelector('#invBody .inv-grid');
    if (invGrid && !document.getElementById('m2InvMore')) {
      invGrid.classList.add('m2-collapsed');
      var btn = h('button', {
        id: 'm2InvMore',
        type: 'button',
        class: 'm2-gold-btn',
        text: 'Show all IRS & Gallup reports ▾',
        onclick: function () {
          var hidden = invGrid.classList.toggle('m2-collapsed');
          btn.textContent = hidden ? 'Show all IRS & Gallup reports ▾' : 'Hide lower reports ▴';
        }
      });
      invGrid.parentElement.insertBefore(btn, invGrid);
    }

    var flow = document.getElementById('view-flow');
    if (flow && !document.getElementById('m2FlowHdr')) {
      flow.insertBefore(makeHdr('m2FlowHdr', 'Options Flow', 'Unusual', 'activity'), flow.firstChild);
    }
  }

  /* ── 8. ALERTS, SIGN-IN, REPORTS, COMMUNITY, MORE SHEET ───────────────── */
  function wireSheets() {
    // Alerts: collapse .alerts-honest by default and wire working toggle
    var am = document.querySelector('.alerts-modal, #alertsModal');
    if (am) {
      var honest = am.querySelector('.alerts-honest');
      if (honest && !am.querySelector('.m2-alerts-how-v2')) {
        // Remove any legacy broken button
        var oldBtn = am.querySelector('.m2-alerts-how');
        if (oldBtn) oldBtn.remove();
        var btn = h('button', {
          type: 'button',
          class: 'm2-disc-btn m2-alerts-how-v2',
          text: 'How alerts work ▾',
          onclick: function () {
            var open = honest.classList.toggle('m2-open');
            btn.textContent = open ? 'Hide how alerts work ▴' : 'How alerts work ▾';
          }
        });
        honest.parentElement.insertBefore(btn, honest);
      }
    }

    // Sign-in: Cancel as text link + collapse explanatory bullets
    var sm = document.getElementById('aqModal');
    if (sm) {
      var btns = sm.querySelectorAll('button');
      for (var i = 0; i < btns.length; i++) {
        if (/^cancel$/i.test((btns[i].textContent || '').trim())) btns[i].classList.add('m2-cancel-link');
      }
      var ul = sm.querySelector('ul');
      if (ul && !sm.querySelector('.m2-signin-why')) {
        ul.classList.add('m2-collapsed');
        var why = h('button', {
          type: 'button',
          class: 'm2-disc-btn m2-signin-why',
          text: 'Free account benefits ▾',
          onclick: function () {
            var hidden = ul.classList.toggle('m2-collapsed');
            why.textContent = hidden ? 'Free account benefits ▾' : 'Hide benefits ▴';
          }
        });
        ul.parentElement.insertBefore(why, ul);
      }
    }

    // Reports (#calModal): remove duplicate inner heading
    var cm = document.querySelector('.cal-modal, #calModal');
    if (cm) {
      var hs = cm.querySelectorAll('h1, h2, h3');
      var seen = false;
      for (var j = 0; j < hs.length; j++) {
        if (/Market-Moving Reports/i.test(hs[j].textContent || '')) {
          if (seen) hs[j].classList.add('cal-dup-h');
          seen = true;
        }
      }
    }

    // Community Drawer: collapse rules box by default
    var bd = document.getElementById('bdDrawer');
    if (bd && !bd.querySelector('.m2-rules-tog')) {
      var nodes = bd.querySelectorAll('div, section');
      for (var k = 0; k < nodes.length; k++) {
        var t = nodes[k].textContent || '';
        if (/Community rules/i.test(t) && /Be kind/i.test(t) && t.length < 1800 && !nodes[k].querySelector('.m2-rules-tog') && !nodes[k].querySelector('.bd-list, .bd-posts')) {
          nodes[k].classList.add('m2-rules-box', 'm2-collapsed');
          (function (box) {
            var rb = h('button', {
              type: 'button',
              class: 'm2-disc-btn m2-rules-tog',
              text: '🛡️ Community rules ▾',
              onclick: function () {
                var hidden = box.classList.toggle('m2-collapsed');
                rb.textContent = hidden ? '🛡️ Community rules ▾' : 'Hide rules ▴';
              }
            });
            box.parentElement.insertBefore(rb, box);
          })(nodes[k]);
          break;
        }
      }
    }

    // More Sheet: remove "Firestore" text & ensure Community Chat row exists
    var more = document.getElementById('aqMoreSheet') || document.querySelector('.aqm-sheet');
    if (more) {
      var all = more.querySelectorAll('*');
      for (var m = 0; m < all.length; m++) {
        if (all[m].children.length === 0 && /Firestore/i.test(all[m].textContent || '')) {
          all[m].textContent = all[m].textContent.replace(/Firestore[- ]?synced/i, 'Synced').replace(/Firestore/gi, 'Synced');
        }
      }
    }
  }

  function runAll() {
    if (!mq.matches) return;
    wireMarkets();
    wireTrade();
    wirePractice();
    wireLearn();
    wireStore();
    wireWatch();
    wireInvestorsAndFlow();
    wireSheets();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', runAll);
  else runAll();

  var timer = null;
  var mo = new MutationObserver(function () {
    if (timer) return;
    timer = setTimeout(function () { timer = null; runAll(); }, 180);
  });
  mo.observe(document.body || document.documentElement, { childList: true, subtree: true });
  setTimeout(runAll, 600);
  setTimeout(runAll, 1800);
})();
