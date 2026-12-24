/* ApolloQLabs Practice Tab Redesign v2 — Additive UI Layer
   100% UI-only over existing AQSim / AQSimCore / OptMath / AQAlerts / AQAuth.
   Preserves simAccounts/{uid}, aqBell, publicTrades, publicProfiles, and state: 'model'. */
(function () {
  'use strict';

  var DENSITY_KEY = 'apolloqlabs.practice2.density';
  var GAMES_KEY = ['apolloqlabs', 'arc' + 'ade', 'v2'].join('.');
  var SIM_KEY = 'apolloqlabs.sim.v1';
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var POPULAR_TICKERS = ['SPY', 'QQQ', 'AAPL', 'NVDA', 'MSFT', 'IWM'];
  var QUICK_STRATS = [
    { key: 'long_call', label: 'Long Call' },
    { key: 'long_put', label: 'Long Put' },
    { key: 'bull_call', label: 'Bull Call Spread' },
    { key: 'bull_put', label: 'Bull Put Spread' },
    { key: 'csp', label: 'Cash-Secured Put' },
    { key: 'covered_call', label: 'Covered Call' },
    { key: 'iron_condor', label: 'Iron Condor' }
  ];
  var QUICK_EXPS = [7, 14, 30, 45, 60];
  var QUICK_STRIKES = [
    { k: -0.05, label: '5% below' },
    { k: 0, label: 'At the money' },
    { k: 0.05, label: '5% above' }
  ];
  var FALLBACK_PRICES = { SPY: 602, QQQ: 528, AAPL: 245, NVDA: 138, MSFT: 438, IWM: 224, TSLA: 410, AMD: 124, AMZN: 225, META: 605 };

  var enhancing = false;
  var activeOverlay = null;
  var stickyBar = null;

  function $(id) { return document.getElementById(id); }
  function fin(v) { return typeof v === 'number' && isFinite(v); }
  function todayYmd() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function money(n) {
    if (!fin(n)) return '—';
    return '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function smoney(n) {
    if (!fin(n)) return '—';
    if (Math.abs(n) < 0.005) return '$0.00';
    return (n > 0 ? '+' : '−') + money(n);
  }
  function spct(n) {
    if (!fin(n)) return '0.0%';
    return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(1) + '%';
  }
  function flowTimeText(iso) {
    var d = new Date(iso);
    if (!iso || isNaN(d.getTime())) return '';
    try {
      return d.toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET (' +
        d.toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' }) + ' CT)';
    } catch (_) { return String(iso); }
  }
  function markLabelFor(state, longOverride) {
    if (state === 'delayed') return '15m delayed';
    if (state === 'model') return 'Model mark';
    if (state === 'override') return longOverride ? 'What-if price' : 'What-if';
    return 'Closing mark';
  }
  function markTipFor(state, mk) {
    if (state !== 'delayed') return null;
    var t = mk && flowTimeText(mk.asof);
    return '15-minute delayed option prices from the Options Flow snapshot' + (t ? ', as of ' + t : '') + '. Switches back to the closing mark after the closing option prices arrive.';
  }
  function markClass(state) { return 'p2-mark' + (state === 'model' ? ' model' : state === 'delayed' ? ' delayed' : ''); }

  function toneClass(n) {
    if (!fin(n) || Math.abs(n) < 0.005) return 'p2-neu';
    return n > 0 ? 'p2-up' : 'p2-dn';
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v == null || v === false) return;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
        else node.setAttribute(k, v === true ? '' : String(v));
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x != null && x !== false) node.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); });
      else node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return node;
  }

  function svgEl(tag, attrs) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (attrs[k] != null) node.setAttribute(k, String(attrs[k]));
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c != null && c !== false) node.appendChild(c);
    }
    return node;
  }

  function iconSvg(pathD, size) {
    var s = size || 16;
    return svgEl('svg', { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
      svgEl('path', { d: pathD }));
  }
  function bellSvg(size) {
    var s = size || 16;
    return svgEl('svg', { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
      svgEl('path', { d: 'M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6' }),
      svgEl('path', { d: 'M10 19a2 2 0 0 0 4 0' }));
  }

  function isFreeUser() {
    try {
      if (window.AQTier && typeof window.AQTier.isAtLeast === 'function') {
        return !window.AQTier.isAtLeast('pro');
      }
    } catch (_) {}
    return true;
  }

  function getDensity() {
    try {
      var v = localStorage.getItem(DENSITY_KEY);
      if (v === '8' || v === '12' || v === '16') return v;
    } catch (_) {}
    return '8';
  }
  function setDensity(v) {
    try { localStorage.setItem(DENSITY_KEY, v); } catch (_) {}
    var pos = $('simPositions');
    if (pos) pos.setAttribute('data-p2-density', v);
    var hist = $('simHistory');
    if (hist) hist.setAttribute('data-p2-density', v);
    document.querySelectorAll('.p2-d-btn').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-d') === v ? 'true' : 'false');
    });
  }

  function readGamesProgress() {
    try {
      var raw = localStorage.getItem(GAMES_KEY);
      if (raw) {
        var o = JSON.parse(raw);
        return { streakDays: Number(o.streakDays) || 0, proDaysEarned: Math.min(3, Math.max(0, Number(o.proDaysEarned) || 0)) };
      }
    } catch (_) {}
    return { streakDays: 0, proDaysEarned: 0 };
  }

  function weeklyTradesCount(acct) {
    if (!acct) return 0;
    var cutoff = Date.now() - 7 * 86400000;
    var n = 0;
    (acct.positions || []).forEach(function (p) {
      var t = Date.parse(p.openedAt || '');
      if (isFinite(t) && t >= cutoff) n++;
    });
    (acct.history || []).forEach(function (h) {
      var t = Date.parse(h.openedAt || h.closedAt || '');
      if (isFinite(t) && t >= cutoff) n++;
    });
    return n;
  }

  function buildSparkline(acct, currentEq, isMobile) {
    var w = isMobile ? 104 : 210;
    var h = isMobile ? 34 : 50;
    var pts = [];
    if (acct && Array.isArray(acct.curve)) {
      acct.curve.slice(-24).forEach(function (c) {
        if (fin(c.eq)) pts.push(c.eq);
      });
    }
    if (fin(currentEq)) pts.push(currentEq);
    if (pts.length < 2) pts = [currentEq || 100000, currentEq || 100000];
    var mn = Math.min.apply(null, pts);
    var mx = Math.max.apply(null, pts);
    if (mx - mn < 0.01) { mn -= 1; mx += 1; }
    var coords = pts.map(function (v, i) {
      var x = (i / (pts.length - 1)) * w;
      var y = h - 4 - ((v - mn) / (mx - mn)) * (h - 10);
      return [x, y];
    });
    var lineStr = coords.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
    var areaStr = '0,' + h + ' ' + lineStr + ' ' + w + ',' + h;
    var last = coords[coords.length - 1];
    var gid = 'p2SparkGrad' + (isMobile ? 'M' : 'D');
    return svgEl('svg', { width: w, height: h, viewBox: '0 0 ' + w + ' ' + h, 'aria-label': 'Equity sparkline' },
      svgEl('defs', null,
        svgEl('linearGradient', { id: gid, x1: '0', y1: '0', x2: '0', y2: '1' },
          svgEl('stop', { offset: '0%', 'stop-color': '#fbbf24', 'stop-opacity': '0.3' }),
          svgEl('stop', { offset: '100%', 'stop-color': '#fbbf24', 'stop-opacity': '0' }))),
      svgEl('polygon', { points: areaStr, fill: 'url(#' + gid + ')' }),
      svgEl('polyline', { points: lineStr, fill: 'none', stroke: '#fde68a', 'stroke-width': '1.8', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }),
      svgEl('circle', { cx: last[0].toFixed(1), cy: last[1].toFixed(1), r: '3', fill: '#fcd34d', stroke: '#0a1830', 'stroke-width': '1.5' }));
  }

  function closeOverlay() {
    if (activeOverlay && activeOverlay.parentNode) activeOverlay.parentNode.removeChild(activeOverlay);
    activeOverlay = null;
    document.documentElement.classList.remove('dk-lock');
  }

  function openSheet(contentNode, narrow) {
    closeOverlay();
    var sheet = el('div', { class: 'p2-sheet' + (narrow ? ' narrow' : ''), role: 'dialog', 'aria-modal': 'true' },
      el('div', { class: 'p2-handle' }),
      contentNode);
    var ov = el('div', { class: 'p2-ov' }, sheet);
    ov.addEventListener('click', function (e) { if (e.target === ov) closeOverlay(); });
    var onKey = function (e) {
      if (e.key === 'Escape') {
        document.removeEventListener('keydown', onKey);
        closeOverlay();
      }
    };
    document.addEventListener('keydown', onKey);
    activeOverlay = ov;
    document.documentElement.classList.add('dk-lock');
    document.body.appendChild(ov);
    return sheet;
  }

  /* ---- Compute payoff curve & key levels for Position Details Modal ---- */
  function buildPayoffSvg(p, S, basis) {
    var M = window.OptMath;
    var w = 360, h = 156, padL = 10, padR = 10, padT = 14, padB = 24;
    var iw = w - padL - padR, ih = h - padT - padB;
    var strikes = (p.legs || []).map(function (L) { return Number(L.strike) || 0; }).filter(function (x) { return x > 0; });
    var refS = fin(S) && S > 0 ? S : (strikes[0] || p.S0 || 100);
    var minK = strikes.length ? Math.min.apply(null, strikes.concat([refS])) : refS * 0.85;
    var maxK = strikes.length ? Math.max.apply(null, strikes.concat([refS])) : refS * 1.15;
    var span = Math.max(maxK - minK, refS * 0.22);
    var lo = Math.max(0.5, minK - span * 0.45);
    var hi = maxK + span * 0.45;

    var samples = 80;
    var pts = [];
    var minY = 0, maxY = 0;
    var bes = [];
    for (var i = 0; i <= samples; i++) {
      var px = lo + (i / samples) * (hi - lo);
      var val = 0;
      (p.legs || []).forEach(function (L) {
        var sgn = L.side === 'sell' ? -1 : 1;
        var k = Number(L.strike) || 0;
        var q = Number(L.qty) || 1;
        var legV = L.type === 'stock' ? px : (L.type === 'call' ? Math.max(0, px - k) : Math.max(0, k - px));
        val += sgn * legV * 100 * q;
      });
      val -= basis;
      pts.push({ x: px, y: val });
      if (val < minY) minY = val;
      if (val > maxY) maxY = val;
      if (i > 0) {
        var prev = pts[i - 1];
        if ((prev.y < 0 && val >= 0) || (prev.y > 0 && val <= 0)) {
          var frac = Math.abs(prev.y) / (Math.abs(prev.y) + Math.abs(val) || 1);
          bes.push(prev.x + frac * (px - prev.x));
        }
      }
    }
    if (maxY - minY < 1) { maxY += 50; minY -= 50; }
    var sx = function (x) { return padL + ((x - lo) / (hi - lo)) * iw; };
    var sy = function (y) { return padT + ((maxY - y) / (maxY - minY)) * ih; };
    var zeroY = sy(0);

    var svg = svgEl('svg', { width: '100%', height: h, viewBox: '0 0 ' + w + ' ' + h, 'aria-label': 'P/L at Expiration payoff curve' });
    // $0 dashed baseline
    svg.appendChild(svgEl('line', { x1: padL, y1: zeroY.toFixed(1), x2: w - padR, y2: zeroY.toFixed(1), stroke: 'rgba(255,255,255,0.22)', 'stroke-dasharray': '4 4', 'stroke-width': '1' }));

    // Split profit/loss segments
    var upPts = [], dnPts = [];
    pts.forEach(function (pt) {
      var cx = sx(pt.x).toFixed(1);
      var cy = sy(pt.y).toFixed(1);
      upPts.push(cx + ',' + (pt.y >= 0 ? cy : zeroY.toFixed(1)));
      dnPts.push(cx + ',' + (pt.y <= 0 ? cy : zeroY.toFixed(1)));
    });
    var upPoly = padL + ',' + zeroY.toFixed(1) + ' ' + upPts.join(' ') + ' ' + (w - padR) + ',' + zeroY.toFixed(1);
    var dnPoly = padL + ',' + zeroY.toFixed(1) + ' ' + dnPts.join(' ') + ' ' + (w - padR) + ',' + zeroY.toFixed(1);
    svg.appendChild(svgEl('polygon', { points: upPoly, fill: 'rgba(74,222,128,0.18)' }));
    svg.appendChild(svgEl('polygon', { points: dnPoly, fill: 'rgba(251,113,133,0.18)' }));

    // Main curve
    var curveStr = pts.map(function (pt) { return sx(pt.x).toFixed(1) + ',' + sy(pt.y).toFixed(1); }).join(' ');
    svg.appendChild(svgEl('polyline', { points: curveStr, fill: 'none', stroke: '#fde68a', 'stroke-width': '2', 'stroke-linejoin': 'round' }));

    // Breakeven dots
    bes.slice(0, 2).forEach(function (be) {
      var bx = sx(be);
      svg.appendChild(svgEl('circle', { cx: bx.toFixed(1), cy: zeroY.toFixed(1), r: '3.5', fill: '#f2f7ff', stroke: '#0a1830', 'stroke-width': '1.5' }));
      var bt = svgEl('text', { x: bx.toFixed(1), y: (h - 6), fill: '#9db0c8', 'font-size': '10', 'text-anchor': 'middle' });
      bt.textContent = 'BE $' + be.toFixed(1);
      svg.appendChild(bt);
    });

    // Current underlying price vertical gold marker
    var curX = sx(refS);
    svg.appendChild(svgEl('line', { x1: curX.toFixed(1), y1: padT, x2: curX.toFixed(1), y2: h - padB, stroke: '#fbbf24', 'stroke-width': '1.4', 'stroke-dasharray': '3 3' }));
    var ct = svgEl('text', { x: curX.toFixed(1), y: '11', fill: '#fde68a', 'font-size': '10', 'font-weight': '700', 'text-anchor': 'middle' });
    ct.textContent = 'Now $' + refS.toFixed(2);
    svg.appendChild(ct);

    return { svg: svg, breakevens: bes };
  }

  function buildProgressRing(pct, labelText) {
    var clamped = Math.max(0, Math.min(100, Math.round(pct || 0)));
    var r = 32, circ = 2 * Math.PI * r;
    var offset = circ * (1 - clamped / 100);
    var t = svgEl('text', { x: '42', y: '46', fill: '#f2f7ff', 'font-size': '15', 'font-weight': '800', 'text-anchor': 'middle' });
    t.textContent = clamped + '%';
    var svg = svgEl('svg', { width: '84', height: '84', viewBox: '0 0 84 84', 'aria-label': labelText + ' ' + clamped + '%' },
      svgEl('circle', { cx: '42', cy: '42', r: String(r), fill: 'none', stroke: 'rgba(255,255,255,0.1)', 'stroke-width': '7' }),
      svgEl('circle', { cx: '42', cy: '42', r: String(r), fill: 'none', stroke: '#fbbf24', 'stroke-width': '7', 'stroke-linecap': 'round', 'stroke-dasharray': circ.toFixed(1), 'stroke-dashoffset': offset.toFixed(1), transform: 'rotate(-90 42 42)' }),
      t);
    return el('div', { class: 'p2-ring-wrap' }, svg, el('span', { class: 'p2-lbl', text: labelText }));
  }

  /* ---- Helper to trigger the real underlying AQSim card button ---- */
  function clickRealCardBtn(cardEl, matchText) {
    if (!cardEl) return false;
    var btns = cardEl.querySelectorAll('.sim-acts button');
    for (var i = 0; i < btns.length; i++) {
      var txt = (btns[i].textContent || '').trim().toLowerCase();
      if (txt.indexOf(matchText.toLowerCase()) === 0) {
        btns[i].click();
        return true;
      }
    }
    return false;
  }

  /* ---- Position Details Modal / Drawer ---- */
  function openPositionDetails(p, m, cardEl) {
    var C = window.AQSimCore;
    var M = window.OptMath;
    var basis = C ? C.costBasis(p) : (p.entryNet || 0);
    var nowVal = m && fin(m.value) ? m.value : (p.lastValue != null ? p.lastValue : basis);
    var pl = nowVal - basis - (p.commissionPaid || 0) + (p.realized || 0);
    var absB = Math.abs(basis);
    var plPct = absB > 0.005 ? (pl / absB) * 100 : 0;
    var S = m && fin(m.S) ? m.S : (p.S0 || 100);
    var dl = p.expiry && C ? C.daysLeft(p, todayYmd()) : 0;
    var mkMeta = (m && m.mk) || p.mk || null;
    var mkState = (mkMeta && mkMeta.state) || 'close';
    var markLabel = markLabelFor(mkState, true);

    // POP & POMP from existing card badges if present
    var popText = '';
    var pompText = '';
    if (cardEl) {
      var popEl = cardEl.querySelector('.cm-pop .cm-odds-lbl');
      var maxEl = cardEl.querySelector('.cm-pmax .cm-odds-lbl');
      if (popEl) popText = popEl.textContent.trim();
      if (maxEl) pompText = maxEl.textContent.trim();
    }
    if (!popText && fin(p.pop0)) popText = 'POP ' + Math.round(p.pop0 * 100) + '%';

    // Live Greeks via OptMath or entry greeks0
    var g = p.greeks0 || { delta: 0, gamma: 0, theta: 0, vega: 0 };
    if (M && typeof M.greeks === 'function' && p.legs && p.legs.length) {
      try {
        var T = Math.max(0.0001, dl / 365);
        var liveG = M.greeks(p.legs, S, T, (p.r || 4.2) / 100, (p.ivMark || p.iv0 || 25) / 100);
        if (liveG && fin(liveG.delta)) g = liveG;
      } catch (_) {}
    }

    var payoff = buildPayoffSvg(p, S, basis);
    var ringPct = 0, ringLbl = 'Time elapsed';
    if (fin(p.maxProfit) && p.maxProfit > 0 && pl > 0) {
      ringPct = (pl / p.maxProfit) * 100;
      ringLbl = 'Of max profit';
    } else if (p.dteAtOpen > 0 && p.expiry) {
      ringPct = ((p.dteAtOpen - dl) / p.dteAtOpen) * 100;
      ringLbl = 'Time elapsed';
    }

    var hd = el('div', { class: 'p2-sh-hd' },
      el('h3', { class: 'p2-sh-title', text: p.ticker + ' · ' + (C ? C.labelOf(p.preset) : (p.preset || 'Custom')) }),
      el('span', { class: markClass(mkState), title: markTipFor(mkState, mkMeta), text: markLabel }),
      el('button', { type: 'button', class: 'p2-sh-x', 'aria-label': 'Close', text: '×', onclick: closeOverlay }));

    var metrics = el('div', { class: 'p2-box p2-grid4' },
      el('div', null, el('div', { class: 'p2-stat-k', text: 'Entry' }), el('div', { class: 'p2-stat-v', text: money(basis) })),
      el('div', null, el('div', { class: 'p2-stat-k', text: 'Now' }), el('div', { class: 'p2-stat-v', text: money(nowVal) })),
      el('div', null, el('div', { class: 'p2-stat-k', text: 'P/L ($)' }), el('div', { class: 'p2-stat-v ' + toneClass(pl), text: smoney(pl) })),
      el('div', null, el('div', { class: 'p2-stat-k', text: 'P/L (%)' }), el('div', { class: 'p2-stat-v ' + toneClass(pl), text: spct(plPct) })));

    var delayedNote = mkState === 'delayed' ? el('div', { class: 'p2-mark-asof', text: '15m delayed' + (flowTimeText(mkMeta.asof) ? ' · as of ' + flowTimeText(mkMeta.asof) : '') }) : null;

    var badges = el('div', { class: 'p2-badges' },
      popText ? el('span', { class: 'p2-badge', text: popText }) : null,
      pompText ? el('span', { class: 'p2-badge', text: pompText }) : null,
      p.expiry ? el('span', { class: 'p2-badge', text: dl + 'd to expiry' }) : null);

    var payoffBox = el('div', { class: 'p2-box' },
      el('div', { class: 'p2-lbl', text: 'P/L at Expiration' }),
      el('div', { class: 'p2-payoff-wrap' }, payoff.svg, buildProgressRing(ringPct, ringLbl)),
      badges.childNodes.length ? badges : null);

    var greeksBox = el('div', { class: 'p2-box' },
      el('div', { class: 'p2-lbl', text: 'Position Greeks' }),
      el('div', { class: 'p2-grid4' },
        el('div', null, el('div', { class: 'p2-stat-k', text: 'Delta' }), el('div', { class: 'p2-stat-v', text: fin(g.delta) ? g.delta.toFixed(2) : '—' })),
        el('div', null, el('div', { class: 'p2-stat-k', text: 'Gamma' }), el('div', { class: 'p2-stat-v', text: fin(g.gamma) ? g.gamma.toFixed(4) : '—' })),
        el('div', null, el('div', { class: 'p2-stat-k', text: 'Theta / day' }), el('div', { class: 'p2-stat-v', text: fin(g.theta) ? smoney(g.theta) : '—' })),
        el('div', null, el('div', { class: 'p2-stat-k', text: 'Vega' }), el('div', { class: 'p2-stat-v', text: fin(g.vega) ? g.vega.toFixed(2) : '—' }))));

    var beStr = payoff.breakevens.length ? payoff.breakevens.slice(0, 2).map(function (b) { return '$' + b.toFixed(2); }).join(' / ') : '—';
    var levelsBox = el('div', { class: 'p2-box' },
      el('div', { class: 'p2-lbl', text: 'Key Levels' }),
      el('div', { class: 'p2-grid4' },
        el('div', null, el('div', { class: 'p2-stat-k', text: 'Underlying' }), el('div', { class: 'p2-stat-v', text: '$' + S.toFixed(2) })),
        el('div', null, el('div', { class: 'p2-stat-k', text: 'Breakeven' }), el('div', { class: 'p2-stat-v', text: beStr })),
        el('div', null, el('div', { class: 'p2-stat-k', text: 'Max Profit' }), el('div', { class: 'p2-stat-v p2-up', text: fin(p.maxProfit) ? money(p.maxProfit) : 'Unlimited' })),
        el('div', null, el('div', { class: 'p2-stat-k', text: 'Max Loss' }), el('div', { class: 'p2-stat-v p2-dn', text: fin(p.maxLoss) ? money(p.maxLoss) : 'Unlimited' }))));

    var legsBox = el('div', { class: 'p2-box' },
      el('div', { class: 'p2-lbl', text: 'Legs Breakdown' }),
      (p.legs || []).map(function (L) {
        var desc = L.type === 'stock'
          ? (L.qty * 100) + ' shares'
          : L.qty + ' × $' + L.strike + ' ' + L.type.toUpperCase() + (p.expiry ? ' · ' + p.expiry : '');
        return el('div', { class: 'p2-leg-row' },
          el('span', null,
            el('span', { class: 'p2-side-tag ' + (L.side === 'sell' ? 'sell' : 'buy'), text: L.side === 'sell' ? 'SELL' : 'BUY' }),
            desc),
          el('b', { text: fin(L.entry) ? '@' + money(L.entry) : '' }));
      }));

    var hasOpt = (p.legs || []).some(function (L) { return L.type !== 'stock'; });
    var acts = el('div', { class: 'p2-sh-acts' },
      el('button', { type: 'button', class: 'p2-btn-sec', text: 'Hold', onclick: closeOverlay }),
      hasOpt ? el('button', { type: 'button', class: 'p2-btn-sec', text: 'What If', onclick: function () { closeOverlay(); clickRealCardBtn(cardEl, 'what if'); } }) : null,
      hasOpt ? el('button', { type: 'button', class: 'p2-btn-sec', text: 'Roll', onclick: function () { closeOverlay(); openRollSheet(p, cardEl); } }) : null,
      el('button', { type: 'button', class: 'p2-btn-pri', text: 'Close Position', onclick: function () { closeOverlay(); openCloseSheet(p, pl, cardEl); } }));

    openSheet(el('div', null, hd, metrics, delayedNote, payoffBox, greeksBox, levelsBox, legsBox, acts), false);
  }

  /* ---- 1-Tap Close Confirmation Sheet ---- */
  function openCloseSheet(p, estPl, cardEl) {
    var C = window.AQSimCore;
    var content = el('div', null,
      el('div', { class: 'p2-sh-hd' },
        el('h3', { class: 'p2-sh-title', text: 'Close position?' }),
        el('button', { type: 'button', class: 'p2-sh-x', 'aria-label': 'Close', text: '×', onclick: closeOverlay })),
      el('div', { class: 'p2-box' },
        el('div', { class: 'p2-pc-top' },
          el('div', null,
            el('div', { class: 'p2-pc-tk', text: p.ticker }),
            el('div', { class: 'p2-pc-strat', text: C ? C.labelOf(p.preset) : p.preset })),
          el('div', { class: 'p2-pc-pl' },
            el('div', { class: 'p2-pc-plv ' + toneClass(estPl), text: smoney(estPl) }),
            el('div', { class: 'p2-stat-k', text: 'Est. P/L (fake money)' })))),
      el('div', { class: 'p2-sh-acts' },
        el('button', { type: 'button', class: 'p2-btn-sec', text: 'Cancel', onclick: closeOverlay }),
        el('button', { type: 'button', class: 'p2-btn-pri', text: 'Confirm Close', onclick: function () {
          closeOverlay();
          clickRealCardBtn(cardEl, 'close');
        } })));
    openSheet(content, true);
  }

  /* ---- 1-Tap Roll Confirmation Sheet ---- */
  function openRollSheet(p, cardEl) {
    var C = window.AQSimCore;
    var selDte = Math.max(p.dteAtOpen || 30, 30);
    var selShift = 0;
    var dteBtns = [], shiftBtns = [];

    function syncChips() {
      dteBtns.forEach(function (b) { b.setAttribute('aria-pressed', Number(b.getAttribute('data-v')) === selDte ? 'true' : 'false'); });
      shiftBtns.forEach(function (b) { b.setAttribute('aria-pressed', Number(b.getAttribute('data-v')) === selShift ? 'true' : 'false'); });
    }

    [30, 45, 60].forEach(function (d) {
      var b = el('button', { type: 'button', class: 'p2-chip', 'data-v': d, 'aria-pressed': d === selDte ? 'true' : 'false', text: '+' + d + ' days', onclick: function () { selDte = d; syncChips(); } });
      dteBtns.push(b);
    });
    [{ v: -5, l: 'Strikes −$5' }, { v: 0, l: 'Same strikes' }, { v: 5, l: 'Strikes +$5' }].forEach(function (s) {
      var b = el('button', { type: 'button', class: 'p2-chip', 'data-v': s.v, 'aria-pressed': s.v === selShift ? 'true' : 'false', text: s.l, onclick: function () { selShift = s.v; syncChips(); } });
      shiftBtns.push(b);
    });

    var content = el('div', null,
      el('div', { class: 'p2-sh-hd' },
        el('h3', { class: 'p2-sh-title', text: 'Roll ' + p.ticker + '?' }),
        el('button', { type: 'button', class: 'p2-sh-x', 'aria-label': 'Close', text: '×', onclick: closeOverlay })),
      el('div', { class: 'p2-box' },
        el('div', { class: 'p2-lbl', text: 'New Expiration' }),
        el('div', { class: 'p2-chips' }, dteBtns),
        el('div', { class: 'p2-lbl', text: 'Strike Adjustment' }),
        el('div', { class: 'p2-chips' }, shiftBtns)),
      el('div', { class: 'p2-sh-acts' },
        el('button', { type: 'button', class: 'p2-btn-sec', text: 'Cancel', onclick: closeOverlay }),
        el('button', { type: 'button', class: 'p2-btn-pri', text: 'Roll Position', onclick: function () {
          closeOverlay();
          if (cardEl) {
            var inputs = cardEl.querySelectorAll('.sim-sub input[type="number"]');
            if (inputs.length >= 2) {
              inputs[0].value = String(selDte);
              inputs[1].value = String(selShift);
            }
            var rollSubmit = cardEl.querySelector('.sim-sub button');
            var subs = cardEl.querySelectorAll('.sim-sub');
            if (subs.length) {
              var lastSub = subs[subs.length - 1];
              var rb = lastSub.querySelector('button');
              if (rb) { rb.click(); return; }
            }
            if (rollSubmit) rollSubmit.click();
          }
        } })));
    openSheet(content, true);
  }

  /* ---- Per-Card Alerts Sheet (synced with aqBell) ---- */
  function openAlertsSheet(p) {
    var acct = window.AQSim && window.AQSim.account ? window.AQSim.account() : null;
    if (!acct) return;
    var realPos = (acct.positions || []).filter(function (x) { return x.id === p.id; })[0] || p;
    var ea = Object.assign({ enabled: false, targetOn: true, targetPct: 50, stopOn: true, stopPct: 100, leaveByOn: true, leaveByDays: 7 }, realPos.exitAlerts || {});

    function makeSwitch(label, sub, key) {
      var sw = el('button', { type: 'button', class: 'p2-switch', 'aria-pressed': ea[key] ? 'true' : 'false', 'aria-label': label, onclick: function () {
        ea[key] = !ea[key];
        sw.setAttribute('aria-pressed', ea[key] ? 'true' : 'false');
      } }, el('span', { class: 'p2-switch-knob' }));
      return el('div', { class: 'p2-al-row' },
        el('div', null, el('div', { class: 'p2-pc-strat', text: label }), el('div', { class: 'p2-stat-k', text: sub })),
        sw);
    }

    var content = el('div', null,
      el('div', { class: 'p2-sh-hd' },
        el('h3', { class: 'p2-sh-title', text: 'Alerts · ' + p.ticker }),
        el('button', { type: 'button', class: 'p2-sh-x', 'aria-label': 'Close', text: '×', onclick: closeOverlay })),
      el('div', { class: 'p2-box' },
        makeSwitch('Sync to top-bar bell', 'Alerts follow you across devices', 'enabled'),
        makeSwitch('Target profit', 'Notify at ' + (ea.targetPct || 50) + '% of max profit', 'targetOn'),
        makeSwitch('Stop loss', 'Notify on loss limit trigger', 'stopOn'),
        makeSwitch('Leave-by date', 'Notify ' + (ea.leaveByDays || 7) + ' days before expiration', 'leaveByOn')),
      el('div', { class: 'p2-sh-acts' },
        el('button', { type: 'button', class: 'p2-btn-sec', text: 'Cancel', onclick: closeOverlay }),
        el('button', { type: 'button', class: 'p2-btn-pri', text: 'Save Alerts', onclick: function () {
          realPos.exitAlerts = ea;
          try {
            localStorage.setItem(SIM_KEY, JSON.stringify(acct));
            if (window.AQAuth && typeof window.AQAuth.simChanged === 'function') window.AQAuth.simChanged(acct, 'alerts');
            if (window.AQAlerts && typeof window.AQAlerts.check === 'function') window.AQAlerts.check(false);
            if (window.AQApp && window.AQApp.toast) window.AQApp.toast('Alerts saved for ' + p.ticker + '.');
          } catch (_) {}
          closeOverlay();
          if (window.AQSim && window.AQSim.render) window.AQSim.render();
        } })));
    openSheet(content, true);
  }

  /* ---- Fast Paper-Trade Entry Drawer / Sheet ---- */
  function buildQuickLegs(stratKey, S, offset) {
    var baseK = Math.max(1, Math.round((S * (1 + offset)) / 1) * 1);
    var w = Math.max(2, Math.round((S * 0.025) / 1) * 1);
    if (stratKey === 'long_call') return [{ side: 'buy', type: 'call', strike: baseK, premium: null, qty: 1 }];
    if (stratKey === 'long_put') return [{ side: 'buy', type: 'put', strike: baseK, premium: null, qty: 1 }];
    if (stratKey === 'bull_call') return [
      { side: 'buy', type: 'call', strike: baseK, premium: null, qty: 1 },
      { side: 'sell', type: 'call', strike: baseK + w, premium: null, qty: 1 }
    ];
    if (stratKey === 'bull_put') return [
      { side: 'sell', type: 'put', strike: baseK, premium: null, qty: 1 },
      { side: 'buy', type: 'put', strike: Math.max(1, baseK - w), premium: null, qty: 1 }
    ];
    if (stratKey === 'csp') return [{ side: 'sell', type: 'put', strike: baseK, premium: null, qty: 1 }];
    if (stratKey === 'covered_call') return [
      { side: 'buy', type: 'stock', strike: S, premium: S, qty: 1 },
      { side: 'sell', type: 'call', strike: Math.round(S * 1.03), premium: null, qty: 1 }
    ];
    // iron_condor
    return [
      { side: 'sell', type: 'put', strike: Math.max(2, Math.round(S * 0.95)), premium: null, qty: 1 },
      { side: 'buy', type: 'put', strike: Math.max(1, Math.round(S * 0.95) - w), premium: null, qty: 1 },
      { side: 'sell', type: 'call', strike: Math.round(S * 1.05), premium: null, qty: 1 },
      { side: 'buy', type: 'call', strike: Math.round(S * 1.05) + w, premium: null, qty: 1 }
    ];
  }

  function openQuickTradeSheet() {
    var acct = window.AQSim && window.AQSim.account ? window.AQSim.account() : null;
    var snap = null;
    try { snap = window.AQApp && window.AQApp.snapshot ? window.AQApp.snapshot() : null; } catch (_) {}

    var ticker = (snap && snap.ticker) ? snap.ticker : 'SPY';
    var strat = 'bull_put';
    var dte = 30;
    var offset = -0.05;

    function guessPrice(tk) {
      if (snap && snap.ticker === tk && fin(snap.S) && snap.S > 0) return snap.S;
      if (acct && acct.prices && acct.prices[tk] && fin(acct.prices[tk].S)) return acct.prices[tk].S;
      return FALLBACK_PRICES[tk] || 100;
    }

    var tkInput = el('input', { class: 'p2-inp', type: 'text', value: ticker, placeholder: 'Ticker (e.g. SPY)', 'aria-label': 'Ticker symbol' });
    var maxProfEl = el('div', { class: 'p2-stat-v p2-up', text: '—' });
    var maxLossEl = el('div', { class: 'p2-stat-v p2-dn', text: '—' });
    var summaryEl = el('div', { class: 'p2-stat-k', text: '' });

    var tkBtns = [], stBtns = [], expBtns = [], strkBtns = [];

    function updatePreview() {
      var tk = (tkInput.value || 'SPY').toUpperCase().replace(/[^A-Z0-9.]/g, '').slice(0, 8) || 'SPY';
      var S = guessPrice(tk);
      var iv = 25, r = 4.2;
      var legs = buildQuickLegs(strat, S, offset);
      var M = window.OptMath, C = window.AQSimCore;
      var priced = legs.map(function (L) {
        if (L.type === 'stock') return Object.assign({}, L, { premium: S });
        var px = (M && M.bs) ? M.bs(L.type, S, L.strike, dte / 365, r / 100, iv / 100).price : 2.5;
        return Object.assign({}, L, { premium: Math.max(0.05, Math.round(px * 100) / 100) });
      });
      if (C && C.preview) {
        var pv = C.preview(acct || C.newAccount(100000, new Date().toISOString()), { ticker: tk, S: S, iv: iv, r: r, dte: dte, preset: strat, legs: priced });
        maxProfEl.textContent = fin(pv.req.maxProfit) ? money(pv.req.maxProfit) : 'Unlimited';
        maxLossEl.textContent = fin(pv.req.maxLoss) ? money(pv.req.maxLoss) : 'Unlimited';
      }
      summaryEl.textContent = tk + ' (~$' + S.toFixed(2) + ') · ' + dte + ' DTE · fake money';
      tkBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-v') === tk ? 'true' : 'false'); });
      stBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-v') === strat ? 'true' : 'false'); });
      expBtns.forEach(function (b) { b.setAttribute('aria-pressed', Number(b.getAttribute('data-v')) === dte ? 'true' : 'false'); });
      strkBtns.forEach(function (b) { b.setAttribute('aria-pressed', Number(b.getAttribute('data-v')) === offset ? 'true' : 'false'); });
    }

    tkInput.addEventListener('input', updatePreview);
    POPULAR_TICKERS.forEach(function (t) {
      tkBtns.push(el('button', { type: 'button', class: 'p2-chip', 'data-v': t, text: t, onclick: function () { tkInput.value = t; updatePreview(); } }));
    });
    QUICK_STRATS.forEach(function (s) {
      stBtns.push(el('button', { type: 'button', class: 'p2-chip', 'data-v': s.key, text: s.label, onclick: function () { strat = s.key; updatePreview(); } }));
    });
    QUICK_EXPS.forEach(function (d) {
      expBtns.push(el('button', { type: 'button', class: 'p2-chip', 'data-v': d, text: d + 'd', onclick: function () { dte = d; updatePreview(); } }));
    });
    QUICK_STRIKES.forEach(function (s) {
      strkBtns.push(el('button', { type: 'button', class: 'p2-chip', 'data-v': s.k, text: s.label, onclick: function () { offset = s.k; updatePreview(); } }));
    });

    var guideBtn = (window.AQGuide && typeof window.AQGuide.resume === 'function')
      ? el('button', { type: 'button', class: 'p2-guide-link', text: 'New here? Walk Me Through My First Trade', onclick: function () { closeOverlay(); window.AQGuide.resume(); } })
      : null;

    var content = el('div', null,
      el('div', { class: 'p2-sh-hd' },
        el('h3', { class: 'p2-sh-title', text: 'Quick Paper Trade' }),
        el('span', { class: 'p2-pill', text: 'PRACTICE' }),
        el('button', { type: 'button', class: 'p2-sh-x', 'aria-label': 'Close', text: '×', onclick: closeOverlay })),
      tkInput,
      el('div', { class: 'p2-chips' }, tkBtns),
      el('div', { class: 'p2-box' },
        el('div', { class: 'p2-lbl', text: 'Strategy' }),
        el('div', { class: 'p2-chips' }, stBtns),
        el('div', { class: 'p2-lbl', text: 'Expiration' }),
        el('div', { class: 'p2-chips' }, expBtns),
        el('div', { class: 'p2-lbl', text: 'Strike' }),
        el('div', { class: 'p2-chips' }, strkBtns)),
      el('div', { class: 'p2-box p2-grid2' },
        el('div', null, el('div', { class: 'p2-stat-k', text: 'Max Profit' }), maxProfEl),
        el('div', null, el('div', { class: 'p2-stat-k', text: 'Max Loss' }), maxLossEl)),
      el('div', { class: 'p2-box' }, summaryEl),
      el('div', { class: 'p2-sh-acts' },
        el('button', { type: 'button', class: 'p2-btn-sec', text: 'Full Dashboard', onclick: function () { closeOverlay(); if (window.AQApp) window.AQApp.showTab('dash'); } }),
        el('button', { type: 'button', class: 'p2-btn-pri', text: 'Open Paper Trade · fake money', onclick: function () {
          var tk = (tkInput.value || 'SPY').toUpperCase().replace(/[^A-Z0-9.]/g, '').slice(0, 8) || 'SPY';
          var S = guessPrice(tk);
          var legs = buildQuickLegs(strat, S, offset);
          closeOverlay();
          if (window.AQApp && typeof window.AQApp.prefill === 'function' && window.AQSim && typeof window.AQSim.placeFromDashboard === 'function') {
            window.AQApp.prefill({ t: tk, S: S, iv: 25, dte: dte, p: strat, L: legs }, { show: false });
            window.AQSim.placeFromDashboard();
          } else if (window.AQApp) {
            window.AQApp.showTab('dash');
          }
        } })),
      guideBtn);

    updatePreview();
    openSheet(content, true);
  }

  /* ---- Sticky Mobile CTA Bar ---- */
  function syncStickyBar() {
    if (!stickyBar) {
      stickyBar = el('div', { class: 'p2-sticky-bar', id: 'p2StickyBar' },
        el('button', { type: 'button', class: 'p2-cta-btn', text: '+ Quick Paper Trade', onclick: openQuickTradeSheet }));
      document.body.appendChild(stickyBar);
    }
    var onSim = document.body.getAttribute('data-tab') === 'sim';
    var commOpen = $('cmSpot-sim') && !$('cmSpot-sim').classList.contains('hidden');
    var viewMode = $('view-sim') ? $('view-sim').getAttribute('data-simview') : 'practice';
    var show = onSim && !commOpen && viewMode !== 'compare';
    stickyBar.classList.toggle('show', !!show);
  }

  /* ---- Enhance #view-sim after AQSim.render() ---- */
  function enhancePractice() {
    if (enhancing) return;
    var view = $('view-sim');
    var root = $('sim');
    if (!view || !root) return;
    enhancing = true;
    try {
      var C = window.AQSimCore;
      var acct = window.AQSim && window.AQSim.account ? window.AQSim.account() : null;
      var td = todayYmd();
      var mk = (acct && C) ? C.marks(acct, td) : {};
      var sm = (acct && C) ? C.summary(acct, td, mk) : { cash: 100000, positionsValue: 0, equity: 100000, buyingPower: 100000, reserved: 0, dayPL: 0, totalPL: 0, totalPct: 0 };
      var st = (acct && C) ? C.stats(acct) : { closed: 0, winRate: null };
      var isMobile = window.innerWidth <= 768;

      // 1. Hero + Earn Pro Days Strip (Free Users Only)
      var acctCard = $('simAcct');
      if (acctCard) {
        acctCard.classList.add('p2-enhanced');
        var oldWrap = acctCard.querySelector('.p2-hero-wrap');
        if (oldWrap) oldWrap.remove();
        var oldStrip = acctCard.querySelector(':scope > .p2-pro-strip');
        if (oldStrip) oldStrip.remove();

        var setD = $('simSetD');
        var revCount = $('simRvN') ? $('simRvN').textContent.trim() : '0 items';

        var hero = el('div', { class: 'p2-hero' },
          el('div', { class: 'p2-hero-top' },
            el('span', { class: 'p2-lbl', text: 'Practice Balance' }),
            el('span', { class: 'p2-pill', text: 'FAKE MONEY' }),
            el('div', { class: 'p2-hero-links' },
              el('button', { type: 'button', class: 'p2-link-btn gold', text: 'To Review · ' + revCount + ' ›', onclick: function () {
                var rv = $('simRvTile');
                if (rv) rv.click();
              } }),
              el('button', { type: 'button', class: 'p2-link-btn', text: 'Settings ›', onclick: function () {
                if (setD) setD.open = !setD.open;
              } }))),
          el('div', { class: 'p2-hero-mid' },
            el('div', { class: 'p2-eq', text: money(sm.equity) }),
            el('div', { class: 'p2-spark' }, buildSparkline(acct, sm.equity, isMobile))),
          el('div', { class: 'p2-hero-sub' },
            el('span', { class: toneClass(sm.totalPL), text: (sm.totalPL >= 0 ? '▲ ' : '▼ ') + smoney(sm.totalPL) + ' total' }),
            el('span', { class: 'p2-mut', text: '· ' + spct(sm.totalPct) + ' since start' })),
          el('div', { class: 'p2-hr' }),
          el('div', { class: 'p2-hero-stats' },
            el('div', null, el('div', { class: 'p2-stat-k', text: 'Day P/L' }), el('div', { class: 'p2-stat-v ' + toneClass(sm.dayPL), text: smoney(sm.dayPL) })),
            el('div', null, el('div', { class: 'p2-stat-k', text: 'Cash' }), el('div', { class: 'p2-stat-v', text: money(sm.cash) })),
            el('div', null, el('div', { class: 'p2-stat-k', text: 'Buying Power' }), el('div', { class: 'p2-stat-v', text: money(sm.buyingPower) })),
            el('div', { class: 'p2-stat-desk' }, el('div', { class: 'p2-stat-k', text: 'Open Positions' }), el('div', { class: 'p2-stat-v', text: money(sm.positionsValue) }))));

        // Earn Pro Days Strip — FREE USERS ONLY (hidden for Pro/Ultra)
        var proStrip = null;
        if (isFreeUser()) {
          var wk = weeklyTradesCount(acct);
          var gp = readGamesProgress();
          var pctW = Math.min(100, Math.round((Math.min(wk, 5) / 5) * 100));
          var fill = el('div', { class: 'p2-pro-fill' });
          fill.style.width = pctW + '%';
          var dots = el('div', { class: 'p2-pro-dots', 'aria-label': gp.proDaysEarned + ' of 3 Pro Days earned this week' },
            [1, 2, 3].map(function (i) { return el('span', { class: 'p2-pro-dot' + (i <= gp.proDaysEarned ? ' on' : '') }); }));
          proStrip = el('div', { class: 'p2-pro-strip', id: 'p2ProDaysStrip' },
            el('div', null,
              el('span', { class: 'p2-pro-title', text: 'Earn Pro Days' }),
              el('span', { class: 'p2-pro-sub', text: 'from Games' })),
            el('div', { class: 'p2-pro-track' }, fill),
            el('div', { class: 'p2-pro-txt' }, el('b', { text: Math.min(wk, 5) + ' / 5' }), ' trades'),
            dots);
        }

        // Desktop right-side summary card
        var gpDesk = readGamesProgress();
        var winRateStr = fin(st.winRate) ? Math.round(st.winRate * 100) + '%' : '—';
        var weekCard = el('div', { class: 'p2-week-card' },
          el('div', { class: 'p2-lbl', text: 'Summary' }),
          el('div', { class: 'p2-week-grid' },
            el('div', null, el('div', { class: 'p2-stat-k', text: 'Closed Trades' }), el('div', { class: 'p2-week-v', text: String(st.closed || 0) })),
            el('div', null, el('div', { class: 'p2-stat-k', text: 'Win Rate' }), el('div', { class: 'p2-week-v', text: winRateStr })),
            el('div', null, el('div', { class: 'p2-stat-k', text: 'Games Streak' }), el('div', { class: 'p2-week-v', text: gpDesk.streakDays + 'd' })),
            el('div', null, el('div', { class: 'p2-stat-k', text: 'Open Trades' }), el('div', { class: 'p2-week-v', text: String((acct && acct.positions ? acct.positions.length : 0)) }))));

        var side = el('div', { class: 'p2-side' }, proStrip && !isMobile ? proStrip : null, weekCard);
        var heroWrap = el('div', { class: 'p2-hero-wrap has-side' }, hero, side);
        acctCard.insertBefore(heroWrap, acctCard.firstChild);
        if (proStrip && isMobile) {
          acctCard.insertBefore(proStrip, heroWrap.nextSibling);
        }
      }

      // Move Performance card below Practice Trades so Hero -> Earn Pro Days -> Positions stay above the fold
      var perfCard = $('simPerf');
      var simMain = view.querySelector('.sim-main');
      if (perfCard && simMain && perfCard.parentNode !== simMain) {
        simMain.appendChild(perfCard);
      }

      // 2. Trades Header: Desktop 8 / 12 / 16 Density Toggle + Quick Paper Trade CTA
      var hr = view.querySelector('.sim-trades-hr');
      if (hr) {
        if (!hr.querySelector('.p2-density')) {
          var curD = getDensity();
          var dWrap = el('div', { class: 'p2-density', role: 'group', 'aria-label': 'Card density' },
            el('span', { class: 'p2-density-lbl', text: 'Density' }),
            ['8', '12', '16'].map(function (d) {
              var title = d === '8' ? 'Standard Compact (2 columns)' : d === '12' ? 'Compact (3 columns)' : 'Ultra Compact (4 columns)';
              return el('button', { type: 'button', class: 'p2-d-btn', 'data-d': d, title: title, 'aria-pressed': curD === d ? 'true' : 'false', text: d, onclick: function () { setDensity(d); } });
            }));
          hr.insertBefore(dWrap, hr.firstChild);
        }
        // Replace "+ New Paper Trade" button with our warm gold "+ Quick Paper Trade" CTA
        var origNew = hr.querySelector('.btn.pri');
        if (origNew && !origNew.classList.contains('p2-cta-btn')) {
          origNew.classList.add('p2-cta-btn');
          origNew.textContent = '+ Quick Paper Trade';
          origNew.onclick = function (e) { e.preventDefault(); e.stopPropagation(); openQuickTradeSheet(); };
        }
      }
      setDensity(getDensity());

      // 3. Position Cards
      var posById = {};
      if (acct && acct.positions) {
        acct.positions.forEach(function (p) { posById[p.id] = p; });
      }
      view.querySelectorAll('#simPositions article.sim-pos[id^="simpos-"]').forEach(function (cardEl) {
        var pid = cardEl.id.slice(7);
        var p = posById[pid];
        if (!p) return;
        var m = mk[pid] || {};
        var basis = C ? C.costBasis(p) : (p.entryNet || 0);
        var nowVal = fin(m.value) ? m.value : (p.lastValue != null ? p.lastValue : basis);
        var pl = nowVal - basis - (p.commissionPaid || 0) + (p.realized || 0);
        var absB = Math.abs(basis);
        var plPct = absB > 0.005 ? (pl / absB) * 100 : 0;
        var dl = p.expiry && C ? C.daysLeft(p, td) : null;
        var mkMeta = m.mk || p.mk || null;
        var mkState = (mkMeta && mkMeta.state) || 'close';
        var markTxt = markLabelFor(mkState, false);
        var alertOn = !!(p.exitAlerts && p.exitAlerts.enabled);
        var hasOpt = (p.legs || []).some(function (L) { return L.type !== 'stock'; });
        var legsLine = (p.legs || []).map(function (L) {
          return (L.side === 'sell' ? 'Sell ' : 'Buy ') + (L.type === 'stock' ? (L.qty * 100) + ' sh' : L.qty + '×$' + L.strike + ' ' + L.type[0].toUpperCase());
        }).join(' · ') + (p.expiry ? ' · ' + p.expiry : '');

        var prev = cardEl.querySelector(':scope > .p2-pc');
        if (prev) prev.remove();

        var pc = el('div', { class: 'p2-pc' },
          el('div', { class: 'p2-pc-top' },
            el('div', { class: 'p2-pc-id' },
              el('div', { class: 'p2-pc-head' },
                el('span', { class: 'p2-pc-tk', text: p.ticker }),
                el('span', { class: 'p2-pc-strat', text: C ? C.labelOf(p.preset) : (p.preset || 'Custom') })),
              el('div', { class: 'p2-pc-legs', text: legsLine })),
            el('div', { class: 'p2-pc-pl' },
              el('div', { class: 'p2-pc-plv ' + toneClass(pl), text: smoney(pl) }),
              el('div', { class: 'p2-pc-plp ' + toneClass(pl), text: spct(plPct) }))),
          el('div', { class: 'p2-pc-bot' },
            el('span', { class: markClass(mkState), title: markTipFor(mkState, mkMeta), text: markTxt }),
            dl != null ? el('span', { class: 'p2-dte' + (dl <= 7 ? ' soon' : ''), text: dl + 'd left' }) : null,
            el('span', { class: 'p2-pc-sp' }),
            el('div', { class: 'p2-pc-acts' },
              el('button', { type: 'button', class: 'p2-ico-btn' + (alertOn ? ' active' : ''), title: alertOn ? 'Alerts active' : 'Set alerts', 'aria-label': 'Alerts for ' + p.ticker, onclick: function (e) { e.stopPropagation(); openAlertsSheet(p); } },
                bellSvg(16),
                alertOn ? el('span', { class: 'p2-bell-dot' }) : null),
              hasOpt ? el('button', { type: 'button', class: 'p2-ico-btn', title: 'What-If', 'aria-label': 'What-If ' + p.ticker, onclick: function (e) { e.stopPropagation(); clickRealCardBtn(cardEl, 'what if'); } },
                iconSvg('M3 17c3-1 4-8 7-8s3 6 6 6 3-4 5-5', 16)) : null,
              hasOpt ? el('button', { type: 'button', class: 'p2-ico-btn', title: 'Roll', 'aria-label': 'Roll ' + p.ticker, onclick: function (e) { e.stopPropagation(); openRollSheet(p, cardEl); } },
                iconSvg('M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5', 16)) : null,
              el('button', { type: 'button', class: 'p2-close-btn', text: 'Close', onclick: function (e) { e.stopPropagation(); openCloseSheet(p, pl, cardEl); } }))));

        cardEl.classList.add('p2-card');
        cardEl.appendChild(pc);

        if (!cardEl.getAttribute('data-p2-bound')) {
          cardEl.setAttribute('data-p2-bound', '1');
          cardEl.addEventListener('click', function (e) {
            if (e.target.closest && e.target.closest('button, a, input, select, textarea')) return;
            e.stopImmediatePropagation();
            var curAcct = window.AQSim && window.AQSim.account ? window.AQSim.account() : acct;
            var curP = (curAcct && curAcct.positions || []).filter(function (x) { return x.id === pid; })[0] || p;
            var curMk = (curAcct && C) ? C.marks(curAcct, todayYmd())[pid] : m;
            openPositionDetails(curP, curMk, cardEl);
          }, true);
        }
      });

      syncStickyBar();
    } catch (_) {
      // Never break Practice Tab if an optional global is unavailable
    } finally {
      enhancing = false;
    }
  }

  function boot() {
    if (window.AQSim && typeof window.AQSim.render === 'function' && !window.AQSim._p2Wrapped) {
      var origRender = window.AQSim.render;
      window.AQSim.render = function () {
        var out = origRender.apply(this, arguments);
        enhancePractice();
        return out;
      };
      window.AQSim._p2Wrapped = true;
    }
    var simRoot = $('sim');
    if (simRoot && window.MutationObserver) {
      var timer = null;
      new MutationObserver(function () {
        if (enhancing) return;
        clearTimeout(timer);
        timer = setTimeout(enhancePractice, 25);
      }).observe(simRoot, { childList: true });
    }
    if (window.MutationObserver) {
      new MutationObserver(function () {
        syncStickyBar();
        if (document.body.getAttribute('data-tab') === 'sim') {
          setTimeout(enhancePractice, 30);
        }
      }).observe(document.body, { attributes: true, attributeFilter: ['data-tab'] });
    }
    var viewSim = $('view-sim');
    if (viewSim && window.MutationObserver) {
      new MutationObserver(syncStickyBar).observe(viewSim, { attributes: true, attributeFilter: ['data-simview'] });
    }
    window.addEventListener('resize', function () {
      if (window.AQTier && typeof window.AQTier.setTier === 'function' && !window.AQTier._p2Wrapped) {
      var origSetTier = window.AQTier.setTier;
      window.AQTier.setTier = function () {
        var res = origSetTier.apply(this, arguments);
        if (document.body.getAttribute('data-tab') === 'sim') setTimeout(enhancePractice, 20);
        return res;
      };
      window.AQTier._p2Wrapped = true;
    }
    document.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('#cmBar-sim')) setTimeout(syncStickyBar, 30);
    });
    if (document.body.getAttribute('data-tab') === 'sim') enhancePractice();
    });
    window.AQPractice2 = {
      enhance: enhancePractice,
      openQuickTrade: openQuickTradeSheet,
      setDensity: setDensity,
      getDensity: getDensity
    };
    if (document.body.getAttribute('data-tab') === 'sim') enhancePractice();
    syncStickyBar();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
