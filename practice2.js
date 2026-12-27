/* ApolloQLabs Practice Tab Redesign v2.0 — Black & Gold Position Cards + Position Details Modal
   100% UI-only over existing AQSim / AQSimCore / OptMath / AQAlerts / AQAuth.
   Preserves simAccounts/{uid}, aqBell, publicTrades, publicProfiles, and Maintenance's 15m delayed flow.json marks. */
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
  function moneyShort(n) {
    if (!fin(n)) return '—';
    var a = Math.abs(n);
    var s = n < 0 ? '−' : '';
    if (a >= 1000) return s + '$' + (a / 1000).toFixed(a >= 10000 ? 0 : 1) + 'k';
    return s + '$' + Math.round(a);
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
  function signedNum(n, dec) {
    if (!fin(n)) return '—';
    var d = dec != null ? dec : 2;
    if (Math.abs(n) < Math.pow(10, -d) / 2) return (0).toFixed(d);
    return (n > 0 ? '+' : '−') + Math.abs(n).toFixed(d);
  }
  function fmtDateShort(ymd) {
    if (!ymd) return '—';
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd));
    if (!m) return String(ymd);
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (isNaN(d.getTime())) return String(ymd);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  function fmtExpTiny(ymd) {
    if (!ymd) return '';
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd));
    if (!m) return String(ymd);
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (isNaN(d.getTime())) return String(ymd);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ", '" + String(m[1]).slice(-2);
  }
  function fmtStrike(k) {
    if (!fin(k) || k <= 0) return '—';
    return '$' + (Math.abs(k - Math.round(k)) < 0.005 ? Math.round(k) : k.toFixed(2));
  }
  function companyNameFor(tk) {
    try {
      if (window.AQSymbols && typeof window.AQSymbols.name === 'function') {
        var n = window.AQSymbols.name(tk);
        if (n && n !== tk) return n;
      }
      if (window.AQApp && typeof window.AQApp.symbolName === 'function') {
        var n2 = window.AQApp.symbolName(tk);
        if (n2 && n2 !== tk) return n2;
      }
    } catch (_) {}
    var map = {
      SPY: 'SPDR S&P 500 ETF', QQQ: 'Invesco QQQ Trust', AAPL: 'Apple Inc.', NVDA: 'NVIDIA Corp.',
      MSFT: 'Microsoft Corp.', META: 'Meta Platforms, Inc.', AMZN: 'Amazon.com, Inc.', TSLA: 'Tesla, Inc.',
      GOOGL: 'Alphabet Inc.', AMD: 'Advanced Micro Devices', IWM: 'iShares Russell 2000', NFLX: 'Netflix, Inc.',
      AVGO: 'Broadcom Inc.', PLTR: 'Palantir Technologies', COST: 'Costco Wholesale', CRM: 'Salesforce, Inc.',
      SOFI: 'SoFi Technologies', F: 'Ford Motor Co.'
    };
    return map[tk] || '';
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
  function barsBadgeSvg() {
    return svgEl('svg', { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
      svgEl('rect', { x: 3, y: 13, width: 3.5, height: 7, rx: 1.2, fill: '#38bdf8' }),
      svgEl('rect', { x: 8.5, y: 9, width: 3.5, height: 11, rx: 1.2, fill: '#60a5fa' }),
      svgEl('rect', { x: 14, y: 5, width: 3.5, height: 15, rx: 1.2, fill: '#818cf8' }),
      svgEl('rect', { x: 19.5, y: 11, width: 2.5, height: 9, rx: 1, fill: '#c084fc' }));
  }

  function legSign(L) {
    if (!L) return 1;
    if (L.side === -1 || L.side === 'sell' || L.side === 'short') return -1;
    return 1;
  }

  function toOptMathLegs(p) {
    return (p.legs || []).map(function (L) {
      var sgn = legSign(L);
      return {
        side: sgn < 0 ? 'sell' : 'buy',
        type: L.type || 'call',
        strike: L.type === 'stock' ? 0 : (Number(L.strike) || 0),
        qty: Number(L.qty) || 1,
        premium: fin(L.entry) ? L.entry : (fin(L.quoted) ? L.quoted : (fin(L.premium) ? L.premium : 0))
      };
    });
  }

  function positionContracts(p) {
    var legs = p.legs || [];
    if (!legs.length) return 1;
    var minQ = Infinity;
    legs.forEach(function (L) {
      var q = Number(L.qty) || 1;
      if (q < minQ) minQ = q;
    });
    return isFinite(minQ) ? minQ : 1;
  }

  function positionWidth(p) {
    var ks = [];
    (p.legs || []).forEach(function (L) {
      if (L.type !== 'stock' && fin(Number(L.strike)) && Number(L.strike) > 0) {
        var k = Number(L.strike);
        if (ks.indexOf(k) < 0) ks.push(k);
      }
    });
    if (ks.length === 2) return Math.abs(ks[1] - ks[0]);
    if (ks.length === 4) {
      ks.sort(function (a, b) { return a - b; });
      return Math.max(ks[1] - ks[0], ks[3] - ks[2]);
    }
    return null;
  }

  function strikesSummary(p) {
    var ks = [];
    (p.legs || []).forEach(function (L) {
      if (L.type !== 'stock' && fin(Number(L.strike)) && Number(L.strike) > 0) {
        var k = Number(L.strike);
        if (ks.indexOf(k) < 0) ks.push(k);
      }
    });
    ks.sort(function (a, b) { return a - b; });
    if (!ks.length) return '';
    return ks.slice(0, 4).map(fmtStrike).join(' / ');
  }

  function computePomp(M, mLegs, S, days, r, vol, maxProfit) {
    if (!M || !M.cdfST || !M.payoff || !fin(maxProfit) || !(S > 0) || !(days > 0) || !(vol > 0)) return null;
    try {
      var T = days / 365;
      var ks = [];
      mLegs.forEach(function (L) {
        if (L.type !== 'stock' && L.strike > 0 && ks.indexOf(L.strike) < 0) ks.push(L.strike);
      });
      ks.sort(function (a, b) { return a - b; });
      var pts = [0.0001].concat(ks).concat([Math.max(S, ks[ks.length - 1] || S) * 8]);
      var tol = Math.max(0.5, Math.abs(maxProfit) * 0.01);
      var prob = 0;
      for (var i = 0; i < pts.length - 1; i++) {
        var a = pts[i], b = pts[i + 1];
        var mid = (a + b) / 2;
        var yMid = M.payoff(mLegs, mid);
        if (fin(yMid) && yMid >= maxProfit - tol) {
          var cdfA = i === 0 ? 0 : M.cdfST(a, S, T, r, vol);
          var cdfB = i === pts.length - 2 ? 1 : M.cdfST(b, S, T, r, vol);
          if (fin(cdfA) && fin(cdfB) && cdfB > cdfA) prob += (cdfB - cdfA);
        }
      }
      return Math.max(0, Math.min(100, prob * 100));
    } catch (_) { return null; }
  }

  /* ---- Compute Real Position Analytics via OptMath (never hardcoded) ---- */
  function computePositionAnalytics(p, m, pl, basis, dl) {
    var M = window.OptMath;
    var mLegs = toOptMathLegs(p);
    var S = fin(m && m.S) && m.S > 0 ? m.S : (fin(p.S) && p.S > 0 ? p.S : 0);
    if (!(S > 0) && mLegs.length) {
      var st = mLegs.filter(function (L) { return L.strike > 0; }).map(function (L) { return L.strike; });
      if (st.length) S = st.reduce(function (a, b) { return a + b; }, 0) / st.length;
    }
    var days = dl != null ? Math.max(0.25, dl) : (fin(p.dte) && p.dte > 0 ? p.dte : 14);
    var r = fin(p.r) ? (p.r > 1 ? p.r / 100 : p.r) : 0.045;
    var vol = fin(p.iv) ? (p.iv > 1 ? p.iv / 100 : p.iv) : 0.30;
    var hasOpt = (p.legs || []).some(function (L) { return L.type !== 'stock'; });

    var an = null;
    try { if (M && M.analyze && mLegs.length) an = M.analyze(mLegs); } catch (_) {}

    var maxProfit = (an && fin(an.maxProfit)) ? an.maxProfit : (fin(p.maxProfit) ? p.maxProfit : null);
    var maxLoss = (an && fin(an.maxLoss)) ? Math.abs(an.maxLoss) : (fin(p.maxLoss) ? Math.abs(p.maxLoss) : null);
    var breakevens = (an && Array.isArray(an.breakevens)) ? an.breakevens.filter(fin) : [];

    var pop = null;
    if (M && M.probProfit && S > 0 && days > 0 && vol > 0 && mLegs.length) {
      try {
        var pp = M.probProfit(mLegs, S, days, r, vol);
        if (pp && fin(pp.prob)) pop = Math.max(0, Math.min(100, pp.prob * 100));
      } catch (_) {}
    }
    var pomp = hasOpt ? computePomp(M, mLegs, S, days, r, vol, maxProfit) : null;

    var pctOfMax = null;
    if (fin(maxProfit) && maxProfit > 0.01 && fin(pl)) {
      pctOfMax = (pl / maxProfit) * 100;
    }

    var greeks = null;
    if (M && M.greeks && S > 0 && days > 0 && vol > 0 && mLegs.length) {
      try {
        var g = M.greeks(mLegs, S, days, r, vol);
        if (g && g.total) {
          greeks = {
            delta: g.total.delta / 100,
            gamma: g.total.gamma / 100,
            theta: g.total.theta,
            vega: g.total.vega,
            rho: g.total.rho
          };
        }
      } catch (_) {}
    }

    var bias = 'Neutral';
    if (greeks && fin(greeks.delta)) {
      if (greeks.delta > 0.15) bias = 'Bullish';
      else if (greeks.delta > 0.03) bias = 'Bullish / Neutral';
      else if (greeks.delta < -0.15) bias = 'Bearish';
      else if (greeks.delta < -0.03) bias = 'Bearish / Neutral';
    }

    var riskReward = (fin(maxLoss) && fin(maxProfit) && maxProfit > 0.01) ? (maxLoss / maxProfit).toFixed(2) + ' : 1' : '—';

    return {
      S: S,
      days: days,
      r: r,
      vol: vol,
      mLegs: mLegs,
      hasOpt: hasOpt,
      maxProfit: maxProfit,
      maxLoss: maxLoss,
      breakevens: breakevens,
      pop: pop,
      pomp: pomp,
      pctOfMax: pctOfMax,
      greeks: greeks,
      bias: bias,
      width: positionWidth(p),
      contracts: positionContracts(p),
      riskReward: riskReward
    };
  }

  function payoffRange(p, an) {
    var strikes = [];
    (p.legs || []).forEach(function (L) {
      if (L.type !== 'stock' && Number(L.strike) > 0) strikes.push(Number(L.strike));
    });
    if (an.S > 0) strikes.push(an.S);
    (an.breakevens || []).forEach(function (b) { if (fin(b) && b > 0) strikes.push(b); });
    var minK = strikes.length ? Math.min.apply(null, strikes) : 90;
    var maxK = strikes.length ? Math.max.apply(null, strikes) : 110;
    var span = Math.max(maxK - minK, (an.S || minK) * 0.06, 4);
    var lo = Math.max(0.5, minK - span * 0.9);
    var hi = maxK + span * 0.9;
    return { lo: lo, hi: hi };
  }

  function evalExpirationPayoff(p, px, basis) {
    var val = 0;
    (p.legs || []).forEach(function (L) {
      var sgn = legSign(L);
      var k = Number(L.strike) || 0;
      var q = Number(L.qty) || 1;
      var legV = L.type === 'stock' ? px : (L.type === 'call' ? Math.max(0, px - k) : Math.max(0, k - px));
      val += sgn * legV * 100 * q;
    });
    return val - basis;
  }

  /* ---- Inline Mini Payoff Curve SVG for Position Cards (Mockup 3) ---- */
  function buildMiniPayoffSvg(p, basis, an, density) {
    var isUltra = density === '16';
    var isCompact = density === '12';
    var w = isUltra ? 220 : isCompact ? 280 : 340;
    var h = isUltra ? 48 : isCompact ? 72 : 84;
    var padL = isUltra ? 6 : 36;
    var padR = isUltra ? 6 : 10;
    var padT = isUltra ? 6 : 10;
    var padB = isUltra ? 6 : 18;
    var iw = w - padL - padR;
    var ih = h - padT - padB;

    var rng = payoffRange(p, an);
    var samples = 44;
    var pts = [];
    var minY = 0, maxY = 0;
    var bes = [];

    for (var i = 0; i <= samples; i++) {
      var px = rng.lo + (i / samples) * (rng.hi - rng.lo);
      var y = evalExpirationPayoff(p, px, basis);
      pts.push({ x: px, y: y });
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (i > 0) {
        var prev = pts[i - 1];
        if ((prev.y < 0 && y >= 0) || (prev.y > 0 && y <= 0)) {
          var frac = Math.abs(prev.y) / (Math.abs(prev.y) + Math.abs(y) || 1);
          bes.push(prev.x + frac * (px - prev.x));
        }
      }
    }
    if (maxY - minY < 1) { maxY += 50; minY -= 50; }
    var yPad = (maxY - minY) * 0.14;
    maxY += yPad;
    minY -= yPad;

    var sx = function (x) { return padL + ((x - rng.lo) / (rng.hi - rng.lo)) * iw; };
    var sy = function (y) { return padT + ((maxY - y) / (maxY - minY)) * ih; };
    var zeroY = Math.max(padT, Math.min(h - padB, sy(0)));
    var uid = 'p2m' + Math.random().toString(36).slice(2, 7);

    var svg = svgEl('svg', {
      class: 'p2-mini-svg',
      viewBox: '0 0 ' + w + ' ' + h,
      preserveAspectRatio: 'none',
      'aria-label': 'Mini P/L payoff curve'
    });

    svg.appendChild(svgEl('defs', null,
      svgEl('linearGradient', { id: uid + 'g', x1: '0', y1: '0', x2: '0', y2: '1' },
        svgEl('stop', { offset: '0%', 'stop-color': '#22c55e', 'stop-opacity': '0.35' }),
        svgEl('stop', { offset: '100%', 'stop-color': '#22c55e', 'stop-opacity': '0.02' })),
      svgEl('linearGradient', { id: uid + 'r', x1: '0', y1: '0', x2: '0', y2: '1' },
        svgEl('stop', { offset: '0%', 'stop-color': '#ef4444', 'stop-opacity': '0.04' }),
        svgEl('stop', { offset: '100%', 'stop-color': '#ef4444', 'stop-opacity': '0.36' })),
      svgEl('clipPath', { id: uid + 'cu' }, svgEl('rect', { x: padL, y: 0, width: iw, height: zeroY })),
      svgEl('clipPath', { id: uid + 'cd' }, svgEl('rect', { x: padL, y: zeroY, width: iw, height: h - zeroY }))));

    // Subtle gridlines (Standard & Compact)
    if (!isUltra) {
      [0.25, 0.5, 0.75].forEach(function (f) {
        var gx = padL + iw * f;
        svg.appendChild(svgEl('line', { x1: gx.toFixed(1), y1: padT, x2: gx.toFixed(1), y2: h - padB, stroke: 'rgba(148,163,184,0.1)', 'stroke-width': '1' }));
      });
    }

    // Zero dashed baseline
    svg.appendChild(svgEl('line', {
      x1: padL, y1: zeroY.toFixed(1), x2: w - padR, y2: zeroY.toFixed(1),
      stroke: 'rgba(255,255,255,0.22)', 'stroke-dasharray': '3 3', 'stroke-width': '1'
    }));

    // Profit & Loss filled polygons
    var upPts = [], dnPts = [];
    pts.forEach(function (pt) {
      var cx = sx(pt.x).toFixed(1);
      var cy = sy(pt.y).toFixed(1);
      upPts.push(cx + ',' + (pt.y >= 0 ? cy : zeroY.toFixed(1)));
      dnPts.push(cx + ',' + (pt.y <= 0 ? cy : zeroY.toFixed(1)));
    });
    svg.appendChild(svgEl('polygon', { points: padL + ',' + zeroY.toFixed(1) + ' ' + upPts.join(' ') + ' ' + (w - padR) + ',' + zeroY.toFixed(1), fill: 'url(#' + uid + 'g)' }));
    svg.appendChild(svgEl('polygon', { points: padL + ',' + zeroY.toFixed(1) + ' ' + dnPts.join(' ') + ' ' + (w - padR) + ',' + zeroY.toFixed(1), fill: 'url(#' + uid + 'r)' }));

    // Clipped luminous green (profit) & red (loss) strokes
    var curveStr = pts.map(function (pt) { return sx(pt.x).toFixed(1) + ',' + sy(pt.y).toFixed(1); }).join(' ');
    svg.appendChild(svgEl('polyline', { points: curveStr, fill: 'none', stroke: '#4ade80', 'stroke-width': isUltra ? '2' : '2.2', 'stroke-linejoin': 'round', 'clip-path': 'url(#' + uid + 'cu)' }));
    svg.appendChild(svgEl('polyline', { points: curveStr, fill: 'none', stroke: '#fb7185', 'stroke-width': isUltra ? '2' : '2.2', 'stroke-linejoin': 'round', 'clip-path': 'url(#' + uid + 'cd)' }));

    // Current underlying vertical hairline
    if (an.S >= rng.lo && an.S <= rng.hi) {
      var curX = sx(an.S);
      svg.appendChild(svgEl('line', { x1: curX.toFixed(1), y1: padT, x2: curX.toFixed(1), y2: h - padB, stroke: 'rgba(56,189,248,0.45)', 'stroke-dasharray': '2 2', 'stroke-width': '1' }));
    }

    // Gold Breakeven dot + pill label (Standard & Compact)
    var beList = bes.length ? bes : (an.breakevens || []);
    if (beList.length) {
      var be0 = beList[0];
      var bx = Math.max(padL + 6, Math.min(w - padR - 6, sx(be0)));
      svg.appendChild(svgEl('circle', { cx: bx.toFixed(1), cy: zeroY.toFixed(1), r: isUltra ? '3' : '3.8', fill: '#fde68a', stroke: '#070d1f', 'stroke-width': '1.4' }));
      if (!isUltra) {
        var lblTxt = 'BE $' + be0.toFixed(be0 >= 100 ? 2 : 1);
        var bw = isCompact ? 62 : 68;
        var rx = Math.max(padL + 2, Math.min(w - padR - bw - 2, bx - bw / 2));
        var ry = zeroY + 6 + 15 <= h - padB ? zeroY + 6 : Math.max(padT + 2, zeroY - 21);
        svg.appendChild(svgEl('rect', { x: rx.toFixed(1), y: ry.toFixed(1), width: bw, height: 15, rx: 4, fill: 'rgba(12,18,36,0.92)', stroke: 'rgba(240,185,58,0.75)', 'stroke-width': '1' }));
        var bt = svgEl('text', { x: (rx + bw / 2).toFixed(1), y: (ry + 10.8).toFixed(1), fill: '#fde68a', 'font-size': '9.2', 'font-weight': '700', 'text-anchor': 'middle' });
        bt.textContent = lblTxt;
        svg.appendChild(bt);
      }
    }

    // Y-axis & X-axis ticks (Standard & Compact)
    if (!isUltra) {
      var yTicks = [maxY - yPad, 0, minY + yPad];
      yTicks.forEach(function (yv) {
        var ty = sy(yv);
        var yt = svgEl('text', { x: padL - 4, y: (ty + 3).toFixed(1), fill: '#94a3b8', 'font-size': '8.5', 'text-anchor': 'end' });
        yt.textContent = moneyShort(yv);
        svg.appendChild(yt);
      });
      var xCount = isCompact ? 4 : 5;
      for (var xi = 0; xi < xCount; xi++) {
        var xv = rng.lo + (rng.hi - rng.lo) * ((xi + 0.5) / xCount);
        var xt = svgEl('text', { x: sx(xv).toFixed(1), y: (h - 4).toFixed(1), fill: '#94a3b8', 'font-size': '8.5', 'text-anchor': 'middle' });
        xt.textContent = '$' + Math.round(xv);
        svg.appendChild(xt);
      }
    }

    return svg;
  }

  /* ---- Full Position Details 2.0 Payoff Chart SVG (Mockup 4) ---- */
  function buildDetailPayoffSvg(p, basis, an) {
    var M = window.OptMath;
    var w = 520, h = 236, padL = 52, padR = 16, padT = 22, padB = 30;
    var iw = w - padL - padR, ih = h - padT - padB;
    var rng = payoffRange(p, an);
    var samples = 72;
    var expPts = [], curPts = [];
    var minY = 0, maxY = 0;
    var bes = [];

    for (var i = 0; i <= samples; i++) {
      var px = rng.lo + (i / samples) * (rng.hi - rng.lo);
      var ey = evalExpirationPayoff(p, px, basis);
      expPts.push({ x: px, y: ey });
      if (ey < minY) minY = ey;
      if (ey > maxY) maxY = ey;
      if (i > 0) {
        var prev = expPts[i - 1];
        if ((prev.y < 0 && ey >= 0) || (prev.y > 0 && ey <= 0)) {
          var frac = Math.abs(prev.y) / (Math.abs(prev.y) + Math.abs(ey) || 1);
          bes.push(prev.x + frac * (px - prev.x));
        }
      }
      if (M && M.theoPL && an.hasOpt && an.days > 0 && an.vol > 0) {
        try {
          var cy = M.theoPL(an.mLegs, px, an.days, an.r, an.vol);
          if (fin(cy)) {
            curPts.push({ x: px, y: cy });
            if (cy < minY) minY = cy;
            if (cy > maxY) maxY = cy;
          }
        } catch (_) {}
      }
    }
    if (maxY - minY < 1) { maxY += 100; minY -= 100; }
    var yPad = (maxY - minY) * 0.16;
    maxY += yPad;
    minY -= yPad;

    var sx = function (x) { return padL + ((x - rng.lo) / (rng.hi - rng.lo)) * iw; };
    var sy = function (y) { return padT + ((maxY - y) / (maxY - minY)) * ih; };
    var zeroY = Math.max(padT, Math.min(h - padB, sy(0)));
    var uid = 'p2d' + Math.random().toString(36).slice(2, 7);

    var svg = svgEl('svg', { class: 'p2-d2-svg', viewBox: '0 0 ' + w + ' ' + h, 'aria-label': 'P/L at Expiration chart' });
    svg.appendChild(svgEl('defs', null,
      svgEl('linearGradient', { id: uid + 'g', x1: '0', y1: '0', x2: '0', y2: '1' },
        svgEl('stop', { offset: '0%', 'stop-color': '#22c55e', 'stop-opacity': '0.32' }),
        svgEl('stop', { offset: '100%', 'stop-color': '#22c55e', 'stop-opacity': '0.02' })),
      svgEl('linearGradient', { id: uid + 'r', x1: '0', y1: '0', x2: '0', y2: '1' },
        svgEl('stop', { offset: '0%', 'stop-color': '#ef4444', 'stop-opacity': '0.04' }),
        svgEl('stop', { offset: '100%', 'stop-color': '#ef4444', 'stop-opacity': '0.32' })),
      svgEl('clipPath', { id: uid + 'cu' }, svgEl('rect', { x: padL, y: 0, width: iw, height: zeroY })),
      svgEl('clipPath', { id: uid + 'cd' }, svgEl('rect', { x: padL, y: zeroY, width: iw, height: h - zeroY }))));

    // Horizontal & vertical gridlines
    for (var gi = 0; gi <= 4; gi++) {
      var gy = padT + (ih * gi) / 4;
      var gv = maxY - ((maxY - minY) * gi) / 4;
      svg.appendChild(svgEl('line', { x1: padL, y1: gy.toFixed(1), x2: w - padR, y2: gy.toFixed(1), stroke: 'rgba(148,163,184,0.1)', 'stroke-width': '1' }));
      var ylbl = svgEl('text', { x: padL - 7, y: (gy + 3.5).toFixed(1), fill: '#94a3b8', 'font-size': '10', 'text-anchor': 'end' });
      ylbl.textContent = moneyShort(gv);
      svg.appendChild(ylbl);
    }
    for (var xi = 0; xi <= 5; xi++) {
      var gx = padL + (iw * xi) / 5;
      var xv = rng.lo + ((rng.hi - rng.lo) * xi) / 5;
      svg.appendChild(svgEl('line', { x1: gx.toFixed(1), y1: padT, x2: gx.toFixed(1), y2: h - padB, stroke: 'rgba(148,163,184,0.08)', 'stroke-width': '1' }));
      var xlbl = svgEl('text', { x: gx.toFixed(1), y: (h - 10).toFixed(1), fill: '#94a3b8', 'font-size': '10', 'text-anchor': 'middle' });
      xlbl.textContent = '$' + Math.round(xv);
      svg.appendChild(xlbl);
    }

    // Zero baseline
    svg.appendChild(svgEl('line', { x1: padL, y1: zeroY.toFixed(1), x2: w - padR, y2: zeroY.toFixed(1), stroke: 'rgba(255,255,255,0.28)', 'stroke-width': '1.2' }));

    // Profit & Loss fills
    var upPts = [], dnPts = [];
    expPts.forEach(function (pt) {
      var cx = sx(pt.x).toFixed(1), cy = sy(pt.y).toFixed(1);
      upPts.push(cx + ',' + (pt.y >= 0 ? cy : zeroY.toFixed(1)));
      dnPts.push(cx + ',' + (pt.y <= 0 ? cy : zeroY.toFixed(1)));
    });
    svg.appendChild(svgEl('polygon', { points: padL + ',' + zeroY.toFixed(1) + ' ' + upPts.join(' ') + ' ' + (w - padR) + ',' + zeroY.toFixed(1), fill: 'url(#' + uid + 'g)' }));
    svg.appendChild(svgEl('polygon', { points: padL + ',' + zeroY.toFixed(1) + ' ' + dnPts.join(' ') + ' ' + (w - padR) + ',' + zeroY.toFixed(1), fill: 'url(#' + uid + 'r)' }));

    // Solid Expiration curve (luminous green profit / red loss)
    var expStr = expPts.map(function (pt) { return sx(pt.x).toFixed(1) + ',' + sy(pt.y).toFixed(1); }).join(' ');
    svg.appendChild(svgEl('polyline', { points: expStr, fill: 'none', stroke: '#4ade80', 'stroke-width': '2.6', 'stroke-linejoin': 'round', 'clip-path': 'url(#' + uid + 'cu)' }));
    svg.appendChild(svgEl('polyline', { points: expStr, fill: 'none', stroke: '#fb7185', 'stroke-width': '2.6', 'stroke-linejoin': 'round', 'clip-path': 'url(#' + uid + 'cd)' }));

    // Dashed Gold Current Theoretical Curve
    if (curPts.length > 2) {
      var curStr = curPts.map(function (pt) { return sx(pt.x).toFixed(1) + ',' + sy(pt.y).toFixed(1); }).join(' ');
      svg.appendChild(svgEl('polyline', { points: curStr, fill: 'none', stroke: '#fbbf24', 'stroke-width': '2', 'stroke-dasharray': '5 4', 'stroke-linejoin': 'round' }));
    }

    // Current Price vertical marker
    if (an.S >= rng.lo && an.S <= rng.hi) {
      var cxNow = sx(an.S);
      svg.appendChild(svgEl('line', { x1: cxNow.toFixed(1), y1: padT, x2: cxNow.toFixed(1), y2: h - padB, stroke: '#38bdf8', 'stroke-dasharray': '3 3', 'stroke-width': '1.2' }));
    }

    // Callout helper
    function addBadge(cx, cy, line1, line2, strokeCol, textCol, bgCol) {
      var bw = 88, bh = line2 ? 28 : 20;
      var bx = Math.max(padL + 4, Math.min(w - padR - bw - 4, cx - bw / 2));
      var by = Math.max(padT + 2, Math.min(h - padB - bh - 4, cy));
      svg.appendChild(svgEl('rect', { x: bx.toFixed(1), y: by.toFixed(1), width: bw, height: bh, rx: 6, fill: bgCol, stroke: strokeCol, 'stroke-width': '1.2' }));
      var t1 = svgEl('text', { x: (bx + bw / 2).toFixed(1), y: (by + (line2 ? 12 : 13.5)).toFixed(1), fill: textCol, 'font-size': '9.5', 'font-weight': '800', 'text-anchor': 'middle' });
      t1.textContent = line1;
      svg.appendChild(t1);
      if (line2) {
        var t2 = svgEl('text', { x: (bx + bw / 2).toFixed(1), y: (by + 23).toFixed(1), fill: '#f8fafc', 'font-size': '10.5', 'font-weight': '800', 'text-anchor': 'middle' });
        t2.textContent = line2;
        svg.appendChild(t2);
      }
    }

    // Max Profit callout
    var maxPt = expPts[0], minPt = expPts[0];
    expPts.forEach(function (pt) {
      if (pt.y > maxPt.y) maxPt = pt;
      if (pt.y < minPt.y) minPt = pt;
    });
    if (fin(an.maxProfit) && maxPt.y > 0) {
      var mpX = sx(maxPt.x), mpY = sy(maxPt.y);
      svg.appendChild(svgEl('circle', { cx: mpX.toFixed(1), cy: mpY.toFixed(1), r: '4.2', fill: '#4ade80', stroke: '#070d1f', 'stroke-width': '1.5' }));
      addBadge(mpX, mpY - 34, 'Max Profit', moneyShort(an.maxProfit), 'rgba(74,222,128,0.8)', '#4ade80', 'rgba(8,28,22,0.94)');
    }
    // Max Loss callout
    if (fin(an.maxLoss) && minPt.y < 0) {
      var mlX = sx(minPt.x), mlY = sy(minPt.y);
      svg.appendChild(svgEl('circle', { cx: mlX.toFixed(1), cy: mlY.toFixed(1), r: '4.2', fill: '#fb7185', stroke: '#070d1f', 'stroke-width': '1.5' }));
      addBadge(mlX, mlY - 34, 'Max Loss', '−' + moneyShort(an.maxLoss), 'rgba(251,113,133,0.8)', '#fb7185', 'rgba(34,10,20,0.94)');
    }
    // Breakeven callout(s)
    var beList = bes.length ? bes : (an.breakevens || []);
    beList.slice(0, 2).forEach(function (be) {
      var bx = sx(be);
      svg.appendChild(svgEl('line', { x1: bx.toFixed(1), y1: zeroY.toFixed(1), x2: bx.toFixed(1), y2: h - padB, stroke: 'rgba(253,230,138,0.45)', 'stroke-dasharray': '3 3', 'stroke-width': '1' }));
      svg.appendChild(svgEl('circle', { cx: bx.toFixed(1), cy: zeroY.toFixed(1), r: '4.5', fill: '#fde68a', stroke: '#070d1f', 'stroke-width': '1.5' }));
      addBadge(bx, zeroY + 12, 'BE $' + be.toFixed(2), '', 'rgba(240,185,58,0.85)', '#fde68a', 'rgba(26,20,8,0.95)');
    });

    return svg;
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
    enhancePractice();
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

  function buildProgressRing(pct, labelText, isNeg) {
    var clamped = Math.max(0, Math.min(100, Math.round(Math.abs(pct || 0))));
    var r = 34, circ = 2 * Math.PI * r;
    var offset = circ * (1 - clamped / 100);
    var strokeCol = isNeg ? '#fb7185' : '#4ade80';
    var t = svgEl('text', { x: '44', y: '49', fill: '#f8fafc', 'font-size': '16', 'font-weight': '800', 'text-anchor': 'middle' });
    t.textContent = (pct == null ? '—' : (isNeg ? '−' : '') + clamped + '%');
    return svgEl('svg', { width: '88', height: '88', viewBox: '0 0 88 88', 'aria-label': labelText },
      svgEl('circle', { cx: '44', cy: '44', r: String(r), fill: 'none', stroke: 'rgba(148,163,184,0.16)', 'stroke-width': '8' }),
      svgEl('circle', {
        cx: '44', cy: '44', r: String(r), fill: 'none', stroke: strokeCol, 'stroke-width': '8',
        'stroke-linecap': 'round', 'stroke-dasharray': circ.toFixed(1), 'stroke-dashoffset': offset.toFixed(1),
        transform: 'rotate(-90 44 44)'
      }),
      t);
  }

  function signalFor(cardEl) {
    var b = cardEl && cardEl.querySelector ? cardEl.querySelector('.cm-act[data-act]') : null;
    var act = b ? String(b.getAttribute('data-act') || '').toUpperCase() : '';
    if (act !== 'CLOSE' && act !== 'ROLL' && act !== 'HOLD') act = 'HOLD';
    var why = b ? (b.getAttribute('aria-label') || '') : '';
    return { action: act, why: why };
  }
  function signalClass(act) { return 'p2-sig p2-sig-' + String(act || 'HOLD').toLowerCase(); }

  function closeOverlay() {
    if (activeOverlay && activeOverlay.parentNode) activeOverlay.parentNode.removeChild(activeOverlay);
    activeOverlay = null;
    document.documentElement.classList.remove('dk-lock');
  }

  function openSheet(contentNode, narrow, extraClass) {
    closeOverlay();
    var sheet = el('div', { class: 'p2-sheet' + (narrow ? ' narrow' : '') + (extraClass ? ' ' + extraClass : ''), role: 'dialog', 'aria-modal': 'true' },
      el('div', { class: 'p2-handle' }),
      contentNode);
    var ov = el('div', { class: 'p2-overlay' }, sheet);
    ov.addEventListener('click', function (e) { if (e.target === ov) closeOverlay(); });
    document.body.appendChild(ov);
    document.documentElement.classList.add('dk-lock');
    activeOverlay = ov;
    function onKey(e) {
      if (e.key === 'Escape') { closeOverlay(); document.removeEventListener('keydown', onKey); }
    }
    document.addEventListener('keydown', onKey);
  }

  function clickRealCardBtn(cardEl, textMatch) {
    if (!cardEl) return false;
    var btns = cardEl.querySelectorAll('.sim-head button, .sim-actions button, button');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      if (b.closest && b.closest('.p2-pc')) continue;
      if ((b.textContent || '').toLowerCase().indexOf(textMatch) !== -1) {
        b.click();
        return true;
      }
    }
    return false;
  }

  /* ---- Position Details 2.0 Modal (Mockup 4) ---- */
  function openPositionDetails(p, m, cardEl) {
    var C = window.AQSimCore;
    var td = todayYmd();
    var basis = C ? C.costBasis(p) : (fin(p.entryNet) ? p.entryNet : 0);
    var nowVal = m && fin(m.value) ? m.value : (p.lastValue != null ? p.lastValue : basis);
    var pl = nowVal - basis - (p.commissionPaid || 0) + (p.realized || 0);
    var absB = Math.abs(basis);
    var plPct = absB > 0.005 ? (pl / absB) * 100 : 0;
    var dl = p.expiry && C ? C.daysLeft(p, td) : null;
    var mkMeta = (m && m.mk) || p.mk || null;
    var mkState = (mkMeta && mkMeta.state) || 'close';
    var markTxt = markLabelFor(mkState, true);
    var stratLbl = C ? C.labelOf(p.preset) : (p.preset || 'Custom');
    var compName = companyNameFor(p.ticker);
    var an = computePositionAnalytics(p, m, pl, basis, dl);
    var hasOpt = an.hasOpt;
    var brandImg = document.querySelector('header.top .brand img');
    var logoSrc = (brandImg && brandImg.getAttribute('src')) || 'icon-192.png';

    // Top Header Bar (APOLLOQLABS 2.0 | Position Details)
    var topBar = el('div', { class: 'p2-d2-top' },
      el('div', { class: 'p2-d2-brand' },
        el('img', { class: 'p2-d2-logo', src: logoSrc, alt: 'ApolloQLabs', width: '28', height: '28' }),
        el('span', { class: 'p2-d2-brandname', text: 'APOLLOQLABS' }),
        el('span', { class: 'p2-d2-v2', text: '2.0' }),
        el('span', { class: 'p2-d2-sep', text: '|' }),
        el('span', { class: 'p2-d2-pagetitle', text: 'Position Details' })),
      el('div', { class: 'p2-d2-topr' },
        el('div', { class: 'p2-d2-stratbadge' },
          el('span', { class: 'p2-d2-sbtk', text: p.ticker }),
          el('span', { class: 'p2-d2-sbst', text: stratLbl })),
        el('button', { type: 'button', class: 'p2-sh-x', 'aria-label': 'Close', text: '×', onclick: closeOverlay })));

    // Hero Strip
    var dateLine = 'Opened ' + fmtDateShort(p.openedAt) +
      (p.expiry ? ' · Expires ' + fmtDateShort(p.expiry) + (dl != null ? ' (' + dl + 'd left)' : '') : '');
    var hero = el('div', { class: 'p2-d2-hero' },
      el('div', { class: 'p2-d2-herol' },
        el('div', { class: 'p2-tk-ico lg' }, barsBadgeSvg()),
        el('div', null,
          el('div', { class: 'p2-d2-tk', text: p.ticker }),
          compName ? el('div', { class: 'p2-d2-comp', text: compName }) : null)),
      el('div', { class: 'p2-d2-herom' },
        el('div', { class: 'p2-d2-dates', text: dateLine }),
        el('div', { class: 'p2-d2-pills' },
          el('span', { class: 'p2-pill-tag purple', text: p.preset === 'custom' ? 'Custom' : stratLbl }),
          el('span', { class: 'p2-pill-tag cyan', text: 'POP ' + (an.pop != null ? Math.round(an.pop) + '%' : '—') }),
          el('span', { class: 'p2-pill-tag violet', text: 'POMP ' + (an.pomp != null ? Math.round(an.pomp) + '%' : '—') }),
          (function () { var sg = signalFor(cardEl); return el('span', { class: 'p2-pill-tag ' + signalClass(sg.action), title: sg.why, text: sg.action }); })(),
          el('span', { class: markClass(mkState), title: markTipFor(mkState, mkMeta), text: markTxt }))),
      el('div', { class: 'p2-d2-plbox ' + toneClass(pl) },
        el('span', { class: 'p2-d2-plarrow', text: pl >= 0 ? '▲' : '▼' }),
        el('span', { class: 'p2-d2-plval', text: smoney(pl) }),
        el('span', { class: 'p2-d2-plpct', text: spct(plPct) })));

    var delayedNote = mkState === 'delayed' ? el('div', { class: 'p2-delayed-note', text: markTipFor(mkState, mkMeta) }) : null;

    // Row 1: Option Legs Table + 5 KPI Cards
    var legRows = (p.legs || []).map(function (L, idx) {
      var isSell = legSign(L) < 0;
      var entryPx = fin(L.entry) ? L.entry : (fin(L.quoted) ? L.quoted : null);
      var curLeg = (m && Array.isArray(m.legs) && m.legs[idx]) ? m.legs[idx] : null;
      var nowPx = curLeg && fin(curLeg.mark) ? curLeg.mark : (curLeg && fin(curLeg.price) ? curLeg.price : null);
      var legPl = (fin(entryPx) && fin(nowPx)) ? legSign(L) * (nowPx - entryPx) * 100 * (Number(L.qty) || 1) : null;
      return el('tr', null,
        el('td', null, el('span', { class: 'p2-act-pill ' + (isSell ? 'sell' : 'buy'), text: isSell ? 'SELL' : 'BUY' })),
        el('td', null, String(Number(L.qty) || 1)),
        el('td', null, L.type === 'stock' ? 'Stock' : (L.type === 'put' ? 'Put' : 'Call')),
        el('td', { class: 'p2-td-b', text: L.type === 'stock' ? '—' : fmtStrike(Number(L.strike)) }),
        el('td', null, fmtDateShort(L.expiry || p.expiry)),
        el('td', null, fin(entryPx) ? '$' + entryPx.toFixed(2) : '—'),
        el('td', null, fin(nowPx) ? '$' + nowPx.toFixed(2) : '—'),
        el('td', { class: legPl != null ? toneClass(legPl) : '', text: legPl != null ? smoney(legPl) : '—' }));
    });

    var legsCard = el('div', { class: 'p2-d2-card p2-d2-legs' },
      el('div', { class: 'p2-d2-chd' }, el('span', { text: 'Option Legs' })),
      el('div', { class: 'p2-tbl-wrap' },
        el('table', { class: 'p2-d2-tbl' },
          el('thead', null, el('tr', null,
            ['ACTION', 'QTY', 'TYPE', 'STRIKE', 'EXPIRATION', 'ENTRY', 'NOW', 'P/L'].map(function (c) { return el('th', { text: c }); }))),
          el('tbody', null, legRows))));

    var kpiGrid = el('div', { class: 'p2-d2-kpis' },
      el('div', { class: 'p2-d2-kpi k-purple' },
        el('span', { class: 'p2-d2-klbl', text: 'ENTRY' }),
        el('b', { class: 'p2-d2-kval', text: (basis < 0 ? '−' : '') + money(basis) })),
      el('div', { class: 'p2-d2-kpi k-blue' },
        el('span', { class: 'p2-d2-klbl', text: 'NOW' }),
        el('b', { class: 'p2-d2-kval', text: (nowVal < 0 ? '−' : '') + money(nowVal) })),
      el('div', { class: 'p2-d2-kpi ' + (pl >= 0 ? 'k-green' : 'k-red') },
        el('span', { class: 'p2-d2-klbl', text: 'P/L' }),
        el('b', { class: 'p2-d2-kval ' + toneClass(pl), text: smoney(pl) })),
      el('div', { class: 'p2-d2-kpi ' + (plPct >= 0 ? 'k-green' : 'k-red') },
        el('span', { class: 'p2-d2-klbl', text: 'P/L %' }),
        el('b', { class: 'p2-d2-kval ' + toneClass(plPct), text: spct(plPct) })),
      el('div', { class: 'p2-d2-kpi k-cyan' },
        el('span', { class: 'p2-d2-klbl', text: '% OF MAX' }),
        el('b', { class: 'p2-d2-kval p2-cyan', text: an.pctOfMax != null ? Math.round(an.pctOfMax) + '%' : '—' })));

    var row1 = el('div', { class: 'p2-d2-row1' }, legsCard, kpiGrid);

    // Row 2: Trade Summary | P/L at Expiration Chart | Greeks + Key Levels
    function kvRow(k, v, cls) {
      return el('div', { class: 'p2-d2-kv' },
        el('span', { text: k }),
        el('b', { class: cls || '', text: v }));
    }
    var beText = an.breakevens.length ? an.breakevens.map(function (b) { return '$' + b.toFixed(2); }).join(' / ') : '—';
    var summaryCard = el('div', { class: 'p2-d2-card p2-d2-summary' },
      el('div', { class: 'p2-d2-chd' }, el('span', { text: 'Trade Summary' })),
      kvRow('Strategy', stratLbl),
      an.width != null ? kvRow('Width', money(an.width)) : null,
      kvRow(basis < 0 ? 'Net Credit (Entry)' : 'Net Debit (Entry)', money(Math.abs(basis))),
      kvRow('Max Profit', fin(an.maxProfit) ? money(an.maxProfit) : 'Unlimited', 'p2-up'),
      kvRow('Max Loss', fin(an.maxLoss) ? money(an.maxLoss) : 'Unlimited', 'p2-dn'),
      kvRow('Risk / Reward', an.riskReward),
      kvRow('Break-even', beText, 'p2-gold'),
      kvRow('Days to Expiration', dl != null ? String(dl) : '—'),
      kvRow('Contracts', String(an.contracts)),
      kvRow('Underlying Spot', an.S > 0 ? '$' + an.S.toFixed(2) : '—', 'p2-cyan'),
      kvRow('Implied Volatility', fin(an.vol) ? (an.vol * 100).toFixed(1) + '%' : '—'));

    var chartCard = el('div', { class: 'p2-d2-card p2-d2-chart' },
      el('div', { class: 'p2-d2-chd' },
        el('span', { text: 'P/L at Expiration' }),
        el('div', { class: 'p2-d2-cleg' },
          el('span', { class: 'p2-d2-clitem solid', text: 'Expiration' + (p.expiry ? ' (' + fmtExpTiny(p.expiry).split(',')[0] + ')' : '') }),
          el('span', { class: 'p2-d2-clitem dashed', text: 'Current' + (dl != null ? ' (' + dl + 'd left)' : '') }))),
      buildDetailPayoffSvg(p, basis, an));

    var g = an.greeks;
    var greeksCard = el('div', { class: 'p2-d2-card p2-d2-greeks' },
      el('div', { class: 'p2-d2-chd' }, el('span', { text: 'Greeks (Net Position)' })),
      kvRow('Δ  Delta', g ? signedNum(g.delta, 2) : '—'),
      kvRow('Γ  Gamma', g ? signedNum(g.gamma, 2) : '—'),
      kvRow('Θ  Theta (daily)', g ? signedNum(g.theta, 2) : '—', g && g.theta >= 0 ? 'p2-up' : 'p2-dn'),
      kvRow('V  Vega', g ? signedNum(g.vega, 2) : '—'),
      kvRow('ρ  Rho', g ? signedNum(g.rho, 2) : '—'));

    var levelsCard = el('div', { class: 'p2-d2-card p2-d2-levels' },
      el('div', { class: 'p2-d2-chd' }, el('span', { text: 'Key Levels' })),
      kvRow('Max Profit', fin(an.maxProfit) ? money(an.maxProfit) : 'Unlimited', 'p2-up'),
      kvRow('Break-even', beText, 'p2-gold'),
      kvRow('Max Loss', fin(an.maxLoss) ? '−' + money(an.maxLoss) : 'Unlimited', 'p2-dn'),
      kvRow('Current Price', an.S > 0 ? '$' + an.S.toFixed(2) : '—', 'p2-cyan'));

    var row2 = el('div', { class: 'p2-d2-row2' },
      summaryCard,
      chartCard,
      el('div', { class: 'p2-d2-rstack' }, greeksCard, levelsCard));

    // Row 3: Position Progress | Probability & Outlook | Next Actions
    var progTitle = pl >= 0 ? 'Profit Captured' : 'Loss Progress';
    var progSub = fin(an.maxProfit) && pl >= 0
      ? smoney(pl) + ' of ' + money(an.maxProfit)
      : (fin(an.maxLoss) && pl < 0 ? smoney(pl) + ' of −' + money(an.maxLoss) : smoney(pl));
    var progCard = el('div', { class: 'p2-d2-card p2-d2-prog' },
      el('div', { class: 'p2-d2-chd' }, el('span', { text: 'Position Progress' })),
      el('div', { class: 'p2-d2-progbody' },
        buildProgressRing(an.pctOfMax, 'Position Progress', pl < 0),
        el('div', null,
          el('div', { class: 'p2-d2-progt', text: progTitle }),
          el('div', { class: 'p2-d2-progs ' + toneClass(pl), text: progSub }))));

    var probCard = el('div', { class: 'p2-d2-card p2-d2-prob' },
      el('div', { class: 'p2-d2-chd' }, el('span', { text: 'Probability & Outlook' })),
      el('div', { class: 'p2-d2-probgrid' },
        el('div', { class: 'p2-d2-pbox green' },
          el('span', { text: 'POP' }),
          el('b', { text: an.pop != null ? Math.round(an.pop) + '%' : '—' })),
        el('div', { class: 'p2-d2-pbox purple' },
          el('span', { text: 'POMP' }),
          el('b', { text: an.pomp != null ? Math.round(an.pomp) + '%' : '—' })),
        el('div', { class: 'p2-d2-pbox bias' },
          el('span', { text: 'Market Bias (' + p.ticker + ')' }),
          el('b', { text: an.bias }))));

    var nextCard = el('div', { class: 'p2-d2-card p2-d2-next' },
      el('div', { class: 'p2-d2-chd' }, el('span', { text: 'Next Actions' })),
      el('div', { class: 'p2-d2-acts' },
        el('button', { type: 'button', class: 'p2-d2-act hold', onclick: closeOverlay },
          iconSvg('M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', 18),
          el('span', { text: 'Hold' })),
        el('button', { type: 'button', class: 'p2-d2-act', disabled: !hasOpt, onclick: function () { closeOverlay(); openRollSheet(p, cardEl); } },
          iconSvg('M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5', 18),
          el('span', { text: 'Roll' })),
        el('button', { type: 'button', class: 'p2-d2-act danger', onclick: function () { closeOverlay(); openCloseSheet(p, pl, cardEl); } },
          iconSvg('M15 9l-6 6m0-6l6 6m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', 18),
          el('span', { text: 'Close' })),
        el('button', { type: 'button', class: 'p2-d2-act', disabled: !hasOpt, onclick: function () { closeOverlay(); clickRealCardBtn(cardEl, 'what if'); } },
          iconSvg('M3 17c3-1 4-8 7-8s3 6 6 6 3-4 5-5', 18),
          el('span', { text: 'What If…' }))));

    var row3 = el('div', { class: 'p2-d2-row3' }, progCard, probCard, nextCard);

    openSheet(el('div', { class: 'p2-d2-wrap' }, topBar, hero, delayedNote, row1, row2, row3), false, 'p2-d2-modal');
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
            var subs = cardEl.querySelectorAll('.sim-sub');
            if (subs.length) {
              var rb = subs[subs.length - 1].querySelector('button');
              if (rb) { rb.click(); return; }
            }
            var rollSubmit = cardEl.querySelector('.sim-sub button');
            if (rollSubmit) rollSubmit.click();
          }
        } })));
    openSheet(content, true);
  }

  /* ---- Per-Card Alerts Sheet (synced with aqBell) ---- */
  /* ---- Per-Card Exit Plan Alerts Sheet (same fields as the Exit Plan alerts editor: Target $, Stop $, Leave By date) ---- */
  function addDaysLocal(ymd, n) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''));
    if (!m) return '';
    var d = new Date(+m[1], +m[2] - 1, +m[3], 12);
    d.setDate(d.getDate() + n);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function exitPlanDefaults(p) {
    var out = { enabled: true, targetOn: true, target: null, stopOn: true, stop: null, leaveByOn: true, leaveBy: p.expiry || '' };
    if (window.AQExitCore && typeof window.AQExitCore.compute === 'function') {
      try {
        var legs = (p.legs || []).map(function (L) { return { side: L.side, type: L.type, strike: L.strike, premium: Number(L.entry) || 0, qty: L.qty }; });
        var plan = window.AQExitCore.compute({ S: p.S0, iv: p.iv0, r: p.r != null ? p.r : 4.5, dte: p.dteAtOpen || 30, legs: legs });
        if (plan && plan.status === 'ok') {
          if (plan.tp && isFinite(plan.tp.pl) && plan.tp.pl > 0) out.target = Math.round(plan.tp.pl * 100) / 100;
          if (plan.stop && isFinite(plan.stop.pl) && plan.stop.pl < 0) out.stop = Math.round(plan.stop.pl * 100) / 100;
          if (p.expiry && plan.time && plan.time.exitDte > 0) out.leaveBy = addDaysLocal(p.expiry, -plan.time.exitDte);
        }
      } catch (_) {}
    }
    return out;
  }
  function exitPlanConfig(p) {
    var d = exitPlanDefaults(p);
    var c = p && p.exitAlerts && typeof p.exitAlerts === 'object' ? p.exitAlerts : null;
    if (!c) return d;
    return {
      enabled: c.enabled !== false,
      targetOn: c.targetOn !== false,
      target: typeof c.target === 'number' && isFinite(c.target) ? c.target : (c.target === null ? null : d.target),
      stopOn: c.stopOn !== false,
      stop: typeof c.stop === 'number' && isFinite(c.stop) ? c.stop : (c.stop === null ? null : d.stop),
      leaveByOn: c.leaveByOn !== false,
      leaveBy: typeof c.leaveBy === 'string' ? c.leaveBy : d.leaveBy
    };
  }
  function openAlertsSheet(p) {
    var acct = window.AQSim && window.AQSim.account ? window.AQSim.account() : null;
    if (!acct) return;
    var realPos = (acct.positions || []).filter(function (x) { return x.id === p.id; })[0] || p;
    var ea = exitPlanConfig(realPos);

    function makeSwitch(label, key) {
      var sw = el('button', { type: 'button', class: 'p2-switch', role: 'switch', 'aria-checked': ea[key] ? 'true' : 'false', 'aria-pressed': ea[key] ? 'true' : 'false', 'aria-label': label, onclick: function () {
        ea[key] = !ea[key];
        sw.setAttribute('aria-pressed', ea[key] ? 'true' : 'false');
        sw.setAttribute('aria-checked', ea[key] ? 'true' : 'false');
      } }, el('span', { class: 'p2-switch-knob' }));
      return sw;
    }
    function row(label, key, input) {
      return el('div', { class: 'p2-al-row' },
        el('div', { class: 'p2-al-lbl' }, makeSwitch('Enable ' + label, key), el('div', { class: 'p2-pc-strat', text: label })),
        input);
    }
    var tpIn = el('input', { class: 'p2-inp p2-al-inp', type: 'number', inputmode: 'decimal', step: '1', value: ea.target != null ? String(ea.target) : '', placeholder: 'e.g. 250', 'aria-label': 'Target profit ($)' });
    var stIn = el('input', { class: 'p2-inp p2-al-inp', type: 'number', inputmode: 'decimal', step: '1', value: ea.stop != null ? String(ea.stop) : '', placeholder: 'e.g. -250', 'aria-label': 'Stop loss ($)' });
    var lbIn = el('input', { class: 'p2-inp p2-al-inp', type: 'date', value: ea.leaveBy || '', 'aria-label': 'Leave By date' });

    var content = el('div', null,
      el('div', { class: 'p2-sh-hd' },
        el('h3', { class: 'p2-sh-title', text: 'Exit Plan Alerts \u00b7 ' + p.ticker }),
        el('button', { type: 'button', class: 'p2-sh-x', 'aria-label': 'Close', text: '\u00d7', onclick: closeOverlay })),
      el('div', { class: 'p2-box' },
        el('div', { class: 'p2-al-row p2-al-master' },
          el('div', null, el('div', { class: 'p2-pc-strat', text: 'Alert me in the top-bar bell' }), el('div', { class: 'p2-stat-k', text: 'Exit Plan alerts follow you across devices' })),
          makeSwitch('Enable Exit Plan alerts for ' + p.ticker, 'enabled')),
        row('Target profit ($)', 'targetOn', tpIn),
        row('Stop loss ($)', 'stopOn', stIn),
        row('Leave By date', 'leaveByOn', lbIn)),
      el('div', { class: 'p2-sh-acts' },
        el('button', { type: 'button', class: 'p2-btn-sec', text: 'Cancel', onclick: closeOverlay }),
        el('button', { type: 'button', class: 'p2-btn-pri', text: 'Save Exit Alerts', onclick: function () {
          var tv = String(tpIn.value || '').trim() === '' ? null : Number(tpIn.value);
          var sv = String(stIn.value || '').trim() === '' ? null : Number(stIn.value);
          var lb = String(lbIn.value || '').trim();
          realPos.exitAlerts = {
            enabled: !!ea.enabled,
            targetOn: !!ea.targetOn,
            target: tv != null && isFinite(tv) && tv > 0 ? Math.round(tv * 100) / 100 : null,
            stopOn: !!ea.stopOn,
            stop: sv != null && isFinite(sv) && sv !== 0 ? -Math.abs(Math.round(sv * 100) / 100) : null,
            leaveByOn: !!ea.leaveByOn,
            leaveBy: /^\d{4}-\d{2}-\d{2}$/.test(lb) ? lb : ''
          };
          try {
            localStorage.setItem(SIM_KEY, JSON.stringify(acct));
            if (window.AQAuth && typeof window.AQAuth.simChanged === 'function') window.AQAuth.simChanged(acct, 'alerts');
            if (window.AQAlerts && typeof window.AQAlerts.check === 'function') window.AQAlerts.check(false);
            if (window.AQApp && window.AQApp.toast) window.AQApp.toast('Exit Plan alerts saved for ' + p.ticker + '.');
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
    // Quick Paper Trade sticky bar removed (Joe, Dec 26 2026).
    var old = $('p2StickyBar');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    stickyBar = null;
  }

  /* ---- Enhance #view-sim after AQSim.render() ---- */
  function enhancePractice() {
    if (enhancing) return;
    var view = $('view-sim');
    var root = $('sim');
    if (!view || !root) return;
    enhancing = true;
    try {
      var acct = window.AQSim && window.AQSim.account ? window.AQSim.account() : null;
      var C = window.AQSimCore;
      var td = todayYmd();
      var isMobile = window.innerWidth <= 760;
      var curD = getDensity();

      var mk = (acct && C) ? C.marks(acct, td) : {};
      var sm = (acct && C) ? C.summary(acct, td, mk) : { cash: 100000, positionsValue: 0, equity: 100000, buyingPower: 100000, reserved: 0, dayPL: 0, totalPL: 0, totalPct: 0 };
      var st = (acct && C) ? C.stats(acct) : { closed: 0, winRate: null };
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
            el('div', null, el('div', { class: 'p2-stat-k', text: 'Closed Trades' }), el('div', { class: 'p2-week-v', text: String(fin(st.n) ? st.n : (fin(st.closed) ? st.closed : 0)) })),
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

      // Keep Performance card below Practice Trades
      var perfCard = $('simPerf');
      var simMain = view.querySelector('.sim-main');
      if (perfCard && simMain && perfCard.parentNode !== simMain) simMain.appendChild(perfCard);

      // 2. Trades Header: Density Switcher (Standard 8 / Compact 12 / Ultra 16) + Quick Paper Trade CTA
      var hr = view.querySelector('.sim-trades-hr');
      if (hr) {
        var existingD = hr.querySelector('.p2-density');
        if (existingD) existingD.remove();
        var dDefs = [
          { d: '8', lbl: 'Standard (8)', title: 'Standard Compact — 2×4 (8 per screen)' },
          { d: '12', lbl: 'Compact (12)', title: 'Compact — 3×4 (12 per screen)' },
          { d: '16', lbl: 'Ultra (16)', title: 'Ultra Compact — 4×4 (16 per screen)' }
        ];
        var dWrap = el('div', { class: 'p2-density', role: 'group', 'aria-label': 'Position card density' },
          el('span', { class: 'p2-density-lbl', text: 'View' }),
          dDefs.map(function (item) {
            return el('button', {
              type: 'button',
              class: 'p2-d-btn',
              'data-d': item.d,
              title: item.title,
              'aria-pressed': curD === item.d ? 'true' : 'false',
              text: item.lbl,
              onclick: function () { setDensity(item.d); }
            });
          }));
        hr.insertBefore(dWrap, hr.firstChild);

        var pickBtn = hr.querySelector('#simPickBtn');
        if (pickBtn) pickBtn.remove();
      }

      // 3. Position Cards 2.0 (Mockup 3: Standard Compact 2×4, Compact 3×4, Ultra Compact 4×4 + Mobile stack)
      var posWrap = $('simPositions');
      if (posWrap) posWrap.setAttribute('data-p2-density', curD);
      var histWrap = $('simHistory');
      if (histWrap) histWrap.setAttribute('data-p2-density', curD);

      var marksMap = (acct && C) ? C.marks(acct, td) : {};
      var cards = posWrap ? posWrap.querySelectorAll('article.sim-pos[id^="simpos-"]') : [];
      Array.prototype.forEach.call(cards, function (cardEl) {
        var pid = cardEl.id.replace(/^simpos-/, '');
        var p = (acct && acct.positions || []).filter(function (x) { return x.id === pid; })[0];
        if (!p) return;
        var oldPc = cardEl.querySelector(':scope > .p2-pc');
        if (oldPc) oldPc.remove();

        var m = marksMap[pid] || {};
        var basis = C ? C.costBasis(p) : (fin(p.entryNet) ? p.entryNet : 0);
        var nowVal = fin(m.value) ? m.value : (p.lastValue != null ? p.lastValue : basis);
        var pl = nowVal - basis - (p.commissionPaid || 0) + (p.realized || 0);
        var absB = Math.abs(basis);
        var plPct = absB > 0.005 ? (pl / absB) * 100 : 0;
        var dl = p.expiry && C ? C.daysLeft(p, td) : null;
        var mkMeta = m.mk || p.mk || null;
        var mkState = (mkMeta && mkMeta.state) || 'close';
        var markTxt = markLabelFor(mkState, false);
        var stratLbl = C ? C.labelOf(p.preset) : (p.preset || 'Custom');
        var compName = companyNameFor(p.ticker);
        var an = computePositionAnalytics(p, m, pl, basis, dl);
        var alertOn = !(p.exitAlerts && p.exitAlerts.enabled === false);
        var isUltra = curD === '16';
        var sLine = strikesSummary(p);
        var expLine = (an.contracts ? an.contracts + '× ' : '') + (sLine ? sLine + ' ' : '') +
          (p.expiry ? '· Exp ' + fmtExpTiny(p.expiry) : '') + (dl != null ? ' (' + dl + 'd)' : '');

        var g = an.greeks;
        var be0 = an.breakevens.length ? an.breakevens[0] : null;

        var greeksBar = el('div', { class: 'p2-pc-greeks' },
          el('span', null, el('i', { text: 'Δ' }), ' ', g ? signedNum(g.delta, 2) : '—'),
          el('span', null, el('i', { text: 'Γ' }), ' ', g ? signedNum(g.gamma, 2) : '—'),
          el('span', { class: g && g.theta >= 0 ? 'p2-up' : '' }, el('i', { text: 'Θ' }), ' ', g ? signedNum(g.theta, 2) : '—'),
          el('span', null, el('i', { text: 'V' }), ' ', g ? signedNum(g.vega, 2) : '—'),
          !isUltra ? el('span', null, el('i', { text: 'ρ' }), ' ', g ? signedNum(g.rho, 2) : '—') : null,
          isUltra && be0 != null ? el('span', { class: 'p2-be-chip', text: 'BE ' + be0.toFixed(be0 >= 100 ? 1 : 2) }) : null);

        var pc = el('div', { class: 'p2-pc p2-d-' + curD },
          // Top row: Ticker icon + Ticker/Company + Strategy/Strikes + Glowing P/L badge
          el('div', { class: 'p2-pc-top' },
            el('div', { class: 'p2-pc-id' },
              el('div', { class: 'p2-tk-ico' }, barsBadgeSvg()),
              el('div', { class: 'p2-pc-tkblk' },
                el('div', { class: 'p2-pc-tk', text: p.ticker }),
                !isUltra && compName ? el('div', { class: 'p2-pc-comp', text: compName }) : null)),
            el('div', { class: 'p2-pc-mid' },
              el('div', { class: 'p2-pc-strat', text: stratLbl }),
              el('div', { class: 'p2-pc-legs', text: expLine })),
            el('div', { class: 'p2-pc-plbadge ' + toneClass(pl) },
              el('div', { class: 'p2-pc-plv', text: (pl >= 0 ? '▲ ' : '▼ ') + smoney(pl) }),
              el('div', { class: 'p2-pc-plp', text: spct(plPct) }))),
          // Entry / Now + Mark Badge row
          el('div', { class: 'p2-pc-meta' },
            el('span', { class: 'p2-pc-mitem' }, el('em', { text: 'Entry ' }), el('b', { text: (basis < 0 ? '−' : '') + money(basis) })),
            el('span', { class: 'p2-pc-mitem' }, el('em', { text: 'Now ' }), el('b', { text: (nowVal < 0 ? '−' : '') + money(nowVal) })),
            el('span', { class: 'p2-pc-sp' }),
            el('span', { class: markClass(mkState), title: markTipFor(mkState, mkMeta), text: markTxt }),
            (function () { var sg = signalFor(cardEl); return el('span', { class: signalClass(sg.action), title: sg.why, text: sg.action }); })()),
          // POP % + POMP % + % of Max pills
          el('div', { class: 'p2-pc-pills' },
            el('span', { class: 'p2-pill-tag cyan', text: 'POP ' + (an.pop != null ? Math.round(an.pop) + '%' : '—') }),
            el('span', { class: 'p2-pill-tag violet', text: 'POMP ' + (an.pomp != null ? Math.round(an.pomp) + '%' : '—') }),
            el('span', { class: 'p2-pill-tag gold', text: an.pctOfMax != null ? Math.round(an.pctOfMax) + '%' : '—', title: '% of Max Profit' })),
          // Inline Mini Payoff Curve SVG
          el('div', { class: 'p2-pc-chart' }, buildMiniPayoffSvg(p, basis, an, curD)),
          // Compact Greeks Footer + Quick Actions
          el('div', { class: 'p2-pc-foot' },
            greeksBar,
            el('div', { class: 'p2-pc-acts' },
              el('button', { type: 'button', class: 'p2-ico-btn' + (alertOn ? ' on' : ''), title: 'Alerts', 'aria-label': 'Alerts ' + p.ticker, onclick: function (e) { e.stopPropagation(); openAlertsSheet(p); } }, bellSvg(14)),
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
      if (document.body.getAttribute('data-tab') === 'sim') enhancePractice();
    });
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

/* ---- Practice Challenge badges (Black & Gold), Vault tie-in ---- */
(function () {
  'use strict';
  var KEY = 'apolloqlabs.practiceBadges.v1';
  var BADGES = {
    first: { name: 'First Trade', icon: '\uD83C\uDFC1', how: 'Open your first paper trade.' },
    spread: { name: 'Defined Risk', icon: '\uD83D\uDEE1\uFE0F', how: 'Open a defined-risk spread.' },
    half: { name: 'Profit Taker', icon: '\uD83C\uDFAF', how: 'Close a trade at 50% or more of its max profit.' },
    crush: { name: 'IV Crush Survivor', icon: '\u26A1', how: 'Close a trade with mark IV at least 10 points lower than at entry.' },
    journal: { name: 'Trade Journaler', icon: '\uD83D\uDCD3', how: 'Write a thesis and a lesson learned for a closed trade.' },
    size: { name: 'Disciplined Sizer', icon: '\u2696\uFE0F', how: 'Keep max loss at or under 2% of the account on 5 trades in a row.' }
  };
  var ORDER = ['first', 'spread', 'half', 'crush', 'journal', 'size'];
  var RISK_BADGES = {
    risk_dominator: { name: 'Global Dominator', icon: '\uD83C\uDF0D', how: 'Win your first RISK: Options War Room match.' },
    risk_blitz: { name: 'Blitz General', icon: '\u26A1', how: 'Win RISK: Options War Room in 15 turns or fewer.' },
    risk_hard: { name: 'Hard-Mode Whale', icon: '\uD83D\uDC0B', how: 'Win RISK: Options War Room against Hard AI.' },
    risk_capital: { name: 'Capital Conqueror', icon: '\uD83D\uDC51', how: 'Win a Capital Conquest match in RISK: Options War Room.' }
  };
  var RISK_ORDER = ['risk_dominator', 'risk_blitz', 'risk_hard', 'risk_capital'];
  var MASTER = { name: 'Practice Master', icon: '\uD83C\uDFC6', how: 'Earn all 6 Practice Challenge badges.' };
  var pop = null;
  var syncTimer = null;
  var lastSynced = '';

  function readStore() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { return {}; } }
  function writeStore(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (_) {} }
  function uid() { try { return window.AQAuth && window.AQAuth.uid ? window.AQAuth.uid() : ''; } catch (_) { return ''; } }
  function scope() { return uid() || 'guest'; }

  function challengeList() {
    var C = window.AQSimCore;
    var acct = window.AQSim && window.AQSim.account ? window.AQSim.account() : null;
    if (!C || !C.challenges || !acct) return null;
    try {
      var notesFor = window.AQSim.notesFor || function () { return null; };
      return C.challenges(acct, C.stats(acct), notesFor);
    } catch (_) { return null; }
  }

  function state() {
    var list = challengeList();
    var store = readStore();
    var mine = store[scope()] || { earned: {} };
    var changed = false;
    var items = ORDER.map(function (id) {
      var found = list ? list.filter(function (x) { return x.id === id; })[0] : null;
      var done = found ? !!found.done : !!(mine.earned && mine.earned[id]);
      if (done && !(mine.earned && mine.earned[id])) {
        mine.earned = mine.earned || {};
        mine.earned[id] = new Date().toISOString();
        changed = true;
      }
      return { id: id, done: done || !!(mine.earned && mine.earned[id]), at: mine.earned ? mine.earned[id] : null, meta: BADGES[id] };
    });
    var count = items.filter(function (x) { return x.done; }).length;
    if (count === 6 && !mine.masterAt) { mine.masterAt = new Date().toISOString(); changed = true; }
    if (changed) { store[scope()] = mine; writeStore(store); scheduleSync(mine); }
    var riskItems = RISK_ORDER.map(function (id) {
      var at = mine.earned ? mine.earned[id] : null;
      return { id: id, done: !!at, at: at, meta: RISK_BADGES[id] };
    });
    var riskCount = riskItems.filter(function (x) { return x.done; }).length;
    var warlord = !!(mine.earned && mine.earned.risk_dominator);
    if (riskCount > 0) scheduleSync(mine);
    return { items: items, count: count, master: count === 6, masterAt: mine.masterAt || null, riskItems: riskItems, riskCount: riskCount, warlord: warlord, warlordAt: (mine.earned && mine.earned.risk_dominator) || null };
  }

  function scheduleSync(mine) {
    var u = uid();
    if (!u || !window.AQAuth || !window.AQAuth.fs || typeof window.AQAuth.fs.set !== 'function') return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () {
      var payload = { practiceBadges: { earned: mine.earned || {}, masterAt: mine.masterAt || '', updatedAt: new Date().toISOString() } };
      var sig = u + JSON.stringify(payload.practiceBadges.earned) + payload.practiceBadges.masterAt;
      if (sig === lastSynced) return;
      // Only the signed-in member's own profile doc, only the practiceBadges field.
      window.AQAuth.fs.set('users/' + u, payload, ['practiceBadges']).then(function () { lastSynced = sig; }, function () {});
    }, 800);
  }

  function fmtDay(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function hidePop() { if (pop && pop.parentNode) pop.parentNode.removeChild(pop); pop = null; }
  function showPop(anchor, title, lines) {
    hidePop();
    pop = document.createElement('div');
    pop.className = 'aq-cb-pop';
    pop.setAttribute('role', 'tooltip');
    var b = document.createElement('b'); b.textContent = title; pop.appendChild(b);
    lines.forEach(function (t, i) { var n = document.createElement(i ? 'small' : 'span'); n.textContent = t; pop.appendChild(n); });
    document.body.appendChild(pop);
    var r = anchor.getBoundingClientRect();
    var w = pop.offsetWidth, h = pop.offsetHeight;
    var left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left));
    var top = r.bottom + 6;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
  }
  document.addEventListener('click', function (e) { if (pop && !(e.target.closest && e.target.closest('.aq-cb-badge'))) hidePop(); }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hidePop(); });
  window.addEventListener('scroll', hidePop, true);

  function badgeEl(item, st) {
    var earned = !!item.done;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'aq-cb-badge ' + (earned ? 'is-earned' : 'is-locked');
    b.setAttribute('data-badge', item.id);
    var ic = document.createElement('span'); ic.className = 'aq-cb-ic'; ic.setAttribute('aria-hidden', 'true'); ic.textContent = earned ? item.meta.icon : '\uD83D\uDD12';
    var tx = document.createElement('span'); tx.textContent = item.meta.name;
    b.appendChild(ic); b.appendChild(tx);
    var status = earned ? 'Earned' + (item.at ? ' ' + fmtDay(item.at) : '') : 'Locked';
    b.setAttribute('aria-label', item.meta.name + ' badge. ' + status + '. ' + item.meta.how);
    b.title = item.meta.name + ' \u00b7 ' + status;
    function open(e) {
      if (e) { e.stopPropagation(); e.preventDefault(); }
      showPop(b, item.meta.name + (earned ? ' \u00b7 Earned' : ' \u00b7 Locked'), [item.meta.how, earned ? (item.at ? 'Earned on ' + fmtDay(item.at) : 'Earned') : 'Progress: ' + st.count + ' of 6 badges earned']);
    }
    b.addEventListener('click', open);
    b.addEventListener('mouseenter', function () { showPop(b, item.meta.name + (earned ? ' \u00b7 Earned' : ' \u00b7 Locked'), [item.meta.how, earned ? (item.at ? 'Earned on ' + fmtDay(item.at) : 'Earned') : 'Progress: ' + st.count + ' of 6 badges earned']); });
    b.addEventListener('mouseleave', hidePop);
    return b;
  }

  function masterEl(st) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'aq-cb-badge aq-cb-master ' + (st.master ? 'is-earned' : 'is-locked');
    b.setAttribute('data-badge', 'master');
    b.textContent = (st.master ? MASTER.icon + ' ' : '\uD83D\uDD12 ') + MASTER.name;
    b.title = MASTER.name + ' \u00b7 ' + (st.master ? 'Unlocked' : st.count + '/6');
    b.addEventListener('click', function (e) { e.stopPropagation(); showPop(b, MASTER.name + (st.master ? ' \u00b7 Unlocked' : ' \u00b7 Locked'), [MASTER.how, st.master ? (st.masterAt ? 'Unlocked on ' + fmtDay(st.masterAt) : 'Unlocked') : st.count + '/6 to unlock Practice Master in Vault']); });
    return b;
  }

  function strip(st, withLocked) {
    var s = document.createElement('div');
    s.className = 'aq-cb-strip';
    var k = document.createElement('span'); k.className = 'aq-cb-strip-k'; k.textContent = 'Badges ' + st.count + '/6';
    s.appendChild(k);
    st.items.forEach(function (it) { if (withLocked || it.done) s.appendChild(badgeEl(it, st)); });
    if (st.master || withLocked) s.appendChild(masterEl(st));
    return s;
  }

  function vaultNote(st) {
    var v = document.createElement('div');
    v.className = 'aq-cb-vault' + (st.master ? ' is-unlocked' : '');
    var t = document.createElement('span');
    t.textContent = st.master ? '\uD83C\uDFC6 Practice Master collectible unlocked in your Vault.' : st.count + '/6 to unlock Practice Master in Vault';
    v.appendChild(t);
    var a = document.createElement('a');
    a.href = '#store';
    a.textContent = st.master ? 'View in Vault / Store' : 'See the Vault';
    a.addEventListener('click', function (e) { e.preventDefault(); if (window.AQApp && window.AQApp.showTab) window.AQApp.showTab('store'); try { location.hash = 'store'; } catch (_) {} setTimeout(function () { var tile = document.getElementById('aqPracticeMaster'); if (tile) tile.scrollIntoView({ block: 'center' }); }, 400); });
    v.appendChild(a);
    return v;
  }

  function decorateChallenges(st) {
    var card = document.getElementById('simChallenges');
    if (!card) return;
    var csig = st.count + '|' + st.items.map(function (x) { return x.done ? 1 : 0; }).join('');
    if (card.getAttribute('data-cb-sig') === csig && card.querySelector('.aq-cb-vault')) return;
    card.setAttribute('data-cb-sig', csig);
    var lis = card.querySelectorAll('.sim-checks li');
    var list = challengeList() || [];
    Array.prototype.forEach.call(lis, function (li, i) {
      var old = li.querySelector('.aq-cb-badge'); if (old) old.remove();
      var id = list[i] && list[i].id;
      var item = st.items.filter(function (x) { return x.id === id; })[0];
      if (item) li.appendChild(badgeEl(item, st));
    });
    var oldV = card.querySelector('.aq-cb-vault'); if (oldV) oldV.remove();
    card.appendChild(vaultNote(st));
  }

  function decorateHero(st) {
    var hero = document.querySelector('#simAcct .p2-hero');
    if (!hero) return;
    var old = hero.querySelector('.aq-cb-strip');
    var hsig = st.count + '|' + (st.master ? 1 : 0) + '|' + (st.riskCount || 0);
    if (old && old.getAttribute('data-sig') === hsig) return;
    if (old) old.remove();
    if (!st.count && !st.riskCount) return;
    var hs = strip(st, false); hs.setAttribute('data-sig', hsig);
    hero.appendChild(hs);
  }

  function decorateStats(st) {
    var v = document.getElementById('view-mystats');
    if (!v || (!st.count && !st.riskCount)) return;
    var root = document.getElementById('msRoot') || v;
    var old = root.querySelector(':scope > .aq-cb-strip');
    var ssig = st.count + '|' + (st.master ? 1 : 0) + '|' + (st.riskCount || 0);
    if (old && old.getAttribute('data-sig') === ssig) return;
    if (old) old.remove();
    var bar = root.querySelector('.ms-bar');
    var s = strip(st, false);
    s.setAttribute('data-sig', ssig);
    if (bar && bar.parentNode === root && bar.nextSibling) root.insertBefore(s, bar.nextSibling); else if (bar && bar.parentNode === root) root.appendChild(s); else root.insertBefore(s, root.firstChild);
  }

  function decorateCommunity(st) {
    var spot = document.getElementById('cmSpot-sim');
    if (!spot || (!st.count && !st.riskCount)) return;
    var cards = spot.querySelectorAll('article.cm-card');
    Array.prototype.forEach.call(cards, function (c) {
      var nm = c.querySelector('.cm-name');
      var mine = nm && /\(you\)\s*$/.test(nm.textContent || '');
      var old = c.querySelector('.aq-cb-strip');
      if (!mine) { if (old) old.remove(); return; }
      var msig = st.count + '|' + (st.master ? 1 : 0) + '|' + (st.riskCount || 0);
      if (old && old.getAttribute('data-sig') === msig) return;
      if (old) old.remove();
      var s = strip(st, false);
      s.setAttribute('data-sig', msig);
      s.classList.add('aq-cb-strip-cm');
      var head = c.querySelector('.cm-ch');
      if (head && head.nextSibling) c.insertBefore(s, head.nextSibling); else c.appendChild(s);
    });
  }

  function decorateVault(st) {
    var store = document.getElementById('view-store');
    if (!store) return;
    var tile = document.getElementById('aqPracticeMaster');
    if (!tile) {
      tile = document.createElement('section');
      tile.id = 'aqPracticeMaster';
      var host = null;
      Array.prototype.forEach.call(store.children, function (ch) { if (!host && ch.shadowRoot) host = ch; });
      if (host && host.nextSibling) store.insertBefore(tile, host.nextSibling); else store.appendChild(tile);
    }
    var sig = st.count + '|' + (st.master ? 1 : 0);
    if (tile.getAttribute('data-sig') === sig) return;
    tile.setAttribute('data-sig', sig);
    tile.className = 'aq-pm-tile ' + (st.master ? 'is-unlocked' : 'is-locked');
    tile.innerHTML = '';
    var m = document.createElement('div'); m.className = 'aq-pm-medal'; m.setAttribute('aria-hidden', 'true'); m.textContent = st.master ? MASTER.icon : '\uD83D\uDD12';
    var tx = document.createElement('div'); tx.className = 'aq-pm-tx';
    var b = document.createElement('b'); b.textContent = 'Practice Master Collectible';
    var sp = document.createElement('span');
    sp.textContent = st.master ? 'Unlocked' + (st.masterAt ? ' on ' + fmtDay(st.masterAt) : '') + '. You earned all 6 Practice Challenge badges.' : st.count + '/6 to unlock Practice Master in Vault';
    tx.appendChild(b); tx.appendChild(sp);
    tile.appendChild(m); tile.appendChild(tx);

    var wt = document.getElementById('aqApexWarlord');
    if (!wt) {
      wt = document.createElement('section');
      wt.id = 'aqApexWarlord';
      if (tile.nextSibling) store.insertBefore(wt, tile.nextSibling); else store.appendChild(wt);
    }
    var wsig = (st.warlord ? 1 : 0) + '|' + (st.riskCount || 0);
    if (wt.getAttribute('data-sig') !== wsig) {
      wt.setAttribute('data-sig', wsig);
      wt.className = 'aq-pm-tile ' + (st.warlord ? 'is-unlocked' : 'is-locked');
      wt.innerHTML = '';
      var wm = document.createElement('div'); wm.className = 'aq-pm-medal'; wm.setAttribute('aria-hidden', 'true'); wm.textContent = st.warlord ? '\uD83C\uDFC6' : '\uD83D\uDD12';
      var wtx = document.createElement('div'); wtx.className = 'aq-pm-tx';
      var wb = document.createElement('b'); wb.textContent = 'Apex Warlord Trophy (RISK: Options War Room)';
      var wsp = document.createElement('span');
      wsp.textContent = st.warlord ? ('Unlocked' + (st.warlordAt ? ' on ' + fmtDay(st.warlordAt) : '') + '. ' + (st.riskCount || 1) + '/4 War Room badges earned.') : 'Win your first RISK: Options War Room match to unlock Apex Warlord in Vault.';
      wtx.appendChild(wb); wtx.appendChild(wsp);
      wt.appendChild(wm); wt.appendChild(wtx);
    }
  }

  var queued = false;
  function refresh() {
    queued = false;
    try {
      var st = state();
      decorateChallenges(st);
      decorateHero(st);
      decorateStats(st);
      decorateCommunity(st);
      decorateVault(st);
    } catch (_) {}
  }
  function schedule() { if (queued) return; queued = true; setTimeout(refresh, 120); }
  function boot() {
    schedule();
    if (window.MutationObserver) new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('aq:tabshow', schedule);
  }
  window.AQPracticeBadges = { state: state, refresh: refresh };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
