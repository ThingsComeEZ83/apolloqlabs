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

  function openMarketsPanel(panelKey, titleText) {
    var view = document.getElementById('view-markets');
    if (!view) return;
    if (panelKey === 'charts') {
      // Click the real Charts subnav button; NEVER bypass PRO lock via showTab
      var realChartBtn = document.querySelector('#aqSubnav .aq-sub-btn[data-view="charts"]');
      if (!realChartBtn) {
        var subBtns = document.querySelectorAll('#aqSubnav button');
        for (var sb = 0; sb < subBtns.length; sb++) {
          if (/charts/i.test(subBtns[sb].textContent || '')) { realChartBtn = subBtns[sb]; break; }
        }
      }
      if (realChartBtn) { realChartBtn.click(); return; }
      if (window.AQTier && typeof window.AQTier.isAtLeast === 'function') {
        if (!window.AQTier.isAtLeast('pro')) {
          if (window.AQTier.jumpToStore) window.AQTier.jumpToStore('plan-pro');
          return;
        }
        if (window.AQApp && window.AQApp.showTab) window.AQApp.showTab('charts');
      } else if (window.AQTier && window.AQTier.jumpToStore) {
        window.AQTier.jumpToStore('plan-pro');
      }
      return;
    }
    if (panelKey === 'reports') {
      var cal = document.getElementById('calOpenBtn');
      if (cal) cal.click();
      return;
    }
    var panelTitles = {
      search: 'Quote Result',
      overview: 'All Indices & Overview',
      heatmaps: 'Heatmaps & Trends',
      pairs: 'Pairs Spread Tracker',
      tools: 'Market Tools & Mood',
      events: 'Events & Rates'
    };
    view.setAttribute('data-m2-mk', 'panel');
    view.setAttribute('data-m2-mk-panel', panelKey || 'overview');
    var ttl = document.getElementById('m2MkBackTitle');
    if (ttl) ttl.textContent = titleText || panelTitles[panelKey] || 'Markets';
    window.scrollTo({ top: 0, behavior: 'instant' });
    window.dispatchEvent(new Event('resize'));
  }

  /* Phone Markets time range: same 11 ranges and data as desktop. */
  var MK_RANGES = ['1H', '1D', '3D', '5D', '1W', '1M', '3M', '6M', '12M', 'YTD', 'ALL-TIME'];
  var mkData = null, mkLoading = false, mkLoadedAt = 0, mkLocalRange = '12M';
  var MK_MACRO = [
    { sym: 'GC=F', name: 'Gold' },
    { sym: 'CL=F', name: 'WTI Oil' },
    { sym: 'BTC-USD', name: 'Bitcoin' }
  ];
  var MK_EQUITY = [
    { sym: '^GSPC', name: 'S&P 500' },
    { sym: '^DJI', name: 'Dow 30' },
    { sym: '^NDX', name: 'Nasdaq 100' },
    { sym: '^RUT', name: 'Russell 2000' }
  ];

  function mkRange() {
    var k = window.AQRange && window.AQRange.get ? window.AQRange.get() : mkLocalRange;
    return MK_RANGES.indexOf(k) >= 0 ? k : '12M';
  }
  function mkSetRange(index) {
    index = Math.max(0, Math.min(MK_RANGES.length - 1, index));
    var k = MK_RANGES[index];
    mkLocalRange = k;
    if (window.AQRange && window.AQRange.set) window.AQRange.set(k, { source: 'mobile-markets' });
    renderMobileMarketRange();
  }
  function mkLoad() {
    if (mkLoading || Date.now() - mkLoadedAt < 60000) return;
    mkLoading = true;
    mkLoadedAt = Date.now();
    (window.__aqGetMarketsStrip ? window.__aqGetMarketsStrip() : fetch('markets-strip.json?t=' + Math.floor(Date.now() / 180000)).then(function (r) { if (!r.ok) throw new Error('Market data unavailable'); return r.json(); })).then(function (d) {
      if (!d || !Array.isArray(d.groups)) throw new Error('Invalid market data');
      mkData = d; mkLoadedSignature++;
    }).catch(function () {
      mkLoadedAt = Date.now() - 45000;
    }).then(function () {
      mkLoading = false;
      renderMobileMarketRange();
    });
  }
  function mkItem(sym) {
    if (!mkData) return null;
    for (var i = 0; i < mkData.groups.length; i++) {
      var items = mkData.groups[i].items || [];
      for (var j = 0; j < items.length; j++) if (items[j].sym === sym) return items[j];
    }
    return null;
  }
  function mkNum(v) {
    if (v == null || v === '') return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }
  function mkSeries(rec, key) {
    var result = { pct: null, values: [], price: rec ? mkNum(rec.price) : null };
    if (!rec || result.price == null) return result;
    var rg = rec.rg && rec.rg[key];
    var base = rg ? mkNum(rg.b) : null;
    var vals = rg && Array.isArray(rg.s) ? rg.s : [];
    if (key === '1D') {
      if (base == null) base = mkNum(rec.prev);
      if (vals.length < 2 && Array.isArray(rec.spark)) vals = rec.spark;
    }
    vals = vals.map(mkNum).filter(function (v) { return v != null && v > 0; });
    if (base != null && base > 0 && (key === '1D' || vals.length >= 2)) {
      result.pct = (result.price / base - 1) * 100;
      if (vals.length >= 2) {
        if (key !== '1D' && vals[0] !== base) vals = [base].concat(vals);
        vals[vals.length - 1] = result.price;
        result.values = vals;
      }
    } else if (key === '1D' && mkNum(rec.pct) != null) {
      result.pct = mkNum(rec.pct);
    }
    return result;
  }
  function mkPrice(rec) {
    if (!rec || mkNum(rec.price) == null) return '—';
    var p = Number(rec.price);
    var digits = rec.kind === 'cry' && p >= 1000 ? 0 : 2;
    var s = p.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    return rec.kind === 'px' || rec.kind === 'stk' || rec.kind === 'cry' ? '$' + s : s;
  }
  function mkPct(p) {
    if (p == null || !isFinite(p)) return '—';
    var rounded = Number(p.toFixed(2));
    return (rounded > 0 ? '+' : rounded < 0 ? '-' : '') + Math.abs(rounded).toFixed(2) + '%';
  }
  function mkSpark(def, sr, key) {
    if (sr.values.length < 2) return h('span', { class: 'm2-spark-empty', text: mkData ? 'Chart unavailable' : 'Loading…' });
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 300 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', def.name + ' over ' + key + ': ' + mkPct(sr.pct));
    svg.setAttribute('data-range', key);
    var vals = sr.values, lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    var span = hi - lo;
    var pts = vals.map(function (v, i) {
      var x = i / (vals.length - 1) * 300;
      var y = span > 0 ? 94 - (v - lo) / span * 88 : 50;
      return x.toFixed(2) + ',' + y.toFixed(2);
    });
    var color = sr.pct != null && sr.pct < 0 ? '#f43f5e' : '#22c55e';
    var area = document.createElementNS(ns, 'polygon');
    area.setAttribute('points', '0,100 ' + pts.join(' ') + ' 300,100');
    area.setAttribute('fill', color);
    area.setAttribute('fill-opacity', '0.16');
    var line = document.createElementNS(ns, 'polyline');
    line.setAttribute('points', pts.join(' '));
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', color);
    line.setAttribute('stroke-width', '2');
    line.setAttribute('stroke-linejoin', 'round');
    line.setAttribute('vector-effect', 'non-scaling-stroke');
    svg.appendChild(area);
    svg.appendChild(line);
    return svg;
  }
  function mkChange(sr, key, cls) {
    var tone = sr.pct == null || Number(sr.pct.toFixed(2)) === 0 ? '' : sr.pct > 0 ? ' is-up' : ' is-dn';
    return h('span', { class: cls + tone, 'data-range': key, text: mkPct(sr.pct) + ' ' + key });
  }
  function mkClear(el) { while (el.firstChild) el.removeChild(el.firstChild); }

  function renderMobileMarketRange() {
    var home = document.getElementById('m2MarketsHome');
    if (!home) return;
    var key = mkRange(), index = MK_RANGES.indexOf(key);
    var control = document.getElementById('m2MkRange');
    if (!control) {
      var slider = h('input', {
        id: 'm2MkRangeSlider', type: 'range', min: '0', max: String(MK_RANGES.length - 1),
        step: '1', value: String(index), 'aria-label': 'Markets time range'
      });
      slider.addEventListener('input', function () { mkSetRange(Number(slider.value)); });
      slider.addEventListener('change', function () { mkSetRange(Number(slider.value)); });
      var prev = h('button', { id: 'm2MkRangePrev', type: 'button', class: 'm2-range-step', 'aria-label': 'Shorter time range', text: '‹',
        onclick: function () { mkSetRange(MK_RANGES.indexOf(mkRange()) - 1); } });
      var next = h('button', { id: 'm2MkRangeNext', type: 'button', class: 'm2-range-step', 'aria-label': 'Longer time range', text: '›',
        onclick: function () { mkSetRange(MK_RANGES.indexOf(mkRange()) + 1); } });
      control = h('div', { id: 'm2MkRange', class: 'm2-mk-range' }, [
        h('label', { for: 'm2MkRangeSlider', class: 'm2-range-label' }, [
          h('span', { text: 'Time range' }),
          h('strong', { id: 'm2MkRangeValue', text: key })
        ]),
        prev, slider, next
      ]);
      home.insertBefore(control, home.firstChild);
    }
    var input = document.getElementById('m2MkRangeSlider');
    if (input.value !== String(index)) input.value = String(index);
    input.setAttribute('aria-valuetext', key);
    var label = document.getElementById('m2MkRangeValue');
    if (label.textContent !== key) label.textContent = key;
    document.getElementById('m2MkRangePrev').disabled = index === 0;
    document.getElementById('m2MkRangeNext').disabled = index === MK_RANGES.length - 1;

    var tr = document.getElementById('m2TickerRow'), sw = document.getElementById('m2IdxSwipe');
    var tbills = extractTBillRates();
    var tbill = tbills.length > 1 ? tbills[1] : null;
    if (!tbill && mkData && mkData.tbill && mkData.tbill.rates && mkNum(mkData.tbill.rates['13']) != null) {
      tbill = { name: 'T-Bill 13W', px: Number(mkData.tbill.rates['13']).toFixed(2) + '%', chg: 'Yield' };
    }
    var sig = JSON.stringify([key, mkLoadedSignature, tbill && tbill.px]);
    if (home.getAttribute('data-mk-rendered') === sig && tr && sw && tr.children.length && sw.children.length) return;
    if (!tr || !sw) return;
    var scroll = sw.scrollLeft;
    mkClear(tr);
    mkClear(sw);
    MK_MACRO.forEach(function (def) {
      var rec = mkItem(def.sym), sr = mkSeries(rec, key);
      tr.appendChild(h('button', {
        type: 'button', class: 'm2-tk-pill', 'data-sym': def.sym,
        onclick: function () { openMarketsPanel('overview'); }
      }, [
        h('span', { class: 'm2-tk-sym', text: def.name }),
        h('span', { class: 'm2-tk-sub' }, [
          h('span', { class: 'm2-tk-px', text: mkPrice(rec) }),
          mkChange(sr, key, 'm2-tk-chg')
        ])
      ]));
    });
    if (tbill) {
      tr.appendChild(h('button', {
        type: 'button', class: 'm2-tk-pill',
        onclick: function () { openMarketsPanel('overview'); }
      }, [
        h('span', { class: 'm2-tk-sym', text: tbill.name }),
        h('span', { class: 'm2-tk-sub' }, [
          h('span', { class: 'm2-tk-px', text: tbill.px }),
          h('span', { class: 'm2-tk-chg is-up', text: 'Yield' })
        ])
      ]));
    }
    MK_EQUITY.forEach(function (def) {
      var rec = mkItem(def.sym), sr = mkSeries(rec, key);
      sw.appendChild(h('button', {
        type: 'button', class: 'm2-idx-card', 'data-sym': def.sym,
        onclick: function () { openMarketsPanel('overview'); }
      }, [
        h('span', { class: 'm2-idx-name', text: def.name }),
        h('span', { class: 'm2-idx-px', text: mkPrice(rec) }),
        mkChange(sr, key, 'm2-idx-chg'),
        h('span', { class: 'm2-idx-spark', 'data-range': key }, [mkSpark(def, sr, key)])
      ]));
    });
    sw.scrollLeft = scroll;
    home.setAttribute('data-mk-rendered', sig);
  }
  var mkLoadedSignature = 0;

  function wireMarkets() {
    var view = document.getElementById('view-markets');
    if (!view) return;
    if (!view.getAttribute('data-m2-mk')) view.setAttribute('data-m2-mk', 'home');

    // Single back bar when drilled into a Markets panel or search result
    if (!document.getElementById('m2MkBackBar')) {
      var backBar = h('div', { id: 'm2MkBackBar' }, [
        h('button', {
          type: 'button',
          class: 'm2-back-pill',
          text: '← Markets',
          onclick: function () {
            view.setAttribute('data-m2-mk', 'home');
            view.removeAttribute('data-m2-mk-panel');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }),
        h('span', { id: 'm2MkBackTitle', class: 'm2-back-title', text: '' })
      ]);
      view.insertBefore(backBar, view.firstChild);
    }

    // Focused search result container
    if (!document.getElementById('m2SearchResult')) {
      var sr = h('div', { id: 'm2SearchResult', class: 'm2-search-res' });
      var bb = document.getElementById('m2MkBackBar');
      view.insertBefore(sr, bb ? bb.nextSibling : view.firstChild);
    }

    // Focused Events & Rates panel rows (clicks real #evOpenBtn and #aqdpOpenBtn, preserving any lock)
    if (!document.getElementById('m2EventsPanel')) {
      var evReal = document.getElementById('evOpenBtn');
      var dpReal = document.getElementById('aqdpOpenBtn');
      var evLocked = !!(evReal && evReal.hasAttribute('data-tier-lock'));
      var dpLocked = !!(dpReal && dpReal.hasAttribute('data-tier-lock'));
      var evPanel = h('div', { id: 'm2EventsPanel', class: 'm2-events-panel' }, [
        h('div', { class: 'm2-sec-lbl', text: 'Calendars & Market Data' }),
        h('div', { class: 'm2-group' }, [
          makeRow('📅', 'Upcoming Events', 'Earnings & key dates ahead', evLocked, function () {
            var b = document.getElementById('evOpenBtn');
            if (b) b.click();
          }),
          makeRow('📊', 'New Market Data', 'Earnings dates, short-sale volume & futures positioning', dpLocked, function () {
            var b = document.getElementById('aqdpOpenBtn');
            if (b) b.click();
          })
        ])
      ]);
      var srEl = document.getElementById('m2SearchResult');
      view.insertBefore(evPanel, srEl ? srEl.nextSibling : view.firstChild);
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
      var renderMobileQuote = function (sym) {
        var sr = document.getElementById('m2SearchResult');
        if (!sr) return;
        while (sr.firstChild) sr.removeChild(sr.firstChild);
        var quickInp = h('input', {
          type: 'search',
          value: sym,
          placeholder: 'Search another symbol',
          'aria-label': 'Search another symbol',
          autocomplete: 'off'
        });
        var reSearch = function () {
          var nq = (quickInp.value || '').trim().toUpperCase();
          if (nq) { searchInp.value = nq; doSearch(); }
        };
        quickInp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); reSearch(); } });
        sr.appendChild(h('div', { class: 'm2-search-bar m2-search-bar-sm' }, [
          h('span', { class: 'm2-search-ic', 'aria-hidden': 'true', text: '⌕' }),
          quickInp,
          h('button', { type: 'button', class: 'm2-search-btn', text: 'Quote', onclick: reSearch })
        ]));

        // Try reading live tape quote for immediate display
        var tapePrice = '', tapeChg = '';
        var tape = document.getElementById('fTape');
        if (tape) {
          var tTxt = (tape.textContent || '').replace(/\s+/g, ' ');
          var reT = new RegExp('\\b' + sym.replace(/[.*+?^$()|[\]\\]/g, '\\$&') + '\\b[^$0-9]*([0-9,]+\\.[0-9]{2})[^+-−]*([+-−][0-9.]+\\s*\\([+-−][0-9.]+%\\))');
          var tm = tTxt.match(reT);
          if (tm) { tapePrice = '$' + tm[1]; tapeChg = tm[2]; }
        }

        var qCard = h('div', { class: 'm2-quote-card' }, [
          h('div', { class: 'm2-quote-top' }, [
            h('div', { class: 'm2-quote-sym-wrap' }, [
              h('span', { class: 'm2-quote-sym', text: sym }),
              h('span', { class: 'm2-quote-badge', text: 'DELAYED QUOTE' })
            ]),
            tapePrice ? h('div', { class: 'm2-quote-px-wrap' }, [
              h('span', { class: 'm2-quote-px', text: tapePrice }),
              tapeChg ? h('span', { class: 'm2-quote-chg ' + (/^[-−]/.test(tapeChg) ? 'is-dn' : 'is-up'), text: tapeChg }) : null
            ]) : null
          ])
        ]);

        // Mount the real TradingView single-quote widget via window.AQFree.tv
        if (window.AQFree && typeof window.AQFree.tv === 'function') {
          var tvWrap = h('div', { class: 'm2-quote-tv' });
          tvWrap.appendChild(window.AQFree.tv('single-quote', { symbol: sym, colorTheme: 'dark', isTransparent: true, width: '100%' }, 112, sym + ' quote'));
          qCard.appendChild(tvWrap);
        }

        // Native actions
        var acts = h('div', { class: 'm2-quote-acts' }, [
          h('button', {
            type: 'button',
            class: 'm2-gold-btn',
            text: 'Model Options Chain',
            onclick: function () {
              if (window.AQMarkets && window.AQMarkets.openChain) window.AQMarkets.openChain(sym);
            }
          }),
          h('button', {
            type: 'button',
            class: 'm2-trade-sec-btn',
            text: 'Analyze in Trade',
            onclick: function () {
              if (window.AQTickerState && window.AQTickerState.set) window.AQTickerState.set(sym, { source: 'markets' });
              if (window.AQApp && window.AQApp.showTab) window.AQApp.showTab('dash');
            }
          }),
          h('button', {
            type: 'button',
            class: 'm2-trade-sec-btn',
            text: 'Compare in Practice',
            onclick: function () {
              if (window.AQSimCompare && window.AQSimCompare.open) window.AQSimCompare.open(sym);
              else if (window.AQApp && window.AQApp.showTab) window.AQApp.showTab('sim');
            }
          })
        ]);
        qCard.appendChild(acts);
        sr.appendChild(qCard);
      };

      var doSearch = function () {
        var q = (searchInp.value || '').trim().toUpperCase().replace(/[^A-Z0-9.]/g, '');
        if (!q) return;
        var GS = window.AQTickerState;
        if (GS && GS.isValid && !GS.isValid(q)) {
          if (window.AQApp && window.AQApp.toast) window.AQApp.toast(q + ' is not a U.S. stock or ETF ticker we recognize. Try AAPL or SPY.');
          return;
        }
        if (GS && GS.normalize) q = GS.normalize(q);
        var realInp = document.getElementById('mSearch');
        if (realInp) {
          realInp.value = q;
          realInp.dispatchEvent(new Event('input', { bubbles: true }));
          var form = document.getElementById('mSearchForm');
          if (form) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        }
        renderMobileQuote(q);
        openMarketsPanel('search', q + ' Quote');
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
        makeRow('🏛️', 'Events & Rates', 'Upcoming events, new market data & T-Bills', false, function () { openMarketsPanel('events'); })
      ]);

      home = h('div', { id: 'm2MarketsHome' }, [tickerRow, hdr, searchBar, swipeWrap, panelsLbl, panelsGroup]);
      var back = document.getElementById('m2MkBackBar');
      view.insertBefore(home, back ? back.nextSibling : view.firstChild);
    }

    renderMobileMarketRange();
    mkLoad();

    // Keep the ticker tape and Daily Brief above the phone Markets content,
    // regardless of which script mounts first.
    var mobileHome = document.getElementById('m2MarketsHome');
    var topTape = document.getElementById('fTape');
    var topBrief = document.getElementById('aqgBriefBar');
    if (mobileHome && mobileHome.parentNode === view) {
      var anchor = topTape && topTape.parentNode === view ? topTape : null;
      if (topBrief && topBrief.parentNode === view) {
        if (anchor && topBrief.previousElementSibling !== anchor) {
          view.insertBefore(topBrief, anchor.nextSibling);
        }
        anchor = topBrief;
      }
      if (anchor && (anchor.compareDocumentPosition(mobileHome) & Node.DOCUMENT_POSITION_PRECEDING)) {
        view.insertBefore(mobileHome, anchor.nextSibling);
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

    // Live ticker · strategy · computed expiry date above KPIs (no hardcoded fallbacks)
    var tkInp = document.getElementById('inTicker');
    var dteInp = document.getElementById('inDTE');
    var sInp = document.getElementById('inS');
    var activePreset = document.querySelector('#presets .btn.on, #presets .btn.active, #presets .btn[aria-pressed="true"]');
    var tk = (tkInp && tkInp.value ? tkInp.value.trim().toUpperCase() : '');
    var strat = activePreset ? (activePreset.textContent || '').replace(/🔒.*$|PRO|ULTRA|Unlock/gi, '').trim() : 'Custom';
    var dteRaw = dteInp && dteInp.value !== '' ? Number(dteInp.value) : NaN;
    var expStr = '—';
    if (isFinite(dteRaw) && dteRaw >= 0) {
      var dteDays = Math.round(dteRaw);
      var expD = new Date();
      expD.setDate(expD.getDate() + dteDays);
      var monDay = expD.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      expStr = 'Exp ' + monDay + ' · ' + dteDays + 'd';
    } else {
      var expEl = document.getElementById('expDate');
      if (expEl && expEl.textContent && expEl.textContent.trim() !== '—') expStr = 'Exp ' + expEl.textContent.trim();
    }
    var sNum = sInp && sInp.value !== '' ? Number(sInp.value) : NaN;
    var px = (isFinite(sNum) && sNum > 0) ? ('$' + sNum.toFixed(2).replace(/\.00$/, '')) : '';
    var cTk = document.getElementById('m2CtxTk');
    var cStrat = document.getElementById('m2CtxStrat');
    var cExp = document.getElementById('m2CtxExp');
    if (cTk) cTk.textContent = (tk || '—') + (px ? ' ' + px : '');
    if (cStrat) cStrat.textContent = strat || 'Custom';
    if (cExp) cExp.textContent = expStr;

    // Bind direct live listeners once so ticker/preset/DTE/spot changes update immediately
    var bindLive = function (el, ev) {
      if (el && !el.getAttribute('data-m2-ctx-wired')) {
        el.setAttribute('data-m2-ctx-wired', '1');
        el.addEventListener(ev, function () { setTimeout(syncTradeKpis, 0); });
      }
    };
    bindLive(tkInp, 'input'); bindLive(tkInp, 'change');
    bindLive(dteInp, 'input'); bindLive(dteInp, 'change');
    bindLive(sInp, 'input'); bindLive(sInp, 'change');
    var presetsWrap = document.getElementById('presets');
    bindLive(presetsWrap, 'click');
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

      var makeTradeToolBtn = function (label, realId, pillId) {
        return h('button', {
          type: 'button',
          class: 'm2-ttool-btn',
          'data-real-id': realId,
          onclick: function () {
            var realBtn = document.getElementById(realId);
            if (realBtn) { realBtn.click(); return; }
            // Never bypass PRO lock via showTab
            if (window.AQTier && window.AQTier.jumpToStore) window.AQTier.jumpToStore('plan-pro');
          }
        }, [label, h('span', { id: pillId, class: 'm2-pro-pill', text: 'PRO' })]);
      };
      var tools = h('div', { id: 'm2TradeTools', class: 'm2-trade-tools' }, [
        makeTradeToolBtn('Flow', 'tradeFlowBtn', 'm2FlowLockPill'),
        makeTradeToolBtn('Finder', 'tradeFinderBtn', 'm2FinderLockPill'),
        makeTradeToolBtn('Planner', 'tradePlannerBtn', 'm2PlannerLockPill')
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

      var ctxBar = h('div', { id: 'm2TradeCtx', class: 'm2-trade-ctx', 'aria-label': 'Active trade summary' }, [
        h('span', { id: 'm2CtxTk', class: 'm2-ctx-tk', text: 'XYZ' }),
        h('span', { class: 'm2-ctx-dot', 'aria-hidden': 'true', text: '·' }),
        h('span', { id: 'm2CtxStrat', class: 'm2-ctx-strat', text: 'Long Call' }),
        h('span', { class: 'm2-ctx-dot', 'aria-hidden': 'true', text: '·' }),
        h('span', { id: 'm2CtxExp', class: 'm2-ctx-exp', text: '30d expiry' })
      ]);

      var first = view.firstChild;
      view.insertBefore(hdr, first);
      view.insertBefore(seg, first);
      view.insertBefore(tools, first);
      view.insertBefore(ctxBar, first);
      view.insertBefore(kpis, first);
      view.insertBefore(ctaRow, first);
    }
    syncTradeKpis();
    [['tradeFlowBtn', 'm2FlowLockPill'], ['tradeFinderBtn', 'm2FinderLockPill'], ['tradePlannerBtn', 'm2PlannerLockPill']].forEach(function (pair) {
      var real = document.getElementById(pair[0]);
      var pill = document.getElementById(pair[1]);
      if (!pill) return;
      var locked = real ? (real.hasAttribute('data-tier-lock') || !!real.querySelector('.aq-tl-pill')) : !(window.AQTier && window.AQTier.isAtLeast && window.AQTier.isAtLeast('pro'));
      pill.style.display = locked ? '' : 'none';
    });
  }

  /* ── 3. PRACTICE: PURE NAVY/GOLD + COMPACT EXPANDABLE OPEN POSITIONS ──── */
  function wirePractice() {
    var view = document.getElementById('view-sim');
    if (!view) return;
    if (!document.getElementById('m2SimHdr')) {
      view.insertBefore(makeHdr('m2SimHdr', 'Practice', 'Paper', 'account'), view.firstChild);
    }

    // Change "Active N trades" -> "N open" dynamically
    var pCard = document.getElementById('pcPortfolioCard');
    if (pCard) {
      var pNodes = pCard.querySelectorAll('*');
      for (var pn = 0; pn < pNodes.length; pn++) {
        var txtP = (pNodes[pn].textContent || '').trim();
        var mAct = txtP.match(/^Active\s+(\d+)\s+trades?$/i);
        if (mAct && pNodes[pn].children.length <= 1) {
          pNodes[pn].textContent = mAct[1] + ' open';
        }
      }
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
    var cards = view.querySelectorAll('.pc-surface'); if (!cards.length) cards = view.querySelectorAll('.p2-pc, .sim-pos, .pc-pos-card');
    for (var i = 0; i < cards.length; i++) {
      if (!cards[i].querySelector('.m2-pos-expand')) {
        (function (card) {
          card.classList.add('m2-pos-card');
          var actsRow = card.querySelector('.p2-pc-acts');
          var exp = h('button', {
            type: 'button',
            class: 'm2-pos-expand',
            'aria-label': 'Details & Payoff',
            text: actsRow ? 'Payoff ▾' : 'Details & Payoff ▾',
            onclick: function (e) {
              e.stopPropagation();
              var open = card.classList.toggle('m2-pos-expanded');
              exp.textContent = open ? (actsRow ? 'Hide ▴' : 'Hide details ▴') : (actsRow ? 'Payoff ▾' : 'Details & Payoff ▾');
            }
          });
          if (actsRow) actsRow.appendChild(exp);
          else card.appendChild(exp);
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
          onclick: function () {
            var realInv = document.querySelector('#aqSubnav .aq-sub-btn[data-view="investors"]');
            if (realInv) realInv.click();
            else if (window.AQApp) window.AQApp.showTab('investors');
          }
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
        { id: 'apps', label: 'Apps' },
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
            if (c.pro) {
              var realMerch = view.querySelector('button[data-tier-lock="pro"]');
              if (realMerch) { realMerch.click(); return; }
              if (window.AQTier && typeof window.AQTier.isAtLeast === 'function' && !window.AQTier.isAtLeast('pro')) {
                if (window.AQTier.jumpToStore) window.AQTier.jumpToStore('plan-pro');
                return;
              }
            }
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

    // Dynamically read Apps count from window.AQStoreApps.list.length (actual app list)
    var appsCount = (window.AQStoreApps && Array.isArray(window.AQStoreApps.list)) ? window.AQStoreApps.list.length : 0;
    var appsCatBtn = document.querySelector('#m2StoreCats [data-sec="apps"]');
    if (appsCatBtn) {
      appsCatBtn.textContent = appsCount > 0 ? (appsCount + ' Apps') : 'Apps';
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
    var fbReels = (window.AQSocialVideos && window.AQSocialVideos.facebook && window.AQSocialVideos.facebook.reels) || [];
    var fbSignature = fbReels.map(function (r) { return String(r.id); }).join(',');
    var existingWrap = document.getElementById('m2ReelGridWrap');
    if (existingWrap && existingWrap.getAttribute('data-fb-signature') !== fbSignature) {
      ['m2ReelGridWrap', 'm2WatchHdr', 'm2WatchSeg', 'm2WatchBackReels'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.remove();
      });
    }
    if (!view.getAttribute('data-m2-watch')) view.setAttribute('data-m2-watch', 'reels');

    if (!document.getElementById('m2WatchHdr')) {
      var hdr = makeHdr('m2WatchHdr', 'Watch', 'Latest', 'reels');
      var seg = makeSeg('m2WatchSeg', 'Watch channels', [
        { id: 'reels', label: fbReels.length + ' Reels' },
        { id: 'youtube', label: 'YouTube' },
        { id: 'social', label: 'Social' }
      ], 'reels', function (val) {
        view.setAttribute('data-m2-watch', val);
      });
      view.insertBefore(hdr, view.firstChild);
      view.insertBefore(seg, hdr.nextSibling);
      var selectedMode = view.getAttribute('data-m2-watch') || 'reels';
      var selectedTab = selectedMode === 'fb-play' ? 'reels' : selectedMode;
      Array.prototype.forEach.call(seg.querySelectorAll('.m2-seg-btn'), function (btn) {
        var on = btn.getAttribute('data-val') === selectedTab;
        btn.classList.toggle('is-on', on);
        btn.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    }

    var imgs = fbQuad.querySelectorAll('.wt-thumb img');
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
              var currentButtons = view.querySelectorAll('.wt-fb .wt-thumb');
              var currentTarget = currentButtons[idx] || clickTarget;
              currentTarget.click();
              var backBtn = document.getElementById('m2WatchBackReels');
              if (backBtn) backBtn.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          }, [
            h('div', { class: 'm2-reel-media' }, [
              h('img', { class: 'm2-reel-bg', src: img.src, alt: '', 'aria-hidden': 'true', loading: 'lazy' }),
              h('img', { class: 'm2-reel-fg', src: img.src, alt: title, loading: 'lazy' }),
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
        text: '← Back to ' + fbReels.length + ' Reels',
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

      var wrap = h('div', { id: 'm2ReelGridWrap', 'data-fb-signature': fbSignature }, [grid, extras]);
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
    if (inv) {
      var invPills = inv.querySelectorAll('.pill');
      for (var ip = 0; ip < invPills.length; ip++) {
        var pt = (invPills[ip].textContent || '').trim();
        if (/^WHO INVESTS\s*·/i.test(pt) || /^IRS TAX DATA$/i.test(pt)) {
          invPills[ip].classList.add('m2-collapsed');
        }
      }
    }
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

    // Alerts: collapse long IV / Alpha Vantage data-key note at bottom into a disclosure
    var alertsPanel = document.querySelector('.alerts-panel');
    if (alertsPanel && !alertsPanel.querySelector('.m2-alerts-iv-tog')) {
      var notes = alertsPanel.querySelectorAll('p, .note, .alerts-note, small');
      for (var an = 0; an < notes.length; an++) {
        if (/IV \(implied volatility\)|Alpha Vantage key/i.test(notes[an].textContent || '')) {
          var ivNote = notes[an];
          ivNote.classList.add('m2-collapsed');
          var ivTog = h('button', {
            type: 'button',
            class: 'm2-disc-btn m2-alerts-iv-tog',
            text: 'Model IV & data key note ▾',
            onclick: function () {
              var hidden = ivNote.classList.toggle('m2-collapsed');
              ivTog.textContent = hidden ? 'Model IV & data key note ▾' : 'Hide note ▴';
            }
          });
          ivNote.parentElement.insertBefore(ivTog, ivNote);
          break;
        }
      }
    }

    // Alerts: group top half (between .alerts-head and first .alerts-sec) into one glass card
    if (alertsPanel && !alertsPanel.querySelector('.m2-alerts-topcard')) {
      var head = alertsPanel.querySelector('.alerts-head');
      var firstSec = alertsPanel.querySelector('.alerts-sec');
      if (head && firstSec) {
        var topNodes = [];
        var cur = head.nextElementSibling;
        while (cur && cur !== firstSec) {
          topNodes.push(cur);
          cur = cur.nextElementSibling;
        }
        if (topNodes.length) {
          var topCard = h('div', { class: 'm2-alerts-topcard' });
          alertsPanel.insertBefore(topCard, firstSec);
          for (var tn = 0; tn < topNodes.length; tn++) topCard.appendChild(topNodes[tn]);
        }
      }
    }

    // Games: move #aqaCloseBtn onto row 1 beside .aqa-brand, and move genre/stage badges into card body under thumbnail
    var aqaOv = document.getElementById('aqArcadeOverlay');
    if (aqaOv) {
      var aqaTop = aqaOv.querySelector('.aqa-topbar');
      var aqaClose = aqaOv.querySelector('#aqaCloseBtn');
      var aqaHud = aqaOv.querySelector('.aqa-hud');
      if (aqaTop && aqaClose && aqaHud && aqaClose.parentElement === aqaHud) {
        aqaTop.insertBefore(aqaClose, aqaHud);
      }
      var gCards = aqaOv.querySelectorAll('.aqa-game-card');
      for (var gc = 0; gc < gCards.length; gc++) {
        var body = gCards[gc].querySelector('.aqa-game-body');
        if (body && !body.querySelector('.m2-aqa-meta')) {
          var genre = gCards[gc].querySelector('.aqa-game-genre');
          var stage = gCards[gc].querySelector('.aqa-game-stage');
          if (genre || stage) {
            var metaRow = h('div', { class: 'm2-aqa-meta' });
            if (genre) metaRow.appendChild(genre);
            if (stage) metaRow.appendChild(stage);
            body.insertBefore(metaRow, body.firstChild);
          }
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

    // More Sheet: no "Firestore", update Games subtitle to 6 games, add Community Chat row
    var more = document.getElementById('aqMoreSheet') || document.querySelector('.aqm-sheet');
    if (more) {
      var all = more.querySelectorAll('*');
      for (var m = 0; m < all.length; m++) {
        if (all[m].children.length === 0) {
          var txt = all[m].textContent || '';
          if (/Firestore/i.test(txt)) {
            all[m].textContent = txt.replace(/Firestore[- ]?synced/i, 'Synced').replace(/Firestore/gi, 'Synced');
          }
          if (/Risked, Family TCG/i.test(txt)) {
            var gCount = document.querySelectorAll('#aqArcadeOverlay .aqa-game-card').length;
            all[m].textContent = (gCount > 0 ? gCount : 7) + ' full-featured options & trading games';
          }
          if (/Memberships,.*Apps,.*Merch/i.test(txt)) {
            var liveAppsCnt = (window.AQStoreApps && Array.isArray(window.AQStoreApps.list)) ? window.AQStoreApps.list.length : 0;
            all[m].textContent = liveAppsCnt > 0
              ? ('Memberships, ' + liveAppsCnt + ' Apps, Add-Ons & Merch')
              : 'Memberships, Apps, Add-Ons & Merch';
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

    // Games: keep studio stats/banner content reachable via compact disclosure toggle
    var gamesHero = document.querySelector('#aqArcadeOverlay .aqa-studio-hero');
    if (gamesHero && !gamesHero.querySelector('.m2-games-stats-tog')) {
      var statsR = gamesHero.querySelector('.aqa-studio-hero-r');
      if (statsR) {
        var gTog = h('button', {
          type: 'button',
          class: 'm2-disc-btn m2-games-stats-tog',
          text: 'Studio stats & overview ▾',
          onclick: function () {
            var open = gamesHero.classList.toggle('m2-studio-expanded');
            gTog.textContent = open ? 'Hide studio stats ▴' : 'Studio stats & overview ▾';
          }
        });
        gamesHero.appendChild(gTog);
      }
    }

    // Options Flow: hide redundant "UNUSUAL ACTIVITY · PUT/CALL · SENTIMENT" pill under heading
    var flowView = document.getElementById('view-flow');
    if (flowView) {
      var fPills = flowView.querySelectorAll('.pill');
      for (var fp = 0; fp < fPills.length; fp++) {
        if (/UNUSUAL ACTIVITY.*PUT\/CALL/i.test(fPills[fp].textContent || '')) {
          fPills[fp].classList.add('m2-collapsed');
        }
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

  document.addEventListener('aq:range', function () { if (mq.matches) renderMobileMarketRange(); });
  setInterval(function () { if (mq.matches && !document.hidden) mkLoad(); }, 60000);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', runAll);
  else runAll();

  var timer = null;
  var mo = new MutationObserver(function () {
    if (timer) return;
    timer = setTimeout(function () { timer = null; runAll(); }, 180);
  });
  mo.observe(document.body || document.documentElement, { childList: true, subtree: true });
  /* Phone Trade view is split into Overview / Inputs & Legs / Summary & Risk. The guided first trade points at
     the Ticker box (Inputs & Legs) or the risk numbers and exit plan (Summary & Risk); when that part is on a
     hidden segment the guide says "This step is on another screen" and Show me cannot reveal it. Open the segment
     that holds the current step's target. Runs only while the guide shows that note, so manual segment choices stick. */
  var guideSegBusy = false;
  function guideRevealSegment() {
    if (guideSegBusy || !mq.matches || !document.querySelector('#aqGuide .aqg-lost')) return;
    if (document.body.getAttribute('data-tab') !== 'dash' || !window.AQGuide || typeof window.AQGuide.step !== 'function') return;
    var view = document.getElementById('view-dash');
    if (!view) return;
    var step = window.AQGuide.step(), want = null;
    if (step === 0 || step === 2) want = 'inputs';
    else if (step === 3 || step === 4 || step === 5) want = 'summary';
    if (!want || view.getAttribute('data-m2-dash') === want) return;
    guideSegBusy = true;
    try {
      var b = document.querySelector('#m2DashSeg [data-val="' + want + '"]');
      if (b) b.click(); else view.setAttribute('data-m2-dash', want);
    } finally { setTimeout(function () { guideSegBusy = false; }, 300); }
  }
  setInterval(guideRevealSegment, 400);

  setTimeout(runAll, 600);
  setTimeout(runAll, 1800);
})();
