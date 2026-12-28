/* ==========================================================================
   ApolloQLabs Mobile Native Redesign (v2.2) — Scoped Strictly to <= 768px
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

  /* ── 0. HEADER & BOTTOM NAV CONSISTENCY (ALL TABS INCLUDING CHARTS) ───── */
  function wireHeaderAndNav() {
    var hdr = document.querySelector('header.top, header');
    if (hdr) {
      // Ensure brand wordmark stays visible even when Charts tries to hide it
      var brandSpans = hdr.querySelectorAll('.brand-name, .brand-name-sm');
      for (var i = 0; i < brandSpans.length; i++) {
        if (brandSpans[i].style.display === 'none') {
          brandSpans[i].style.removeProperty('display');
        }
      }
      // Inject compact Upgrade pill in .hdr-right like the model (for Free/guest)
      var right = hdr.querySelector('.hdr-right');
      if (right && !document.getElementById('m2HdrUpgrade')) {
        var upBtn = h('button', {
          id: 'm2HdrUpgrade',
          type: 'button',
          class: 'm2-hdr-upgrade',
          text: 'Upgrade',
          onclick: function () {
            if (window.AQApp && window.AQApp.showTab) window.AQApp.showTab('store');
            else document.querySelector('#aqNav [data-tab="store"]')?.click();
          }
        });
        right.appendChild(upBtn);
      }
    }

    // Highlight More nav button when on Store, Watch, or Games
    var nav = document.getElementById('aqNav');
    if (nav) {
      var moreBtn = document.getElementById('navMoreBtn');
      var storeView = document.getElementById('view-store');
      var watchView = document.getElementById('view-watch');
      var onSecondary =
        (storeView && storeView.classList.contains('active')) ||
        (watchView && watchView.classList.contains('active'));
      if (moreBtn) {
        moreBtn.classList.toggle('m2-more-active', !!onSecondary);
      }
    }

    // Charts: compact back bar to Markets Overview
    var chartsView = document.getElementById('view-charts');
    if (chartsView && !document.getElementById('m2ChartsBackBar')) {
      var cBack = h('div', { id: 'm2ChartsBackBar', class: 'm2-back-row' }, [
        h('button', {
          type: 'button',
          class: 'm2-back-pill',
          text: '← Markets Overview',
          onclick: function () {
            if (window.AQApp && window.AQApp.showTab) window.AQApp.showTab('markets');
          }
        })
      ]);
      chartsView.insertBefore(cBack, chartsView.firstChild);
    }
  }

  /* ── 1. MARKETS: DISTINCT MACRO TICKER + INDEX SWIPE CARDS + PANELS ───── */
  function extractAllTiles() {
    var out = [];
    var tiles = document.querySelectorAll('#fMoodStrip .ms-tile');
    for (var i = 0; i < tiles.length; i++) {
      var t = tiles[i];
      var txt = (t.textContent || '').replace(/\s+/g, ' ').trim();
      var nameEl = t.querySelector('h3, h4, .ms-name, .ms-title, strong');
      var name = nameEl ? nameEl.textContent.replace(/\?/g, '').trim() : '';
      if (!name) {
        var nm = txt.match(/^(S&P 500|S&P Futures|Dow 30|Dow Futures|Nasdaq 100|Nasdaq Futures|Nasdaq|Russell 2000|20\+ Yr Bond \(TLT\)|Crude Oil|Gold|Silver|Bitcoin|Ethereum|VIX)/i);
        name = nm ? nm[1] : '';
      }
      if (!name) continue;
      var pxMatch = txt.match(/(\$?\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\$?\d{2,4}\.\d{2})/);
      var chgMatch = txt.match(/([+-−]\d+(?:\.\d+)?%)/);
      if (!pxMatch) continue;
      var px = pxMatch[1];
      var chg = chgMatch ? chgMatch[1].replace('−', '-') : '';
      var isUp = chg ? chg.charAt(0) !== '-' : true;
      var svg = t.querySelector('svg');
      out.push({ name: name, px: px, chg: chg, isUp: isUp, svg: svg });
    }
    return out;
  }

  function extractTBillRates() {
    var ratesEl = document.getElementById('mRates');
    if (!ratesEl) return [];
    var txt = (ratesEl.textContent || '').replace(/\s+/g, ' ');
    var out = [];
    var re = /(4W|13W|26W|52W)\s+(\d+\.\d+%)/g;
    var m;
    while ((m = re.exec(txt)) !== null) {
      out.push({ name: 'T-Bill ' + m[1], px: m[2], chg: 'Yield', isUp: true });
    }
    return out;
  }

  function openMarketsPanel(panelKey) {
    var view = document.getElementById('view-markets');
    if (!view) return;
    if (panelKey === 'charts') {
      // Trigger the real Charts subnav button so PRO lock redirects guests
      var realChartBtn = document.querySelector('#aqSubnav button[data-view="charts"], #aqSubnav button[data-tier-lock="pro"]');
      if (!realChartBtn) {
        var subBtns = document.querySelectorAll('#aqSubnav button');
        for (var sb = 0; sb < subBtns.length; sb++) {
          if (/charts/i.test(subBtns[sb].textContent || '')) { realChartBtn = subBtns[sb]; break; }
        }
      }
      if (realChartBtn) { realChartBtn.click(); return; }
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
      overview: '#fMoodStrip',
      heatmaps: '#fTrends',
      pairs: '#aqLivePairsMk',
      events: '#fEventsRow, #fDailyVix',
      rates: '#mRates',
      tools: '#mTools'
    };
    var sel = targetMap[panelKey] || '#fMoodStrip';
    var target = view.querySelector(sel);
    if (target) {
      setTimeout(function () { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
    }
  }

  function wireMarkets() {
    var view = document.getElementById('view-markets');
    if (!view) return;
    if (!view.getAttribute('data-m2-mk')) view.setAttribute('data-m2-mk', 'home');

    // Back bar when drilled into a Markets panel
    if (!document.getElementById('m2MkBackBar')) {
      var backBar = h('div', { id: 'm2MkBackBar' }, [
        h('button', {
          type: 'button',
          class: 'm2-back-pill',
          text: '← Markets',
          onclick: function () {
            view.setAttribute('data-m2-mk', 'home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        })
      ]);
      view.insertBefore(backBar, view.firstChild);
    }

    var home = document.getElementById('m2MarketsHome');
    if (!home) {
      var tickerRow = h('div', { id: 'm2TickerRow', class: 'm2-ticker-row', 'aria-label': 'Macro & rates pulse' });
      var hdr = makeHdr('m2MkHdr', 'Markets', 'Today at a', 'glance');

      var searchInp = h('input', {
        id: 'm2MkSearchInp',
        type: 'search',
        placeholder: 'Search a symbol — try NVDA',
        'aria-label': 'Search a stock symbol',
        autocomplete: 'off'
      });
      var doSearch = function () {
        var q = (searchInp.value || '').trim().toUpperCase();
        if (!q) return;
        var realInp = document.getElementById('mSearch') || view.querySelector('input[type="text"], input[type="search"]');
        if (realInp) {
          realInp.value = q;
          realInp.dispatchEvent(new Event('input', { bubbles: true }));
          var form = document.getElementById('mSearchForm');
          if (form) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
          else {
            var realBtn = view.querySelector('button[type="submit"], .m-q-go');
            if (realBtn) realBtn.click();
          }
          view.setAttribute('data-m2-mk', 'panel');
        }
      };
      searchInp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); doSearch(); } });
      var searchBar = h('div', { class: 'm2-search-bar' }, [
        h('span', { class: 'm2-search-ic', 'aria-hidden': 'true', text: '⌕' }),
        searchInp,
        h('button', { type: 'button', class: 'm2-search-btn', text: 'Search', onclick: doSearch })
      ]);

      var swipeWrap = h('div', { id: 'm2IdxSwipe', class: 'm2-swipe-cards', 'aria-label': 'Major US indices' });
      var panelsLbl = h('div', { class: 'm2-sec-lbl', text: 'Panels' });
      var panelsGroup = h('div', { class: 'm2-group' }, [
        makeRow('📈', 'Live Charts', 'Candlesticks, SMAs & volume profile', true, function () { openMarketsPanel('charts'); }),
        makeRow('📰', 'Market-Moving Reports', 'Economic calendar & Live X news', true, function () { openMarketsPanel('reports'); }),
        makeRow('🔥', 'Heatmaps & Trends', 'S&P 500 sector map, ETFs & gauges', false, function () { openMarketsPanel('heatmaps'); }),
        makeRow('⚖️', 'Pairs Spread Tracker', 'Correlated spread z-scores', false, function () { openMarketsPanel('pairs'); }),
        makeRow('🧭', 'Market Tools & Mood', 'Market Mood, Risk Index & Seasonality', false, function () { openMarketsPanel('tools'); }),
        makeRow('🏛️', 'Events, VIX & Rates', 'Economic events, daily VIX & T-Bills', false, function () { openMarketsPanel('events'); })
      ]);

      home = h('div', { id: 'm2MarketsHome' }, [tickerRow, hdr, searchBar, swipeWrap, panelsLbl, panelsGroup]);
      var back = document.getElementById('m2MkBackBar');
      view.insertBefore(home, back ? back.nextSibling : view.firstChild);
    }

    // Populate DISTINCT data:
    // Top ticker strip: Macro/Commodities/Crypto/Bonds + T-Bills (Gold, Crude Oil, Bitcoin, TLT, 13W T-Bill)
    // Swipe cards: Major US Equity Indices (S&P 500, Dow 30, Nasdaq 100, Russell 2000) — zero overlap!
    var allTiles = extractAllTiles();
    if (allTiles.length) {
      var tr = document.getElementById('m2TickerRow');
      var sw = document.getElementById('m2IdxSwipe');

      var equityNames = ['S&P 500', 'Dow 30', 'Nasdaq 100', 'Russell 2000'];
      var macroNames = ['Gold', 'Crude Oil', 'Bitcoin', '20+ Yr Bond (TLT)'];

      var equityTiles = [];
      equityNames.forEach(function (nm) {
        var found = allTiles.find(function (t) { return t.name.toLowerCase() === nm.toLowerCase(); });
        if (found) equityTiles.push(found);
      });
      if (!equityTiles.length) equityTiles = allTiles.slice(0, 4);

      var macroTiles = [];
      macroNames.forEach(function (nm) {
        var found = allTiles.find(function (t) { return t.name.toLowerCase() === nm.toLowerCase(); });
        if (found) {
          var shortLabel = found.name.replace(/^20+ Yr Bond (TLT)$/i, 'TLT 20Y').replace(/^Crude Oil$/i, 'WTI Oil');
          macroTiles.push({ name: shortLabel, px: found.px, chg: found.chg, isUp: found.isUp });
        }
      });
      var tbills = extractTBillRates();
      if (tbills.length > 1) macroTiles.push(tbills[1]); // 13W T-Bill

      if (tr && !tr.children.length && macroTiles.length) {
        macroTiles.forEach(function (it) {
          tr.appendChild(h('button', {
            type: 'button',
            class: 'm2-tk-pill',
            onclick: function () { openMarketsPanel('overview'); }
          }, [
            h('span', { class: 'm2-tk-sym', text: it.name }),
            h('span', { class: 'm2-tk-sub' }, [
              h('span', { class: 'm2-tk-px', text: it.px }),
              it.chg ? h('span', { class: 'm2-tk-chg ' + (it.isUp ? 'is-up' : 'is-dn'), text: ' ' + it.chg }) : null
            ])
          ]));
        });
      }

      if (sw && !sw.children.length && equityTiles.length) {
        equityTiles.forEach(function (it) {
          var sparkBox = h('div', { class: 'm2-idx-spark' });
          if (it.svg) {
            var clone = it.svg.cloneNode(true);
            clone.removeAttribute('width');
            clone.removeAttribute('height');
            sparkBox.appendChild(clone);
          }
          sw.appendChild(h('button', {
            type: 'button',
            class: 'm2-idx-card',
            onclick: function () { openMarketsPanel('overview'); }
          }, [
            h('span', { class: 'm2-idx-name', text: it.name }),
            h('span', { class: 'm2-idx-px', text: it.px }),
            h('span', { class: 'm2-idx-chg ' + (it.isUp ? 'is-up' : 'is-dn'), text: (it.chg || '') + ' 12M' }),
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
        window.dispatchEvent(new Event('resize'));
      });

      var tools = h('div', { id: 'm2TradeTools', class: 'm2-trade-tools' }, [
        h('button', { type: 'button', class: 'm2-ttool-btn', onclick: function () {
          var b = document.getElementById('openFlowBtn') || document.querySelector('[data-tab="flow"]');
          if (b) b.click(); else if (window.AQApp) window.AQApp.showTab('flow');
        } }, ['Flow', h('span', { class: 'm2-pro-pill', text: 'PRO' })]),
        h('button', { type: 'button', class: 'm2-ttool-btn', onclick: function () {
          var b = document.getElementById('openFinderBtn') || document.querySelector('[data-tab="finder"]');
          if (b) b.click(); else if (window.AQApp) window.AQApp.showTab('finder');
        } }, ['Finder', h('span', { class: 'm2-pro-pill', text: 'PRO' })]),
        h('button', { type: 'button', class: 'm2-ttool-btn', onclick: function () {
          var b = document.getElementById('openPlannerBtn') || document.querySelector('[data-tab="planner"]');
          if (b) b.click(); else if (window.AQApp) window.AQApp.showTab('planner');
        } }, ['Planner'])
      ]);

      var kpis = h('div', { id: 'm2TradeKpis', class: 'm2-trade-kpis' }, [
        h('div', { class: 'm2-tkpi' }, [
          h('span', { class: 'm2-tkpi-lbl', text: 'Max Profit' }),
          h('span', { id: 'm2KpiMp', class: 'm2-tkpi-val is-up', text: '—' })
        ]),
        h('div', { class: 'm2-tkpi' }, [
          h('span', { class: 'm2-tkpi-lbl', text: 'Max Loss' }),
          h('span', { id: 'm2KpiMl', class: 'm2-tkpi-val is-dn', text: '—' })
        ]),
        h('div', { class: 'm2-tkpi is-gold' }, [
          h('span', { class: 'm2-tkpi-lbl', text: 'Probability' }),
          h('span', { id: 'm2KpiPop', class: 'm2-tkpi-val is-gold', text: '—' })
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
            view.setAttribute('data-m2-dash', 'inputs');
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

  /* ── 3. PRACTICE: PURE NAVY/GOLD + COMPACT EXPANDABLE OPEN POSITIONS ──── */
  function wirePractice() {
    var view = document.getElementById('view-sim');
    if (!view) return;
    if (!document.getElementById('m2SimHdr')) {
      view.insertBefore(makeHdr('m2SimHdr', 'Practice', 'Paper', 'account'), view.firstChild);
    }

    // Tag Tools button so CSS removes any purple styling reliably
    var allBtns = view.querySelectorAll('button');
    for (var b = 0; b < allBtns.length; b++) {
      if (/^\s*Tools\b/i.test(allBtns[b].textContent || '')) {
        allBtns[b].classList.add('m2-tools-btn');
      }
    }

    var empty = view.querySelector('.sim-empty');
    if (empty && !empty.querySelector('.m2-sim-how')) {
      var sub = empty.querySelector('.sim-empty-s');
      if (sub && sub.textContent.length > 90) {
        sub.textContent = 'Test strategies with $100,000 fake money and real options math.';
      }
      var steps = empty.querySelector('.sim-steps');
      if (steps) {
        steps.classList.add('m2-collapsed');
        var dup = document.getElementById('pcEmptyBox');
        if (dup) {
          var dupP = dup.querySelector('p');
          if (dupP && dupP.textContent) {
            steps.appendChild(h('li', { text: dupP.textContent.trim() }));
          }
        }
        var toggle = h('button', {
          type: 'button',
          class: 'm2-disc-btn m2-sim-how',
          text: 'How practice trades work ▾',
          onclick: function () {
            var hidden = steps.classList.toggle('m2-collapsed');
            toggle.textContent = hidden ? 'How practice trades work ▾' : 'Hide guide ▴';
          }
        });
        steps.parentElement.insertBefore(toggle, steps);
      }
    }

    // Compact expandable open position cards (.sim-pos, .cm-card, .pc-pos-card)
    var cards = view.querySelectorAll('.pc-surface, .p2-pc, .sim-pos, .pc-pos-card, .cm-card');
    for (var i = 0; i < cards.length; i++) {
      if (!cards[i].querySelector('.m2-pos-expand')) {
        (function (card) {
          card.classList.add('m2-pos-card');
          var exp = h('button', {
            type: 'button',
            class: 'm2-pos-expand',
            text: 'Details & Payoff ▾',
            onclick: function (e) {
              e.stopPropagation();
              var open = card.classList.toggle('m2-pos-expanded');
              exp.textContent = open ? 'Hide details ▴' : 'Details & Payoff ▾';
            }
          });
          card.appendChild(exp);
        })(cards[i]);
      }
    }
  }

  /* ── 4. LEARN: 1-LINE PROGRESS + SEARCH & BADGES + COMPACT LESSON ROWS ── */
  function wireLearn() {
    var view = document.getElementById('view-learn');
    var hub = document.getElementById('l2Hub');
    if (!view || !hub) return;

    if (!document.getElementById('m2LearnProg')) {
      var topTxt = (hub.querySelector('.l2-top')?.textContent || '').replace(/\s+/g, ' ');
      var pctM = topTxt.match(/(\d+%)/);
      var modM = topTxt.match(/(\d+\s+of\s+\d+\s+modules)/i);
      var prog = h('div', { id: 'm2LearnProg', class: 'm2-learn-prog' }, [
        h('span', null, [
          h('b', { text: pctM ? pctM[1] : '0%' }),
          ' · ' + (modM ? modM[1] : '0 of 27 modules')
        ]),
        h('button', {
          type: 'button',
          class: 'm2-learn-who',
          text: 'Who Invests ›',
          onclick: function () { if (window.AQApp) window.AQApp.showTab('investors'); }
        })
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
          btn.textContent = trimmed ? ('Show all ' + total + ' modules ▾') : 'Show fewer ▴';
        }
      });
      grid.parentElement.insertBefore(btn, grid.nextSibling);
    }
  }

  /* ── 5. STORE: CART SPACING + CLEAN CATEGORIES + COMPACT PLAN ROWS ────── */
  function wireStore() {
    var view = document.getElementById('view-store');
    var root = document.getElementById('stRoot');
    if (!view || !root) return;
    if (!view.getAttribute('data-m2-store')) view.setAttribute('data-m2-store', 'plans');

    if (!document.getElementById('m2StoreHdr')) {
      var cartBtn = h('button', {
        id: 'm2CartPill',
        type: 'button',
        class: 'm2-cart-pill',
        onclick: function () {
          var real = document.getElementById('stCartBtn');
          if (real) real.click();
        }
      }, [
        h('span', { class: 'm2-cart-lbl', text: 'Cart' }),
        h('span', { id: 'm2CartCnt', class: 'm2-cart-cnt', text: '0' })
      ]);
      var hdr = makeHdr('m2StoreHdr', 'Store', 'Plans', '& gear', cartBtn);

      var cats = [
        { id: 'plans', label: 'Plans' },
        { id: 'apps', label: '66 Apps' },
        { id: 'addons', label: 'Add-Ons' },
        { id: 'merch', label: 'Merch', pro: true },
        { id: 'nft', label: 'Vault' }
      ];
      var catBar = h('div', { id: 'm2StoreCats', class: 'm2-store-cats', role: 'tablist' });
      cats.forEach(function (c, idx) {
        var kids = [c.label];
        if (c.pro) kids.push(h('span', { class: 'm2-pro-pill', text: 'PRO' }));
        var b = h('button', {
          type: 'button',
          class: 'm2-scat-btn' + (idx === 0 ? ' is-on' : ''),
          'data-sec': c.id,
          onclick: function () {
            view.setAttribute('data-m2-store', c.id);
            var all = catBar.querySelectorAll('.m2-scat-btn');
            for (var j = 0; j < all.length; j++) all[j].classList.toggle('is-on', all[j] === b);
          }
        }, kids);
        catBar.appendChild(b);
      });

      root.insertBefore(hdr, root.firstChild);
      root.insertBefore(catBar, hdr.nextSibling);
    }

    // Sync Cart count with proper spacing
    var realCart = document.getElementById('stCartBtn');
    var cntEl = document.getElementById('m2CartCnt');
    if (realCart && cntEl) {
      var m = (realCart.textContent || '').match(/\d+/);
      cntEl.textContent = m ? m[0] : '0';
    }

    // Compact expandable plan rows so all tiers (Free, Pro, Ultra) are visible together
    var plans = view.querySelectorAll('.st-plan');
    for (var i = 0; i < plans.length; i++) {
      if (!plans[i].querySelector('.m2-plan-tog')) {
        (function (p) {
          var tog = h('button', {
            type: 'button',
            class: 'm2-plan-tog',
            text: 'Details ▾',
            onclick: function () {
              var open = p.classList.toggle('m2-plan-open');
              tog.textContent = open ? 'Hide details ▴' : 'Details ▾';
            }
          });
          p.appendChild(tog);
        })(plans[i]);
      }
    }
  }

  /* ── 6. WATCH: 4:5 ARTWORK-PRESERVING 12-REEL GRID + CHANNELS ─────────── */
  function wireWatch() {
    var view = document.getElementById('view-watch');
    if (!view) return;
    var fbQuad = view.querySelector('.wt-fb');
    if (!fbQuad) return;
    if (!view.getAttribute('data-m2-watch')) view.setAttribute('data-m2-watch', 'reels');

    if (!document.getElementById('m2WatchHdr')) {
      var hdr = makeHdr('m2WatchHdr', 'Watch', 'Latest', 'reels');
      var seg = makeSeg('m2WatchSeg', 'Watch channels', [
        { id: 'reels', label: '12 Reels' },
        { id: 'youtube', label: 'YouTube' },
        { id: 'social', label: 'Social' }
      ], 'reels', function (val) {
        view.setAttribute('data-m2-watch', val);
      });
      view.insertBefore(hdr, view.firstChild);
      view.insertBefore(seg, hdr.nextSibling);
    }

    var imgs = fbQuad.querySelectorAll('img');
    if (imgs.length && !document.getElementById('m2ReelGridWrap')) {
      var grid = h('div', { class: 'm2-reel-grid' });
      for (var i = 0; i < imgs.length; i++) {
        (function (img, idx) {
          var clickTarget = img.closest('button, a, .wt-thumb, .wt-timg-w') || img;
          var title = img.alt || ('Reel ' + (idx + 1));
          var card = h('button', {
            type: 'button',
            class: 'm2-reel-card',
            onclick: function () {
              // Reveal real player & trigger playback of the tapped reel
              view.setAttribute('data-m2-watch', 'fb-play');
              clickTarget.click();
              var backBtn = document.getElementById('m2WatchBackReels');
              if (backBtn) backBtn.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          }, [
            h('div', { class: 'm2-reel-media' }, [
              h('img', { src: img.src, alt: title, loading: 'lazy' }),
              h('span', { class: 'm2-reel-badge', text: '▶ Reel ' + (idx + 1) })
            ]),
            h('span', { class: 'm2-reel-title', text: title })
          ]);
          grid.appendChild(card);
        })(imgs[i], i);
      }

      var backToReels = h('button', {
        id: 'm2WatchBackReels',
        type: 'button',
        class: 'm2-back-pill',
        text: '← Back to 12 Reels',
        onclick: function () { view.setAttribute('data-m2-watch', 'reels'); }
      });

      var extras = h('div', { class: 'm2-group' }, [
        makeRow('📡', 'Live on X: Stock News', 'Curated real-time market feed', true, function () {
          var cal = document.getElementById('calOpenBtn');
          if (cal) cal.click();
        }),
        makeRow('📖', 'ApolloQLabs Story', 'Read our illustrated founder story', false, function () {
          var st = view.querySelector('a[href*="story" i], a[href*=".pdf" i], button[class*="story" i]');
          if (st) st.click();
          else view.setAttribute('data-m2-watch', 'social');
        })
      ]);

      var wrap = h('div', { id: 'm2ReelGridWrap' }, [grid, extras]);
      var segEl = document.getElementById('m2WatchSeg');
      if (segEl && segEl.nextSibling) {
        view.insertBefore(backToReels, segEl.nextSibling);
        view.insertBefore(wrap, backToReels.nextSibling);
      } else {
        view.appendChild(backToReels);
        view.appendChild(wrap);
      }
    }
  }

  /* ── 7. WHO INVESTS, OPTIONS FLOW & FINDER ────────────────────────────── */
  function wireInvestorsFlowFinder() {
    // Who Invests: back pill to Learn + collapse long intro paragraphs
    var inv = document.getElementById('view-investors');
    if (inv && !document.getElementById('m2InvHdr')) {
      var backLearn = h('button', {
        type: 'button',
        class: 'm2-back-pill',
        text: '← Learn',
        onclick: function () { if (window.AQApp) window.AQApp.showTab('learn'); }
      });
      inv.insertBefore(makeHdr('m2InvHdr', 'IRS Tax Data', 'Who', 'invests', backLearn), inv.firstChild);
    }
    if (inv && !document.getElementById('m2InvAboutBtn')) {
      var lead = inv.querySelector('.inv-lead');
      var term = inv.querySelector('.inv-term');
      if (lead) {
        lead.classList.add('m2-collapsed');
        if (term) term.classList.add('m2-collapsed');
        var aboutBtn = h('button', {
          id: 'm2InvAboutBtn',
          type: 'button',
          class: 'm2-disc-btn',
          text: 'About this map ▾',
          onclick: function () {
            var hidden = lead.classList.toggle('m2-collapsed');
            if (term) term.classList.toggle('m2-collapsed', hidden);
            aboutBtn.textContent = hidden ? 'About this map ▾' : 'Hide info ▴';
          }
        });
        lead.parentElement.insertBefore(aboutBtn, lead);
      }
    }
    var invGrid = document.querySelector('#invBody .inv-grid');
    if (invGrid && !document.getElementById('m2InvMore')) {
      invGrid.classList.add('m2-collapsed');
      var btn = h('button', {
        id: 'm2InvMore',
        type: 'button',
        class: 'm2-disc-btn',
        text: 'View state rankings & breakdown ▾',
        onclick: function () {
          var hidden = invGrid.classList.toggle('m2-collapsed');
          btn.textContent = hidden ? 'View state rankings & breakdown ▾' : 'Hide rankings ▴';
        }
      });
      invGrid.parentElement.insertBefore(btn, invGrid);
    }

    // Options Flow: clean header with ← Trade back pill, no duplicate heading
    var flow = document.getElementById('view-flow');
    if (flow && !document.getElementById('m2FlowHdr')) {
      var backTrade = h('button', {
        type: 'button',
        class: 'm2-back-pill',
        text: '← Trade',
        onclick: function () { if (window.AQApp) window.AQApp.showTab('dash'); }
      });
      flow.insertBefore(makeHdr('m2FlowHdr', 'Options Flow', 'Unusual', 'activity', backTrade), flow.firstChild);
    }

    // Finder: compact Top Setups / Full Scanner / Build Your Own switcher + collapsed intro
    var finder = document.getElementById('view-finder');
    if (finder) {
      if (!finder.getAttribute('data-m2-finder')) finder.setAttribute('data-m2-finder', 'setups');
      if (!document.getElementById('m2FinderHdr')) {
        var backTr = h('button', {
          type: 'button',
          class: 'm2-back-pill',
          text: '← Trade',
          onclick: function () { if (window.AQApp) window.AQApp.showTab('dash'); }
        });
        var fHdr = makeHdr('m2FinderHdr', 'Strategy Finder', 'Data Edge', 'scanner', backTr);
        var fSeg = makeSeg('m2FinderSeg', 'Finder sections', [
          { id: 'setups', label: 'Top Setups' },
          { id: 'scanner', label: 'Full Scanner' },
          { id: 'build', label: 'Build Your Own' }
        ], 'setups', function (val) {
          finder.setAttribute('data-m2-finder', val);
        });
        finder.insertBefore(fHdr, finder.firstChild);
        finder.insertBefore(fSeg, fHdr.nextSibling);
      }

      // Collapse verbose Data Edge Scanner intro paragraph & Quotes disclaimer box
      var edgeBody = document.getElementById('edgeBody');
      if (edgeBody && !document.getElementById('m2FinderIntroBtn')) {
        var targets = [];
        var cands = edgeBody.querySelectorAll('p, div, section');
        for (var ci = 0; ci < cands.length; ci++) {
          var el = cands[ci];
          var tx = (el.textContent || '').trim();
          if (el.tagName === 'P' && /Every trading day ApolloQLabs scores/i.test(tx)) targets.push(el);
          else if ((el.tagName === 'DIV' || el.tagName === 'SECTION') && /^Quotes:/i.test(tx) && tx.length < 400) targets.push(el);
        }
        if (targets.length) {
          for (var ti = 0; ti < targets.length; ti++) targets[ti].classList.add('m2-collapsed', 'm2-finder-intro-el');
          var introBtn = h('button', {
            id: 'm2FinderIntroBtn',
            type: 'button',
            class: 'm2-disc-btn',
            text: 'How the scanner works & quote delay ▾',
            onclick: function () {
              var els = edgeBody.querySelectorAll('.m2-finder-intro-el');
              var hidden = false;
              for (var k = 0; k < els.length; k++) hidden = els[k].classList.toggle('m2-collapsed');
              introBtn.textContent = hidden ? 'How the scanner works & quote delay ▾' : 'Hide scanner guide ▴';
            }
          });
          edgeBody.insertBefore(introBtn, edgeBody.firstChild);
        }
      }
    }
  }

  /* ── 8. ALERTS, SIGN-IN, REPORTS, COMMUNITY, MORE SHEET, FOOTER ───────── */
  function wireSheetsAndFooter() {
    // Alerts: collapse .alerts-honest + put Check Now beside Last checked
    var am = document.querySelector('.alerts-modal, #alertsModal');
    if (am) {
      var honest = am.querySelector('.alerts-honest');
      if (honest && !am.querySelector('.m2-alerts-how-v2')) {
        var oldBtn = am.querySelector('.m2-alerts-how');
        if (oldBtn) oldBtn.remove();
        var btn = h('button', {
          type: 'button',
          class: 'm2-disc-btn m2-alerts-how-v2',
          text: 'How alerts work ▾',
          onclick: function () {
            var open = honest.classList.toggle('m2-open');
            btn.textContent = open ? 'Hide guide ▴' : 'How alerts work ▾';
          }
        });
        honest.parentElement.insertBefore(btn, honest);
      }

      // Move Check Now beside Last checked
      if (!am.querySelector('.m2-alerts-chk-row')) {
        var chkBtn = null;
        var btns = am.querySelectorAll('button');
        for (var bi = 0; bi < btns.length; bi++) {
          if (/Check Now/i.test(btns[bi].textContent || '')) { chkBtn = btns[bi]; break; }
        }
        var lastEl = am.querySelector('.alerts-status');
        if (chkBtn && lastEl && lastEl.parentElement) {
          var row = h('div', { class: 'm2-alerts-chk-row' });
          lastEl.parentElement.insertBefore(row, lastEl);
          row.appendChild(lastEl);
          row.appendChild(chkBtn);
        }
      }
    }

    // Sign-in: Cancel as text link + collapse explanatory bullets
    var sm = document.getElementById('aqModal');
    if (sm) {
      var sBtns = sm.querySelectorAll('button');
      for (var i = 0; i < sBtns.length; i++) {
        if (/^\s*Cancel\s*$/i.test(sBtns[i].textContent || '')) sBtns[i].classList.add('m2-cancel-link');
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

    // Reports (.cal-ov / #fCal): compact expandable event cards + collapse long intro
    var fCal = document.getElementById('fCal');
    if (fCal) {
      var evs = fCal.querySelectorAll('.cal-ev');
      for (var ei = 0; ei < evs.length; ei++) {
        if (!evs[ei].querySelector('.m2-cal-tog')) {
          (function (ev) {
            ev.classList.add('m2-cal-ev');
            var tog = h('button', {
              type: 'button',
              class: 'm2-cal-tog',
              text: 'Forecast & details ▾',
              onclick: function () {
                var open = ev.classList.toggle('m2-cal-open');
                tog.textContent = open ? 'Hide details ▴' : 'Forecast & details ▾';
              }
            });
            ev.appendChild(tog);
          })(evs[ei]);
        }
      }
    }

    // Community Drawer: collapse <details id="bdRules"> by default (once)
    var bdRules = document.getElementById('bdRules');
    if (bdRules && !bdRules.getAttribute('data-m2-init')) {
      bdRules.setAttribute('data-m2-init', '1');
      bdRules.removeAttribute('open');
    }

    // More Sheet: no "Firestore", update Games subtitle to 7 games, add Community Chat row
    var more = document.getElementById('aqMoreSheet') || document.querySelector('.aqm-sheet');
    if (more) {
      var all = more.querySelectorAll('*');
      for (var m = 0; m < all.length; m++) {
        if (all[m].children.length === 0) {
          var txt = all[m].textContent || '';
          if (/Firestore/i.test(txt)) {
            all[m].textContent = txt.replace(/Firestore[- ]?synced/i, 'Synced').replace(/Firestore/gi, 'Synced');
          }
          if (/Battleships, Risked, Family TCG/i.test(txt)) {
            all[m].textContent = '7 full-featured options & trading games';
          }
        }
      }

      if (!more.querySelector('#m2MoreChatRow')) {
        var rows = more.querySelectorAll('.aqm-more-row');
        var listParent = rows.length ? rows[0].parentElement : more;
        var chatRow = h('button', {
          id: 'm2MoreChatRow',
          type: 'button',
          class: 'aqm-more-row',
          onclick: function () {
            var closeBtn = more.querySelector('.aqm-sheet-close');
            if (closeBtn) closeBtn.click();
            setTimeout(function () {
              var ch = document.getElementById('chTab');
              if (ch) ch.click();
            }, 120);
          }
        }, [
          h('span', { class: 'aqm-more-ic', 'aria-hidden': 'true', text: '💬' }),
          h('span', { class: 'aqm-more-txt' }, [
            h('strong', { text: 'Community Chat' }),
            h('small', { text: 'Board & live options discussion' })
          ]),
          h('span', { class: 'aqm-more-chev', 'aria-hidden': 'true', text: '›' })
        ]);
        // Insert before Profile & Account (last row) if possible
        if (rows.length > 1) listParent.insertBefore(chatRow, rows[rows.length - 1]);
        else listParent.appendChild(chatRow);
      }
    }

    // Footer disclosures: collapse <footer class="disc"> behind compact disclosure toggle
    var foot = document.querySelector('footer.disc');
    if (foot && !document.getElementById('m2FootToggle')) {
      foot.classList.add('m2-foot-collapsed');
      var fTog = h('button', {
        id: 'm2FootToggle',
        type: 'button',
        class: 'm2-foot-toggle',
        text: 'Important disclosures & legal ▾',
        onclick: function () {
          var collapsed = foot.classList.toggle('m2-foot-collapsed');
          fTog.textContent = collapsed ? 'Important disclosures & legal ▾' : 'Hide disclosures ▴';
        }
      });
      foot.parentElement.insertBefore(fTog, foot);
    }
  }

  function runAll() {
    if (!mq.matches) return;
    wireHeaderAndNav();
    wireMarkets();
    wireTrade();
    wirePractice();
    wireLearn();
    wireStore();
    wireWatch();
    wireInvestorsFlowFinder();
    wireSheetsAndFooter();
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
