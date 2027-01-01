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
  var FALLBACK_IVS = { SPY: 18, QQQ: 22, AAPL: 26, NVDA: 48, MSFT: 24, IWM: 23, TSLA: 58, AMD: 45, AMZN: 30, META: 34 };
  var BUILDER_TICKERS = ['SPY', 'QQQ', 'AAPL', 'NVDA', 'MSFT', 'IWM', 'TSLA', 'AMZN'];
  var BUILDER_STRATS = [
    { key: 'long_call', label: 'Long Call', hint: 'Stock goes up' },
    { key: 'long_put', label: 'Long Put', hint: 'Stock goes down' },
    { key: 'bull_call', label: 'Bull Call Spread', hint: 'Moderate up · lower cost' },
    { key: 'bull_put', label: 'Bull Put Spread', hint: 'Stays above target' },
    { key: 'csp', label: 'Cash-Secured Put', hint: 'Income or buy lower' },
    { key: 'covered_call', label: 'Covered Call', hint: 'Income on 100 shares' },
    { key: 'iron_condor', label: 'Iron Condor', hint: 'Stays in a range' }
  ];
  var GUIDE_KEY = 'apolloqlabs.practice2.guideDismissed';
  var p2BuilderState = { ticker: 'SPY', strat: 'long_call', dte: 30, strikeShift: 0, qty: 1, showSignupPrompt: false, lastAction: '' };

  function isGuestUser() {
    try { return !(window.AQAuth && typeof window.AQAuth.isSignedIn === 'function' && window.AQAuth.isSignedIn()); } catch (_) { return true; }
  }
  function openAuthPrompt(mode) {
    try {
      if (window.AQAuth && typeof window.AQAuth.open === 'function') { window.AQAuth.open(mode || 'signup'); return; }
    } catch (_) {}
    var b = $('hdrSignIn') || document.querySelector('[data-auth="signup"], [data-auth="signin"]');
    if (b) b.click();
  }
  function resolveBuilderSpotAndIv(tk) {
    var sym = String(tk || 'SPY').toUpperCase().replace(/[^A-Z0-9.]/g, '').slice(0, 6) || 'SPY';
    var S = null, iv = null, src = 'Practice model';
    try {
      var acct = window.AQSim && window.AQSim.account ? window.AQSim.account() : null;
      if (acct && acct.prices && acct.prices[sym] && fin(Number(acct.prices[sym].price || acct.prices[sym].S))) {
        S = Number(acct.prices[sym].price || acct.prices[sym].S);
        src = acct.prices[sym].source || 'Delayed market';
      }
    } catch (_) {}
    try {
      if (!S && window.AQFlowData && window.AQFlowData.tickers && window.AQFlowData.tickers[sym]) {
        var fd = window.AQFlowData.tickers[sym];
        if (fin(Number(fd.spot || fd.price))) { S = Number(fd.spot || fd.price); src = '15m delayed'; }
        if (fin(Number(fd.iv))) iv = Number(fd.iv);
      }
    } catch (_) {}
    if (!S) S = FALLBACK_PRICES[sym] || 100;
    if (!iv) iv = FALLBACK_IVS[sym] || 28;
    return { ticker: sym, S: Math.round(S * 100) / 100, iv: Math.max(8, Math.min(180, iv)), source: src };
  }
  function roundOptStrike(px) {
    if (px >= 200) return Math.round(px / 5) * 5;
    if (px >= 50) return Math.round(px);
    return Math.round(px * 2) / 2;
  }
  function bsPrem(type, S, K, dte, rPct, ivPct) {
    var M = window.OptMath;
    var T = Math.max(1, dte) / 365;
    var r = (rPct || 4.5) / 100;
    var vol = Math.max(5, ivPct || 25) / 100;
    if (M && typeof M.bs === 'function') {
      var res = M.bs(type, S, K, T, r, vol);
      if (res && fin(res.price) && res.price > 0) return Math.max(0.05, Math.round(res.price * 100) / 100);
    }
    var intr = type === 'call' ? Math.max(0, S - K) : Math.max(0, K - S);
    var tv = S * vol * Math.sqrt(T) * 0.4;
    return Math.max(0.05, Math.round((intr + tv) * 100) / 100);
  }
  function buildBuilderOrder(st) {
    var info = resolveBuilderSpotAndIv(st.ticker);
    var S = info.S, iv = info.iv, dte = Number(st.dte) || 30, rPct = 4.5;
    var qty = Math.max(1, Math.min(10, Math.round(Number(st.qty) || 1)));
    var shift = Number(st.strikeShift) || 0;
    var baseK = roundOptStrike(S * (1 + shift));
    var step = S >= 200 ? 10 : S >= 50 ? 5 : 2;
    var legs = [];
    var stratMeta = BUILDER_STRATS.filter(function (x) { return x.key === st.strat; })[0] || BUILDER_STRATS[0];
    if (st.strat === 'long_call') {
      legs = [{ side: 'buy', type: 'call', strike: baseK, premium: bsPrem('call', S, baseK, dte, rPct, iv), qty: qty }];
    } else if (st.strat === 'long_put') {
      legs = [{ side: 'buy', type: 'put', strike: baseK, premium: bsPrem('put', S, baseK, dte, rPct, iv), qty: qty }];
    } else if (st.strat === 'bull_call') {
      var kHi = roundOptStrike(baseK + step);
      legs = [
        { side: 'buy', type: 'call', strike: baseK, premium: bsPrem('call', S, baseK, dte, rPct, iv), qty: qty },
        { side: 'sell', type: 'call', strike: kHi, premium: bsPrem('call', S, kHi, dte, rPct, iv), qty: qty }
      ];
    } else if (st.strat === 'bull_put') {
      var kShort = roundOptStrike(S * (1 + Math.min(shift, -0.03)));
      var kLong = roundOptStrike(kShort - step);
      legs = [
        { side: 'sell', type: 'put', strike: kShort, premium: bsPrem('put', S, kShort, dte, rPct, iv), qty: qty },
        { side: 'buy', type: 'put', strike: kLong, premium: bsPrem('put', S, kLong, dte, rPct, iv), qty: qty }
      ];
    } else if (st.strat === 'csp') {
      var kCsp = roundOptStrike(S * (1 + Math.min(shift, -0.04)));
      legs = [{ side: 'sell', type: 'put', strike: kCsp, premium: bsPrem('put', S, kCsp, dte, rPct, iv), qty: qty }];
    } else if (st.strat === 'covered_call') {
      var kCc = roundOptStrike(S * (1 + Math.max(shift, 0.04)));
      legs = [
        { side: 'buy', type: 'stock', strike: S, premium: S, qty: qty * 100 },
        { side: 'sell', type: 'call', strike: kCc, premium: bsPrem('call', S, kCc, dte, rPct, iv), qty: qty }
      ];
    } else if (st.strat === 'iron_condor') {
      var pShort = roundOptStrike(S * 0.95), pLong = roundOptStrike(pShort - step);
      var cShort = roundOptStrike(S * 1.05), cLong = roundOptStrike(cShort + step);
      legs = [
        { side: 'buy', type: 'put', strike: pLong, premium: bsPrem('put', S, pLong, dte, rPct, iv), qty: qty },
        { side: 'sell', type: 'put', strike: pShort, premium: bsPrem('put', S, pShort, dte, rPct, iv), qty: qty },
        { side: 'sell', type: 'call', strike: cShort, premium: bsPrem('call', S, cShort, dte, rPct, iv), qty: qty },
        { side: 'buy', type: 'call', strike: cLong, premium: bsPrem('call', S, cLong, dte, rPct, iv), qty: qty }
      ];
    }
    var netDebit = 0;
    legs.forEach(function (L) {
      var mult = L.type === 'stock' ? 1 : 100;
      netDebit += (L.side === 'buy' ? 1 : -1) * L.premium * L.qty * mult;
    });
    netDebit = Math.round(netDebit * 100) / 100;
    var mockPos = {
      ticker: info.ticker, preset: st.strat, name: stratMeta.label, S0: S, iv0: iv, ivMark: iv, r: rPct,
      dteAtOpen: dte, expiry: null, entryNet: netDebit,
      legs: legs.map(function (L) { return { side: L.side, type: L.type, strike: L.strike, qty: L.qty, entry: L.premium, quoted: L.premium }; })
    };
    var mockMark = { S: S, value: -netDebit, state: 'model' };
    var an = computePositionAnalytics(mockPos, mockMark, 0, Math.abs(netDebit) || 1, dte);
    var C = window.AQSimCore;
    var acct = (window.AQSim && window.AQSim.account) ? window.AQSim.account() : null;
    if (!acct && C && C.newAccount) acct = C.newAccount(100000, new Date().toISOString());
    var order = {
      ticker: info.ticker, S: S, iv: iv, r: rPct, dte: dte, preset: st.strat, name: stratMeta.label,
      legs: legs, priceSource: info.source, pop: fin(an.pop) ? (an.pop > 1 ? an.pop / 100 : an.pop) : null
    };
    var pv = (C && C.preview && acct) ? C.preview(acct, order) : null;
    return { info: info, order: order, mockPos: mockPos, an: an, pv: pv, stratMeta: stratMeta };
  }
  function buildBuilderPayoffSvg(mockPos, an) {
    var W = 520, H = 148, padL = 42, padR = 14, padT = 14, padB = 24;
    var rng = payoffRange(mockPos, an);
    var lo = rng.lo, hi = rng.hi, N = 64, pts = [];
    var minY = Infinity, maxY = -Infinity;
    for (var i = 0; i <= N; i++) {
      var px = lo + (hi - lo) * (i / N);
      var y = evalExpirationPayoff(mockPos, px, Math.abs(mockPos.entryNet) || 1);
      pts.push([px, y]);
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    if (minY > 0) minY = -Math.max(50, maxY * 0.25);
    if (maxY < 0) maxY = Math.max(50, Math.abs(minY) * 0.25);
    var spanY = Math.max(1, maxY - minY);
    function sx(px) { return padL + ((px - lo) / Math.max(0.01, hi - lo)) * (W - padL - padR); }
    function sy(v) { return padT + (1 - (v - minY) / spanY) * (H - padT - padB); }
    var zeroY = sy(0);
    var spotX = sx(mockPos.S0);
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'p2-b-svg', role: 'img', 'aria-label': 'Expiration payoff curve for ' + mockPos.ticker });
    svg.appendChild(svgEl('line', { x1: padL, y1: zeroY.toFixed(1), x2: W - padR, y2: zeroY.toFixed(1), stroke: 'rgba(255,255,255,0.22)', 'stroke-dasharray': '4,3', 'stroke-width': '1' }));
    for (var j = 0; j < pts.length - 1; j++) {
      var a = pts[j], b = pts[j + 1];
      var col = (a[1] + b[1]) >= 0 ? '#22c55e' : '#ef4444';
      svg.appendChild(svgEl('line', {
        x1: sx(a[0]).toFixed(1), y1: sy(a[1]).toFixed(1),
        x2: sx(b[0]).toFixed(1), y2: sy(b[1]).toFixed(1),
        stroke: col, 'stroke-width': '2.5', 'stroke-linecap': 'round'
      }));
    }
    svg.appendChild(svgEl('line', { x1: spotX.toFixed(1), y1: padT, x2: spotX.toFixed(1), y2: H - padB, stroke: '#f0b90b', 'stroke-dasharray': '3,3', 'stroke-width': '1.5' }));
    var tNow = svgEl('text', { x: Math.min(W - 62, Math.max(padL + 4, spotX + 4)).toFixed(1), y: padT + 10, fill: '#f0b90b', 'font-size': '10', 'font-weight': '700' });
    tNow.textContent = 'Now $' + mockPos.S0.toFixed(0);
    svg.appendChild(tNow);
    var tLo = svgEl('text', { x: padL, y: H - 6, fill: '#94a3b8', 'font-size': '10' });
    tLo.textContent = '$' + lo.toFixed(0);
    svg.appendChild(tLo);
    var tHi = svgEl('text', { x: (W - padR - 28), y: H - 6, fill: '#94a3b8', 'font-size': '10' });
    tHi.textContent = '$' + hi.toFixed(0);
    svg.appendChild(tHi);
    var tZero = svgEl('text', { x: 4, y: zeroY.toFixed(1), fill: '#94a3b8', 'font-size': '10', 'dominant-baseline': 'middle' });
    tZero.textContent = '$0';
    svg.appendChild(tZero);
    return svg;
  }
  function placeBuilderTrade(st, isModal) {
    var C = window.AQSimCore;
    if (!C || typeof C.open !== 'function') {
      if (window.AQApp && window.AQApp.toast) window.AQApp.toast('Simulator engine is still loading. Try again in a moment.');
      return false;
    }
    var built = buildBuilderOrder(st);
    var nowIso = new Date().toISOString();
    var td = todayYmd();
    var acct = null;
    try { acct = window.AQSim && window.AQSim.account ? window.AQSim.account() : null; } catch (_) {}
    if (!acct) {
      try { var raw = localStorage.getItem(SIM_KEY); acct = raw ? JSON.parse(raw) : null; } catch (_) {}
    }
    if (!acct || !Array.isArray(acct.positions)) acct = C.newAccount(100000, nowIso);
    var res = C.open(acct, built.order, nowIso, td);
    if (!res || !res.ok) {
      var msg = (res && res.errors && res.errors.length) ? res.errors[0] : 'Could not place trade. Check buying power or contracts.';
      if (window.AQApp && window.AQApp.toast) window.AQApp.toast(msg);
      return false;
    }
    try { localStorage.setItem(SIM_KEY, JSON.stringify(acct)); } catch (_) {}
    try { if (window.AQAuth && typeof window.AQAuth.simChanged === 'function') window.AQAuth.simChanged(acct); } catch (_) {}
    if (isGuestUser()) {
      p2BuilderState.showSignupPrompt = true;
      p2BuilderState.lastAction = 'placed';
    }
    if (isModal) closeOverlay();
    try {
      if (window.AQSim && typeof window.AQSim.reload === 'function') window.AQSim.reload();
      if (window.AQSim && typeof window.AQSim.render === 'function') window.AQSim.render();
      if (window.AQSim && typeof window.AQSim.refreshHeader === 'function') window.AQSim.refreshHeader();
    } catch (_) {}
    setTimeout(enhancePractice, 40);
    if (window.AQApp && window.AQApp.toast) window.AQApp.toast('Fake-money trade placed: ' + built.info.ticker + ' ' + built.stratMeta.label);
    return true;
  }
  function buildTradeBuilderNode(isModal) {
    var wrap = el('div', { class: 'p2-builder' + (isModal ? ' p2-builder-modal' : ''), id: isModal ? 'p2BuilderModalBody' : 'p2InlineBuilder' });
    function paint() {
      wrap.innerHTML = '';
      var built = buildBuilderOrder(p2BuilderState);
      var an = built.an, pv = built.pv, info = built.info;
      var popPct = fin(an.pop) ? (an.pop > 1 ? an.pop : an.pop * 100) : null;
      var popTxt = fin(popPct) ? Math.round(popPct) + '%' : '—';
      var maxProfVal = pv && pv.req ? pv.req.maxProfit : an.maxProfit;
      var maxLossVal = pv && pv.req ? pv.req.maxLoss : an.maxLoss;
      var maxProfTxt = (maxProfVal === Infinity || maxProfVal > 1e8 || (p2BuilderState.strat === 'long_call' && maxProfVal == null)) ? 'Unlimited' : (fin(maxProfVal) ? '+' + moneyShort(maxProfVal) : '—');
      var maxLossTxt = (maxLossVal === Infinity || maxLossVal > 1e8) ? 'High' : (fin(maxLossVal) ? '−' + moneyShort(maxLossVal) : '—');
      var costVal = pv ? Math.abs(pv.debit) + (pv.req ? pv.req.reserve : 0) : Math.abs(built.mockPos.entryNet);
      var costLabel = pv && pv.debit < 0 ? 'Credit + Reserve' : 'Estimated Cost';
      var costTxt = fin(costVal) ? moneyCompact(costVal) : '—';
      var canAfford = !pv || pv.ok;

      wrap.appendChild(el('div', { class: 'p2-b-head' },
        el('div', null,
          el('h3', { class: 'p2-b-title', text: isModal ? 'New Fake-Money Trade' : 'Place Your First Fake-Money Trade' }),
          el('p', { class: 'p2-b-sub', text: 'Pick a stock and strategy below to see live payoff and probability before you practice.' })),
        el('span', { class: 'p2-b-spot-pill', text: info.ticker + ' · $' + info.S.toFixed(2) })));

      var tkRow = el('div', { class: 'p2-b-chips', role: 'group', 'aria-label': 'Pick a ticker' });
      BUILDER_TICKERS.forEach(function (tk) {
        tkRow.appendChild(el('button', {
          type: 'button',
          class: 'p2-b-chip' + (p2BuilderState.ticker === tk ? ' on' : ''),
          text: tk,
          onclick: function () { p2BuilderState.ticker = tk; paint(); }
        }));
      });
      var tkInput = el('input', {
        type: 'text', class: 'p2-b-input', value: p2BuilderState.ticker, maxlength: '6',
        placeholder: 'Ticker…', 'aria-label': 'Custom stock ticker'
      });
      tkInput.addEventListener('change', function () {
        var v = String(tkInput.value || '').toUpperCase().replace(/[^A-Z0-9.]/g, '').slice(0, 6);
        if (v) { p2BuilderState.ticker = v; paint(); }
      });
      tkRow.appendChild(tkInput);
      wrap.appendChild(el('div', { class: 'p2-b-step' },
        el('div', { class: 'p2-b-label', text: '1. Pick a stock or ETF' }),
        tkRow));

      var stRow = el('div', { class: 'p2-b-strats', role: 'group', 'aria-label': 'Pick a strategy' });
      BUILDER_STRATS.forEach(function (s) {
        stRow.appendChild(el('button', {
          type: 'button',
          class: 'p2-b-strat' + (p2BuilderState.strat === s.key ? ' on' : ''),
          onclick: function () { p2BuilderState.strat = s.key; paint(); }
        }, el('strong', { text: s.label }), el('span', { text: s.hint })));
      });
      wrap.appendChild(el('div', { class: 'p2-b-step' },
        el('div', { class: 'p2-b-label', text: '2. Pick a strategy' }),
        stRow));

      var expGrp = el('div', { class: 'p2-b-mini-grp' });
      QUICK_EXPS.forEach(function (d) {
        expGrp.appendChild(el('button', {
          type: 'button', class: 'p2-b-mini' + (p2BuilderState.dte === d ? ' on' : ''), text: d + 'd',
          onclick: function () { p2BuilderState.dte = d; paint(); }
        }));
      });
      var strGrp = el('div', { class: 'p2-b-mini-grp' });
      QUICK_STRIKES.forEach(function (sk) {
        strGrp.appendChild(el('button', {
          type: 'button', class: 'p2-b-mini' + (p2BuilderState.strikeShift === sk.k ? ' on' : ''), text: sk.label,
          onclick: function () { p2BuilderState.strikeShift = sk.k; paint(); }
        }));
      });
      var qtyGrp = el('div', { class: 'p2-b-qty' },
        el('button', { type: 'button', class: 'p2-b-qbtn', 'aria-label': 'Decrease contracts', text: '−', onclick: function () { if (p2BuilderState.qty > 1) { p2BuilderState.qty--; paint(); } } }),
        el('span', { class: 'p2-b-qval', text: p2BuilderState.qty + (p2BuilderState.qty === 1 ? ' contract' : ' contracts') }),
        el('button', { type: 'button', class: 'p2-b-qbtn', 'aria-label': 'Increase contracts', text: '+', onclick: function () { if (p2BuilderState.qty < 10) { p2BuilderState.qty++; paint(); } } }));
      wrap.appendChild(el('div', { class: 'p2-b-opts' },
        el('div', null, el('div', { class: 'p2-b-opt-k', text: 'Expiration' }), expGrp),
        el('div', null, el('div', { class: 'p2-b-opt-k', text: 'Strike' }), strGrp),
        el('div', null, el('div', { class: 'p2-b-opt-k', text: 'Size' }), qtyGrp)));

      var beTxt = (an.bes && an.bes.length) ? an.bes.map(function (b) { return '$' + b.toFixed(2); }).join(' / ') : '—';
      wrap.appendChild(el('div', { class: 'p2-b-preview' },
        el('div', { class: 'p2-b-prev-hd' },
          el('span', { text: '3. Live Payoff & Probability' }),
          el('span', { class: 'p2-b-be', text: 'Breakeven: ' + beTxt })),
        buildBuilderPayoffSvg(built.mockPos, an),
        el('div', { class: 'p2-b-metrics' },
          el('div', { class: 'p2-b-m' }, el('span', { text: 'Probability of Profit' }), el('b', { class: 'gold', text: popTxt })),
          el('div', { class: 'p2-b-m' }, el('span', { text: 'Max Profit' }), el('b', { class: 'pos', text: maxProfTxt })),
          el('div', { class: 'p2-b-m' }, el('span', { text: 'Max Loss' }), el('b', { class: 'neg', text: maxLossTxt })),
          el('div', { class: 'p2-b-m' }, el('span', { text: costLabel }), el('b', { text: costTxt })))));

      var errTxt = (!canAfford && pv && pv.errors && pv.errors.length) ? pv.errors[0] : '';
      wrap.appendChild(el('div', { class: 'p2-b-acts' },
        errTxt ? el('div', { class: 'p2-b-err', text: errTxt }) : null,
        el('button', {
          type: 'button',
          class: 'p2-btn-pri p2-b-submit',
          id: isModal ? 'p2ModalPlaceBtn' : 'p2InlinePlaceBtn',
          disabled: !canAfford ? 'disabled' : null,
          text: 'Place Fake-Money Trade (' + info.ticker + ' ' + built.stratMeta.label + ')',
          onclick: function () { placeBuilderTrade(p2BuilderState, isModal); }
        }),
        el('button', {
          type: 'button',
          class: 'p2-b-adv-link',
          text: 'Need custom multi-leg strikes? Open Trade Tab →',
          onclick: function () { if (isModal) closeOverlay(); if (window.AQApp && window.AQApp.showTab) window.AQApp.showTab('dash'); }
        })));
    }
    paint();
    return wrap;
  }
  function openTradeBuilderModal() {
    var content = el('div', null,
      el('div', { class: 'p2-sh-hd' },
        el('h3', { class: 'p2-sh-title', text: 'Build a Fake-Money Trade' }),
        el('button', { type: 'button', class: 'p2-sh-x', 'aria-label': 'Close', text: '×', onclick: closeOverlay })),
      buildTradeBuilderNode(true));
    openSheet(content, false, 'p2-builder-sheet');
  }
  function buildFirstVisitGuide() {
    var dismissed = false;
    try { dismissed = localStorage.getItem(GUIDE_KEY) === '1'; } catch (_) {}
    if (dismissed) return null;
    return el('div', { class: 'p2-guide', id: 'p2FirstGuide', role: 'region', 'aria-label': 'Quick start guide' },
      el('div', { class: 'p2-guide-body' },
        el('strong', { class: 'p2-guide-k', text: 'How Practice works:' }),
        el('span', { class: 'p2-guide-steps', text: '1. Pick a stock  →  2. Pick a strategy  →  3. Check payoff & probability  →  4. Place & track with $100k fake money' })),
      el('button', {
        type: 'button', class: 'p2-guide-ok', id: 'p2GuideDismiss', text: 'Got it',
        onclick: function () {
          try { localStorage.setItem(GUIDE_KEY, '1'); } catch (_) {}
          var g = $('p2FirstGuide');
          if (g) g.remove();
        }
      }));
  }
  function buildSignupNudgeBanner() {
    if (!isGuestUser() || !p2BuilderState.showSignupPrompt) return null;
    var msg = p2BuilderState.lastAction === 'closed'
      ? 'Trade closed! Create a free account to save your realized P/L across devices and join the leaderboard.'
      : 'Nice trade! Create a free account to save your practice portfolio across devices and join the leaderboard.';
    return el('div', { class: 'p2-nudge', id: 'p2SignupNudge', role: 'status' },
      el('div', { class: 'p2-nudge-txt', text: msg }),
      el('div', { class: 'p2-nudge-acts' },
        el('button', { type: 'button', class: 'p2-btn-pri p2-nudge-cta', text: 'Create Free Account', onclick: function () { openAuthPrompt('signup'); } }),
        el('button', { type: 'button', class: 'p2-btn-sec p2-nudge-later', text: 'Maybe later', onclick: function () { p2BuilderState.showSignupPrompt = false; var n = $('p2SignupNudge'); if (n) n.remove(); } })));
  }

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
  function moneyCompact(n) {
    if (!fin(n)) return '—';
    var a = Math.abs(n);
    if (a >= 1000) return (n < 0 ? '−$' : '$') + Math.round(a).toLocaleString('en-US');
    if (a >= 100) return (n < 0 ? '−$' : '$') + Math.round(a);
    return (n < 0 ? '−$' : '$') + a.toFixed(2);
  }
  function smoneyCompact(n) {
    if (!fin(n)) return '—';
    var a = Math.abs(n);
    var s = n >= 0 ? '+' : '−';
    if (a >= 1000) return s + '$' + Math.round(a).toLocaleString('en-US');
    if (a >= 100) return s + '$' + Math.round(a);
    return s + '$' + a.toFixed(2);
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
  function localTradeDay(value) {
    if (!value) return '';
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    var d;
    if (value instanceof Date) d = value;
    else if (typeof value === 'object' && typeof value.toDate === 'function') d = value.toDate();
    else d = new Date(value);
    if (!d || isNaN(d.getTime())) return String(value);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function openedTradeDay(p) {
    return p.openDay ? String(p.openDay).slice(0, 10) : localTradeDay(p.openedAt);
  }
  function closedTradeDay(p) {
    var day = p.closedDay || p.closeDay;
    return day ? String(day).slice(0, 10) : localTradeDay(p.closedAt);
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
    } catch (err) { if (window.console && console.warn) console.warn('AQPractice2 enhance error:', err);}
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
    if (state === 'close') return 'Closing mark';
    if (state === 'old') return 'Stale closing mark';
    if (state === 'live') return 'Live quote';
    if (state === 'unpriced') return 'Last saved mark';
    return 'Current mark';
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
    var S = fin(m && m.S) && m.S > 0 ? m.S : (fin(p.S) && p.S > 0 ? p.S : (fin(p.S0) && p.S0 > 0 ? p.S0 : 0));
    if (!(S > 0) && mLegs.length) {
      var st = mLegs.filter(function (L) { return L.strike > 0; }).map(function (L) { return L.strike; });
      if (st.length) S = st.reduce(function (a, b) { return a + b; }, 0) / st.length;
    }
    var days = dl != null ? Math.max(0.25, dl) : (fin(p.dteAtOpen) && p.dteAtOpen > 0 ? p.dteAtOpen : (fin(p.dte) && p.dte > 0 ? p.dte : 14));
    var r = fin(p.r) ? (p.r > 1 ? p.r / 100 : p.r) : 0.045;
    // Saved simulator IVs are percentages; legacy and live values may be percentages or fractions.
    var markMeta = m && m.mk;
    var volCandidates = [
      [m && m.iv, false], [m && m.ivMark, true], [m && m.ivNow, false],
      [markMeta && markMeta.iv, false], [markMeta && markMeta.ivMark, true],
      [p.ivMark, true], [p.iv0, true], [p.ivAtOpen, true], [p.iv, false],
      [p.closedAt ? p.ivAtClose : null, true]
    ];
    var vol = 0.30;
    for (var vi = 0; vi < volCandidates.length; vi++) {
      var candidate = volCandidates[vi][0];
      if (typeof candidate === 'string' && candidate.trim() !== '') {
        var rawVol = candidate.trim();
        candidate = rawVol.slice(-1) === '%' ? Number(rawVol.slice(0, -1)) / 100 : Number(rawVol);
      }
      if (fin(candidate) && candidate > 0) {
        vol = (volCandidates[vi][1] ? candidate >= 1 : candidate > 1) ? candidate / 100 : candidate;
        break;
      }
    }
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
  function buildMiniPayoffSvg(p, basis, an, density, exitInfo) {
    var isUltra = density === 'ultra' || density === '16';
    var isCompact = density === 'compact' || density === '12';
    // Joe 2026-12-28: graph geometry identical across Standard/Compact/Ultra and Open/Closed/All.
    var w = 340;
    var h = 88;
    var padL = 36;
    var padR = 10;
    var padT = exitInfo ? 19 : 10;
    var padB = 18;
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
    if (exitInfo && fin(exitInfo.pl)) {
      minY = Math.min(minY, exitInfo.pl);
      maxY = Math.max(maxY, exitInfo.pl);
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
    if (!exitInfo && an.S >= rng.lo && an.S <= rng.hi) {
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
        var bw = Math.max(isCompact ? 62 : 68, lblTxt.length * 5.6 + 10);
        var rx = Math.max(padL + 2, Math.min(w - padR - bw - 2, bx - bw / 2));
        var ry = zeroY + 6 + 15 <= h - padB ? zeroY + 6 : Math.max(padT + 2, zeroY - 21);
        if (exitInfo) {
          rx = padL;
          ry = 0.5;
        }
        var bh = exitInfo ? padT - 3 : 15;
        svg.appendChild(svgEl('rect', { class: 'pc-be-label', x: rx.toFixed(1), y: ry.toFixed(1), width: bw, height: bh, rx: 4, fill: 'rgba(12,18,36,0.92)', stroke: 'rgba(240,185,58,0.75)', 'stroke-width': '1' }));
        var bt = svgEl('text', { x: (rx + bw / 2).toFixed(1), y: (ry + bh / 2 + 3.2).toFixed(1), fill: '#fde68a', 'font-size': '9.2', 'font-weight': '700', 'text-anchor': 'middle' });
        bt.textContent = lblTxt;
        svg.appendChild(bt);
      }
    }

    if (exitInfo) {
      var hasExitSpot = fin(exitInfo.S) && exitInfo.S > 0;
      var exitPx = hasExitSpot ? exitInfo.S : an.S;
      var exitY = fin(exitInfo.pl) ? exitInfo.pl : evalExpirationPayoff(p, exitPx, basis);
      if (fin(exitPx) && exitPx > 0) {
        var exX = Math.max(padL + 4, Math.min(w - padR - 4, sx(exitPx)));
        var exY = Math.max(padT + 3, Math.min(h - padB - 3, sy(exitY)));
        var exitText = 'Exit ' + (hasExitSpot ? '$' + exitPx.toFixed(2) : smoneyCompact(exitY));
        var exitGroup = svgEl('g', { class: 'pc-exit-marker' });
        var exitTitle = svgEl('title');
        exitTitle.textContent = exitText + ' · Realized P/L ' + smoney(exitY);
        exitGroup.appendChild(exitTitle);
        exitGroup.appendChild(svgEl('line', { x1: exX.toFixed(1), y1: padT, x2: exX.toFixed(1), y2: h - padB, stroke: '#38bdf8', 'stroke-width': '1.3', 'stroke-dasharray': '3 2' }));
        exitGroup.appendChild(svgEl('circle', { cx: exX.toFixed(1), cy: exY.toFixed(1), r: isUltra ? '3.5' : '4.5', fill: '#38bdf8', stroke: '#070d1f', 'stroke-width': '1.5' }));
        var ew = exitText.length * 5.6 + 10;
        var elx = exX + 7 + ew <= w - padR ? exX + 7 : exX - 7 - ew;
        elx = Math.max(padL, Math.min(w - padR - ew, elx));
        var ely = exY - 19 >= padT ? exY - 19 : Math.min(h - padB - 14, exY + 6);
        ely = Math.max(1, ely);
        if (!isUltra && beList.length) {
          var overlaps = function (x, y) { return x < rx + bw + 2 && x + ew + 2 > rx && y < ry + 16 && y + 15 > ry; };
          if (overlaps(elx, ely)) {
            var options = [
              [elx, ry - 16], [elx, ry + 17],
              [rx - ew - 4, ely], [rx + bw + 4, ely],
              [rx - ew - 4, ry], [rx + bw + 4, ry]
            ];
            for (var oi = 0; oi < options.length; oi++) {
              var ox = options[oi][0], oy = options[oi][1];
              if (ox >= padL && ox + ew <= w - padR && oy >= 1 && oy + 14 <= h - padB && !overlaps(ox, oy)) {
                elx = ox; ely = oy; break;
              }
            }
          }
        }
        elx = w - padR - ew - 2;
        ely = 0.5;
        var eh = padT - 3;
        exitGroup.appendChild(svgEl('rect', { x: elx.toFixed(1), y: ely.toFixed(1), width: ew.toFixed(1), height: eh, rx: '4', fill: 'rgba(8,20,38,0.95)', stroke: '#38bdf8', 'stroke-width': '0.8' }));
        var et = svgEl('text', { x: (elx + ew / 2).toFixed(1), y: (ely + eh / 2 + 3.2).toFixed(1), fill: '#bae6fd', 'font-size': '9', 'font-weight': '700', 'text-anchor': 'middle' });
        et.textContent = exitText;
        exitGroup.appendChild(et);
        svg.appendChild(exitGroup);
        svg.setAttribute('aria-label', 'Payoff curve; ' + exitText);
      }
    }

    // Y-axis & X-axis ticks (Standard & Compact) — prevent $0 label collision
    if (!isUltra) {
      var topY = maxY - yPad, botY = minY + yPad;
      var yTicks = [topY];
      if (Math.abs(sy(0) - sy(topY)) >= 12 && Math.abs(sy(0) - sy(botY)) >= 12) yTicks.push(0);
      if (Math.abs(sy(botY) - sy(topY)) >= 12) yTicks.push(botY);
      yTicks.forEach(function (yv) {
        var ty = Math.max(padT + 6, Math.min(h - padB - 2, sy(yv)));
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
    var w = 520, h = 270, padL = 52, padR = 16, padT = 22, padB = 30;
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
      if (v === 'compact' || v === 'ultra' || v === 'standard') return v;
      if (v === 'comfortable') return 'standard';
      return 'standard';
    } catch (_) { return 'standard'; }
  }
  function setDensity(v) {
    var nv = (v === 'compact' || v === 'ultra') ? v : 'standard';
    try { localStorage.setItem(DENSITY_KEY, nv); } catch (_) {}
    document.querySelectorAll('.pc-cards-grid').forEach(function (g) {
      g.setAttribute('data-pc-view', nv);
    });
    var gw = $('pcGridWrap');
    if (gw) gw.setAttribute('data-pc-view', nv);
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

  function buildProgressRing(pct, labelText, isNeg, customText) {
    var clamped = Math.max(0, Math.min(100, Math.round(Math.abs(pct || 0))));
    var r = 34, circ = 2 * Math.PI * r;
    var offset = circ * (1 - clamped / 100);
    var strokeCol = isNeg ? '#fb7185' : '#4ade80';
    var txt = customText != null ? customText : (pct == null ? '—' : (isNeg ? '−' : '') + clamped + '%');
    var fSize = String(txt).length > 5 ? '13' : '16';
    var t = svgEl('text', { x: '44', y: '49', fill: '#f8fafc', 'font-size': fSize, 'font-weight': '800', 'text-anchor': 'middle' });
    t.textContent = txt;
    return svgEl('svg', { width: '88', height: '88', viewBox: '0 0 88 88', 'aria-label': labelText },
      svgEl('circle', { cx: '44', cy: '44', r: String(r), fill: 'none', stroke: 'rgba(148,163,184,0.16)', 'stroke-width': '8' }),
      svgEl('circle', {
        cx: '44', cy: '44', r: String(r), fill: 'none', stroke: strokeCol, 'stroke-width': '8',
        'stroke-linecap': 'round', 'stroke-dasharray': circ.toFixed(1), 'stroke-dashoffset': offset.toFixed(1),
        transform: 'rotate(-90 44 44)'
      }),
      t);
  }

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
      if (b.closest && (b.closest('.p2-pc') || b.closest('.pc-surface'))) continue;
      if ((b.textContent || '').toLowerCase().indexOf(textMatch) !== -1) {
        b.click();
        return true;
      }
    }
    return false;
  }

  function detailLegPrices(p, m, nowVal, an) {
    var legs = p.legs || [];
    var valid = function (a) { return Array.isArray(a) && a.length === legs.length && a.every(fin); };
    if (m && valid(m.prices)) return m.prices.slice();
    if (m && Array.isArray(m.legs) && m.legs.length === legs.length) {
      var fromLegs = m.legs.map(function (x) { return x && fin(x.mark) ? x.mark : (x && fin(x.price) ? x.price : null); });
      if (valid(fromLegs)) return fromLegs;
    }
    var mult = function (L) { return legSign(L) * (L.type === 'stock' ? 1 : 100) * (Number(L.qty) || 1); };
    var total = function (a) { return legs.reduce(function (sum, L, i) { return sum + mult(L) * a[i]; }, 0); };
    if (valid(p.chainMarks) && (!fin(nowVal) || Math.abs(total(p.chainMarks) - nowVal) < 0.05)) return p.chainMarks.slice();
    if (!fin(nowVal) || !legs.length) return legs.map(function () { return null; });
    if (legs.length === 1) return [nowVal / mult(legs[0])];
    var C = window.AQSimCore, prices = null;
    try { if (C && C.legMarks) prices = C.legMarks(p, an.S, todayYmd()); } catch (_) {}
    if (!valid(prices)) {
      prices = legs.map(function (L) {
        if (L.type === 'stock') return an.S;
        try {
          var v = window.OptMath.bs(L.type, an.S, Number(L.strike), Math.max(0, an.days) / 365, an.r, an.vol).price;
          return fin(v) ? v : null;
        } catch (_) { return null; }
      });
    }
    if (!valid(prices)) return legs.map(function () { return null; });
    prices = prices.slice();
    // Keep the individual legs consistent with the saved aggregate position mark.
    var diff = nowVal - total(prices);
    for (var pass = 0; pass < 3 && Math.abs(diff) > 0.005; pass++) {
      var candidates = [];
      legs.forEach(function (L, i) {
        var change = diff * legSign(L);
        if (prices[i] > 0 || change > 0) candidates.push(i);
      });
      if (!candidates.length) break;
      var weight = candidates.reduce(function (sum, i) { return sum + Math.max(1, Math.abs(prices[i] * mult(legs[i]))); }, 0);
      candidates.forEach(function (i) {
        var w = Math.max(1, Math.abs(prices[i] * mult(legs[i])));
        prices[i] = Math.max(0, prices[i] + (diff * w / weight) / mult(legs[i]));
      });
      diff = nowVal - total(prices);
    }
    return prices;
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
    var mkState = (mkMeta && mkMeta.state) || 'unpriced';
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
    var dateLine = 'Opened ' + fmtDateShort(openedTradeDay(p)) +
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
          el('span', { class: 'p2-pill-tag violet', text: 'POMP ' + (an.pomp != null ? Math.round(an.pomp) + '%' : (!fin(an.maxProfit) ? 'No cap' : '—')) }),
          (function(){ var _iv = fin(p.iv0) ? p.iv0 : (fin(p.ivAtOpen) ? p.ivAtOpen : (fin(p.iv) ? p.iv : (fin(an.iv) ? an.iv * 100 : null))); return _iv != null ? el('span', { class: 'p2-pill-tag gold', text: 'IV ' + Math.round(_iv) + '%' }) : null; })(),
          el('span', { class: 'p2-pill-tag blue', text: 'HOLD' }),
          el('span', { class: markClass(mkState), title: markTipFor(mkState, mkMeta), text: markTxt }))),
      el('div', { class: 'p2-d2-plbox ' + toneClass(pl) },
        el('span', { class: 'p2-d2-plarrow', text: pl >= 0 ? '▲' : '▼' }),
        el('span', { class: 'p2-d2-plval', text: smoney(pl) }),
        el('span', { class: 'p2-d2-plpct', text: spct(plPct) })));

    var delayedNote = mkState === 'delayed' ? el('div', { class: 'p2-delayed-note', text: markTipFor(mkState, mkMeta) }) : null;

    // Row 1: Option Legs Table + 5 KPI Cards
    var detailPrices = detailLegPrices(p, m, nowVal, an);
    var legRows = (p.legs || []).map(function (L, idx) {
      var isSell = legSign(L) < 0;
      var entryPx = fin(L.entry) ? L.entry : (fin(L.quoted) ? L.quoted : null);
      var nowPx = detailPrices[idx];
      var legPl = (fin(entryPx) && fin(nowPx)) ? legSign(L) * (nowPx - entryPx) * (L.type === 'stock' ? 1 : 100) * (Number(L.qty) || 1) : null;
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
        el('b', { class: 'p2-d2-kval p2-cyan', text: an.pctOfMax != null ? Math.round(an.pctOfMax) + '%' : (!fin(an.maxProfit) ? 'No cap' : '—') })));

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
      kvRow('Risk / Reward', an.riskReward === '—' && (p.legs || []).length && (!fin(an.maxProfit) || !fin(an.maxLoss)) ? 'Uncapped' : an.riskReward),
      kvRow('Break-even', beText, 'p2-gold'),
      kvRow('Days to Expiration', dl != null ? String(dl) : '—'),
      kvRow('Contracts', String(an.contracts)),
      kvRow('Underlying Spot', an.S > 0 ? '$' + an.S.toFixed(2) : '—', 'p2-cyan'),
      kvRow('Implied Volatility', fin(an.vol) ? (an.vol * 100).toFixed(1) + '%' : '—'));

    var scenNodes = (an.S > 0) ? [
      { lbl: '−5% Spot ($' + (an.S * 0.95).toFixed(0) + ')', v: evalExpirationPayoff(p, an.S * 0.95, basis) },
      { lbl: 'At Spot ($' + an.S.toFixed(0) + ')', v: evalExpirationPayoff(p, an.S, basis) },
      { lbl: '+5% Spot ($' + (an.S * 1.05).toFixed(0) + ')', v: evalExpirationPayoff(p, an.S * 1.05, basis) }
    ].map(function (sc) {
      return el('div', { class: 'p2-d2-scen' },
        el('span', { text: sc.lbl }),
        el('b', { class: toneClass(sc.v), text: smoney(sc.v) }));
    }) : [];
    var chartCard = el('div', { class: 'p2-d2-card p2-d2-chart' },
      el('div', { class: 'p2-d2-chd' },
        el('span', { text: 'P/L at Expiration' }),
        el('div', { class: 'p2-d2-cleg' },
          el('span', { class: 'p2-d2-clitem solid', text: 'Expiration' + (p.expiry ? ' (' + fmtExpTiny(p.expiry).split(',')[0] + ')' : '') }),
          el('span', { class: 'p2-d2-clitem dashed', text: 'Current' + (dl != null ? ' (' + dl + 'd left)' : '') }))),
      buildDetailPayoffSvg(p, basis, an),
      scenNodes.length ? el('div', { class: 'p2-d2-scens' }, scenNodes) : null);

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
    var ringPct = an.pctOfMax != null ? an.pctOfMax : Math.min(100, Math.abs(plPct));
    var ringLabel = an.pctOfMax != null ? null : ((plPct >= 0 ? '+' : '−') + Math.round(Math.abs(plPct)) + '%');
    var progTitle = an.pctOfMax != null
      ? (pl >= 0 ? 'Profit Captured' : 'Loss Progress')
      : (pl >= 0 ? 'Return on Debit' : 'Drawdown vs Basis');
    var progSub = fin(an.maxProfit) && pl >= 0
      ? smoney(pl) + ' of ' + money(an.maxProfit)
      : (fin(an.maxLoss) && pl < 0 ? smoney(pl) + ' of −' + money(an.maxLoss) : (smoney(pl) + ' vs ' + money(Math.abs(basis)) + (basis < 0 ? ' credit' : ' debit')));
    var progCard = el('div', { class: 'p2-d2-card p2-d2-prog' },
      el('div', { class: 'p2-d2-chd' }, el('span', { text: 'Position Progress' })),
      el('div', { class: 'p2-d2-progbody' },
        buildProgressRing(ringPct, 'Position Progress', pl < 0, ringLabel),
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
          el('b', { text: an.pomp != null ? Math.round(an.pomp) + '%' : (!fin(an.maxProfit) ? 'No cap' : '—') })),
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
        el('button', { type: 'button', class: 'p2-d2-act', onclick: function () { closeOverlay(); openAlertsSheet(p); } },
          bellSvg(16),
          el('span', { text: 'Alerts' })),
        el('button', { type: 'button', class: 'p2-d2-act danger', onclick: function () { closeOverlay(); openCloseSheet(p, pl, cardEl); } },
          iconSvg('M15 9l-6 6m0-6l6 6m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', 18),
          el('span', { text: 'Close' })),
        cardEl && cardEl.querySelector('select[aria-label="Units to close"]') ? el('button', { type: 'button', class: 'p2-d2-act', onclick: function () { closeOverlay(); openPartialCloseSheet(p, cardEl); } },
          iconSvg('M15 9l-6 6m0-6l6 6m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', 18),
          el('span', { text: 'Partial Close' })) : null,
        el('button', { type: 'button', class: 'p2-d2-act', disabled: !hasOpt, onclick: function () { closeOverlay(); clickRealCardBtn(cardEl, 'what if'); } },
          iconSvg('M3 17c3-1 4-8 7-8s3 6 6 6 3-4 5-5', 18),
          el('span', { text: 'What If…' }))));

    var row3 = el('div', { class: 'p2-d2-row3' }, progCard, probCard, nextCard);

    openSheet(el('div', { class: 'p2-d2-wrap' }, topBar, hero, delayedNote, row1, row2, row3), false, 'p2-d2-modal');
  }

  function openPartialCloseSheet(p, cardEl) {
    var original = cardEl && cardEl.querySelector('select[aria-label="Units to close"]');
    if (!original) return;
    var select = el('select', { class: 'inp', 'aria-label': 'Units to close' });
    Array.prototype.forEach.call(original.options, function (o) {
      select.appendChild(el('option', { value: o.value, text: o.textContent }));
    });
    select.value = original.value;
    var content = el('div', null,
      el('div', { class: 'p2-sh-hd' },
        el('h3', { class: 'p2-sh-title', text: 'Partial Close ' + p.ticker }),
        el('button', { type: 'button', class: 'p2-sh-x', 'aria-label': 'Close', text: '×', onclick: closeOverlay })),
      el('div', { class: 'p2-box' },
        el('div', { class: 'p2-lbl', text: 'Close Part of the Position' }),
        select),
      el('div', { class: 'p2-sh-acts' },
        el('button', { type: 'button', class: 'p2-btn-sec', text: 'Cancel', onclick: closeOverlay }),
        el('button', { type: 'button', class: 'p2-btn-pri', text: 'Close Part', onclick: function () {
          var current = document.getElementById('simpos-' + p.id) || cardEl;
          var sel = current.querySelector('select[aria-label="Units to close"]');
          var part = sel && sel.closest('.sim-sub');
          var btn = part && Array.prototype.filter.call(part.querySelectorAll('button'), function (b) { return b.textContent.trim() === 'Close Part'; })[0];
          if (!sel || !btn) return;
          sel.value = select.value;
          closeOverlay();
          btn.click();
        } })));
    openSheet(content, true);
  }

  /* ---- 1-Tap Close Confirmation Sheet ---- */
  function openCloseSheet(p, estPl, cardEl) {
    var C = window.AQSimCore;
    var canPartial = !!(cardEl && cardEl.querySelector('select[aria-label="Units to close"]'));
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
      canPartial ? el('div', { class: 'p2-partial-row' },
        el('button', { type: 'button', class: 'p2-btn-sec', text: 'Partial Close', onclick: function () { closeOverlay(); openPartialCloseSheet(p, cardEl); } })) : null,
      el('div', { class: 'p2-sh-acts' },
        el('button', { type: 'button', class: 'p2-btn-sec', text: 'Cancel', onclick: closeOverlay }),
        el('button', { type: 'button', class: 'p2-btn-pri', text: 'Confirm Close', onclick: function () {
          closeOverlay();
          clickRealCardBtn(cardEl, 'close');
          // Auto-confirm the underlying AQSim Q().ask dialog so 1-tap Confirm Close completes immediately.
          // Observe the dialog because slower screens (such as 4K) can render it after the first few frames.
          var observer = null, timer = null;
          var stop = function () {
            if (observer) observer.disconnect();
            if (timer) clearTimeout(timer);
            observer = null;
          };
          var autoOk = function () {
            var btns = document.querySelectorAll('#aqConfirm button');
            for (var i = 0; i < btns.length; i++) {
              var bt = (btns[i].textContent || '').trim();
              if ((bt === 'Close position' || bt === 'Close Part') && btns[i].offsetParent !== null) {
                stop();
                if (isGuestUser()) { p2BuilderState.showSignupPrompt = true; p2BuilderState.lastAction = 'closed'; }
                btns[i].click();
                return;
              }
            }
          };
          observer = new MutationObserver(autoOk);
          observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'style'] });
          timer = setTimeout(stop, 3000);
          autoOk();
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


  /* ---- Option C Redesign: Helpers ---- */
  var pcCommRequested = false;

  function openMyStats() {
    if (window.AQApp && window.AQApp.showTab) {
      try { location.hash = 'mystats'; } catch (_) {}
      window.AQApp.showTab('mystats');
      if (window.AQData && window.AQData.load) {
        window.AQData.load('mystats').then(function (ok) {
          if (ok && window.AQMyStats && document.body.getAttribute('data-tab') === 'mystats') {
            window.AQMyStats.render();
          }
        });
      }
    }
  }

  function openQuickPanel(key) {
    if (window.AQSimQuick && typeof window.AQSimQuick.open === 'function') {
      window.AQSimQuick.open(key);
      return;
    }
    var map = { core: 'simQCore', chal: 'simQChal', review: 'simQReview' };
    var b = $(map[key]);
    if (b) b.click();
  }

  function openNewPaperTrade() {
    openTradeBuilderModal();
  }

  function openSettingsModal() {
    var setD = $('simSetD');
    if (!setD) return;
    setD.open = true;
    var parent = setD.parentNode;
    var next = setD.nextSibling;
    var box = el('div', { class: 'p2-box' });
    box.appendChild(setD);
    var closeAndRestore = function () {
      if (parent) parent.insertBefore(setD, next || null);
      setD.open = false;
      closeOverlay();
    };
    var content = el('div', null,
      el('div', { class: 'p2-sh-hd' },
        el('h3', { class: 'p2-sh-title', text: 'Practice Account Settings' }),
        el('button', { type: 'button', class: 'p2-sh-x', 'aria-label': 'Close', text: '×', onclick: closeAndRestore })),
      box,
      el('div', { class: 'p2-sh-acts' },
        el('button', { type: 'button', class: 'p2-btn-sec', text: 'Done', onclick: closeAndRestore })));
    openSheet(content, true);
  }

  function switchPracticeSubView(mode) {
    var view = $('view-sim');
    if (!view) return;
    if (mode === 'compare') {
      if (view.classList.contains('pc-mode-comm') || view.classList.contains('cm-on')) {
        var own = $('cmSeg-sim-mine');
        if (own) own.click();
        view.classList.remove('pc-mode-comm', 'cm-on');
        var communitySpot = $('cmSpot-sim');
        if (communitySpot) communitySpot.classList.add('hidden');
      }
      var vc = $('simVCompare');
      if (vc) vc.click();
      view.classList.remove('pc-mode-comm');
      setTimeout(enhancePractice, 30);
      return;
    }
    var vp = $('simVPractice');
    if (vp && view.getAttribute('data-simview') !== 'practice') vp.click();
    if (mode === 'comm') {
      view.classList.add('pc-mode-comm');
      var segComm = $('cmSeg-sim-community') || document.querySelector('#cmBar-sim button:nth-child(2)');
      if (segComm) segComm.click();
      var spot = $('cmSpot-sim');
      if (spot) spot.classList.remove('hidden');
    } else {
      view.classList.remove('pc-mode-comm');
      var segMine = $('cmSeg-sim-mine') || document.querySelector('#cmBar-sim button:nth-child(1)');
      if (segMine) segMine.click();
      var spot2 = $('cmSpot-sim');
      if (spot2) spot2.classList.add('hidden');
    }
    setTimeout(enhancePractice, 30);
  }

  function getActiveTradeFilter() {
    if ($('simTabClosed') && $('simTabClosed').classList.contains('on')) return 'closed';
    if ($('simTabAll') && $('simTabAll').classList.contains('on')) return 'all';
    return 'open';
  }

  function setActiveTradeFilter(f) {
    var id = f === 'closed' ? 'simTabClosed' : f === 'all' ? 'simTabAll' : 'simTabOpen';
    var b = $(id);
    if (b) b.click();
    setTimeout(enhancePractice, 25);
  }

  function calcClosedPerf(acct) {
    var hist = (acct && Array.isArray(acct.history)) ? acct.history : [];
    var closedPL = 0, wins = 0, losses = 0, winSum = 0, lossSum = 0;
    var peak = 0, run = 0, maxDd = 0;
    var sorted = hist.slice().sort(function (a, b) {
      return String(a.closedAt || '').localeCompare(String(b.closedAt || ''));
    });
    sorted.forEach(function (r) {
      var v = fin(r.pnl) ? r.pnl : 0;
      closedPL += v;
      if (v > 0.004) { wins++; winSum += v; }
      else if (v < -0.004) { losses++; lossSum += Math.abs(v); }
      run += v;
      if (run > peak) peak = run;
      if (run - peak < maxDd) maxDd = run - peak;
    });
    var streak = '—';
    if (sorted.length) {
      var lastWin = (sorted[sorted.length - 1].pnl || 0) >= 0;
      var sc = 0;
      for (var i = sorted.length - 1; i >= 0; i--) {
        if (((sorted[i].pnl || 0) >= 0) === lastWin) sc++;
        else break;
      }
      streak = sc + (lastWin ? 'W' : 'L');
    }
    var pf = lossSum > 0.004 ? (winSum / lossSum) : (winSum > 0 ? Infinity : null);
    var exp = hist.length ? (closedPL / hist.length) : null;
    var wr = hist.length ? Math.round((wins / hist.length) * 100) : null;
    return {
      count: hist.length,
      closedPL: closedPL,
      wins: wins,
      losses: losses,
      winRate: wr,
      pf: pf,
      expectancy: exp,
      maxDd: maxDd,
      streak: streak
    };
  }

  function getUserDisplayInfo() {
    var name = 'You';
    var initials = 'YO';
    try {
      var u = window.AQAuth && window.AQAuth.user ? window.AQAuth.user() : null;
      var dn = (u && (u.displayName || u.name)) || '';
      if (dn) {
        name = dn.split(' ')[0] + ' (you)';
        initials = dn.split(/\s+/).map(function (w) { return w[0] || ''; }).join('').toUpperCase().slice(0, 2) || 'YO';
      }
    } catch (_) {}
    return { name: name, initials: initials };
  }

  var pcCommUser = null, pcCommAt = 0;
  function getRealCommunityList() {
    try {
      if (window.AQCommunity && window.AQCommunity._cm) {
        var cm = window.AQCommunity._cm;
        var signed = !!(cm.signedIn && cm.signedIn());
        var who = signed ? ((cm.uid && cm.uid()) || (window.AQAuth && window.AQAuth.uid && window.AQAuth.uid()) || 'member') : '';
        if (who !== pcCommUser) {
          pcCommUser = who;
          pcCommRequested = false;
          pcCommAt = 0;
        }
        var list = cm.list ? cm.list() : [];
        if (signed && cm.load && (!pcCommRequested || (pcCommAt && Date.now() - pcCommAt > 300000))) {
          pcCommRequested = true;
          pcCommAt = Date.now();
          var requestedFor = who;
          Promise.resolve(cm.load()).then(function () {
            if (requestedFor === pcCommUser && document.body.getAttribute('data-tab') === 'sim') setTimeout(enhancePractice, 80);
          }).catch(function () {});
        }
        return Array.isArray(list) ? list.filter(function (t) { return t && !t.hidden && t.source !== 'journal'; }) : [];
      }
    } catch (_) {}
    return [];
  }

  function getUserRank(commList) {
    try {
      var myUid = window.AQAuth && window.AQAuth.uid ? window.AQAuth.uid() : '';
      if (!myUid || !commList.length || !window.AQCommunityCore || !window.AQCommunityCore.leaderboard) return null;
      var lb = window.AQCommunityCore.leaderboard(commList, 'all', new Date().toISOString(), myUid);
      var rows = Array.isArray(lb) ? lb : (lb && Array.isArray(lb.byPnl) ? lb.byPnl : []);
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].uid === myUid) return rows[i].rank || (i + 1);
      }
    } catch (_) {}
    return null;
  }

  function getRealChallenges(acct, st) {
    var C = window.AQSimCore;
    var notesFor = (window.AQSim && window.AQSim.notesFor) ? window.AQSim.notesFor : function () { return {}; };
    var list = [];
    try {
      if (C && C.challenges) {
        list = C.challenges(acct || C.newAccount(100000, new Date().toISOString()), st || { closed: 0 }, notesFor) || [];
      }
    } catch (_) {}
    var labels = {
      first: ['🏁', 'First Trade'],
      spread: ['🛡️', 'Defined Risk'],
      half: ['🎯', '50% Profit'],
      crush: ['⚡', 'IV Crush'],
      journal: ['📓', 'Trade Journal'],
      size: ['⚖️', 'Risk Control']
    };
    return list.map(function (item, idx) {
      var label = labels[item.id] || ['🏆', item.t || ('Challenge ' + (idx + 1))];
      return {
        icon: label[0],
        short: label[1],
        text: item.t || ('Challenge ' + (idx + 1)),
        done: !!item.done
      };
    });
  }

  function posBasis(p) {
    if (!p) return 0;
    if (fin(p.basis)) return p.basis;
    var s = 0;
    (p.legs || []).forEach(function (L) {
      var m = L.type === 'stock' ? 1 : 100;
      s += (L.side === 'buy' ? 1 : -1) * (Number(L.entry) || 0) * m * (Number(L.qty) || 0);
    });
    return s;
  }
  function buildAkiInsight(acct, mk, perf) {
    var C = window.AQSimCore;
    var positions = (acct && acct.positions) ? acct.positions : [];
    if (!positions.length && !perf.count) {
      return '✨ Aki AI: Place your first fake-money trade right here to unlock live payoff tracking and probability analytics.';
    }
    var bestTarget = null;
    var worstDraw = null;
    positions.forEach(function (p) {
      var m = mk[p.id] || { value: 0 };
      var basis = posBasis(p);
      var pl = fin(m.value) ? (m.value - basis) : 0;
      var pctMax = C && C.pctOfMaxProfit ? C.pctOfMaxProfit(p, pl) : null;
      if (fin(pctMax) && pctMax >= 50 && (!bestTarget || pctMax > bestTarget.pct)) {
        bestTarget = { p: p, pl: pl, pct: Math.round(pctMax) };
      }
      if (pl < -150 && (!worstDraw || pl < worstDraw.pl)) {
        worstDraw = { p: p, pl: pl };
      }
    });
    if (bestTarget) {
      var sl = C ? C.labelOf(bestTarget.p.preset) : bestTarget.p.preset;
      return '✨ Aki AI: ' + bestTarget.p.ticker + ' ' + sl + ' at ' + bestTarget.pct + '% max profit — high probability to lock ' + smoney(bestTarget.pl) + '.';
    }
    if (worstDraw) {
      var sl2 = C ? C.labelOf(worstDraw.p.preset) : worstDraw.p.preset;
      return '✨ Aki AI: Review ' + worstDraw.p.ticker + ' ' + sl2 + ' (' + smoney(worstDraw.pl) + ') — check breakeven and position sizing.';
    }
    if (perf.count > 0 && perf.winRate != null) {
      return '✨ Aki AI: ' + perf.winRate + '% win rate across ' + perf.count + ' closed trades (' + smoney(perf.closedPL) + '). Tap to ask Aki about your setups.';
    }
    return '✨ Aki AI: ' + positions.length + ' active practice position' + (positions.length === 1 ? '' : 's') + '. Tap any card for full Greeks & probability analysis.';
  }

  function signalForPosition(an, pl, plPct) {
    // Only show a signal pill when a real condition triggers — never default to HOLD.
    if (fin(an.pctOfMax) && an.pctOfMax >= 50) return { label: '50% TARGET', warn: false };
    if (fin(plPct) && plPct <= -25) return { label: 'REVIEW', warn: true };
    if (fin(an.spot) && an.breakevens && an.breakevens.length) {
      var near = an.breakevens.some(function (be) { return Math.abs(be - an.spot) / Math.max(1, an.spot) < 0.015; });
      if (near && pl < 0) return { label: 'WATCH STRIKE', warn: true };
    }
    return null;
  }

  function formatLegRow(p) {
    var wrap = el('div', { class: 'pc-legs' });
    var legs = Array.isArray(p.legs) ? p.legs : [];
    var expTxt = p.expiry ? (' · Exp ' + fmtExpTiny(p.expiry)) : '';
    legs.slice(0, 2).forEach(function (L) {
      var isBuy = L.side === 'buy';
      var sideTag = el('span', { class: 'pc-leg-side ' + (isBuy ? 'buy' : 'sell'), text: isBuy ? 'BUY' : 'SELL' });
      var desc = L.type === 'stock'
        ? (L.qty + ' sh')
        : (L.qty + '× ' + fmtStrike(L.strike) + (L.type === 'call' ? 'C' : 'P') + expTxt);
      wrap.appendChild(el('span', { class: 'pc-leg' }, sideTag, el('span', { text: desc })));
    });
    if (legs.length > 2) wrap.appendChild(el('span', { text: '+' + (legs.length - 2) + ' more' }));
    return wrap;
  }


  /* ---- Pinned Badges (Displayable on Practice Cards, Community Cards & Profile) ---- */
  var PINNED_KEY = 'apolloqlabs.practice.pinnedBadges.v1';
  var CORE_BADGE_META = [
    { id: 'first', icon: '🎯', name: 'First Trade', reward: 'Bronze Starter Pin' },
    { id: 'defined', icon: '🛡️', name: 'Defined Risk', reward: 'Risk Shield Pin' },
    { id: 'profit50', icon: '💰', name: '50% Profit', reward: 'Profit Discipline Pin' },
    { id: 'ivcrush', icon: '⚡', name: 'IV Crush', reward: 'Volatility Edge Pin' },
    { id: 'journal', icon: '📓', name: 'Trade Journal', reward: 'Analyst Log Pin' },
    { id: 'risk2', icon: '⚖️', name: 'Risk Control', reward: 'Capital Guardian Pin' }
  ];

  function readPinnedBadgeIds() {
    try {
      var raw = localStorage.getItem(PINNED_KEY);
      if (raw) {
        var arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr.slice(0, 3);
      }
    } catch (_) {}
    return null;
  }

  function togglePinnedBadge(id) {
    var cur = readPinnedBadgeIds();
    if (!cur) {
      var acct = window.AQSim && window.AQSim.account ? window.AQSim.account() : null;
      var C = window.AQSimCore;
      var st = (acct && C) ? C.stats(acct) : { closed: 0, winRate: null };
      cur = getDisplayedBadges(acct, st).map(function (b) { return b.id; });
    }
    var idx = cur.indexOf(id);
    if (idx >= 0) cur.splice(idx, 1);
    else {
      if (cur.length >= 3) cur.shift();
      cur.push(id);
    }
    try { localStorage.setItem(PINNED_KEY, JSON.stringify(cur)); } catch (_) {}
    enhancePractice();
    syncProfileBadges();
    syncCommunityBadges();
  }

  function getEarnedBadgesList(acct, st) {
    var chals = getRealChallenges(acct, st);
    var list = chals.map(function (c, i) {
      var meta = CORE_BADGE_META[i] || { id: 'c' + i, icon: c.ico || '🏅', name: c.short, reward: 'Practice Pin' };
      return { id: meta.id, icon: meta.icon, name: meta.name, text: c.text, reward: meta.reward, done: !!c.done, group: 'core' };
    });
    var g = window.AQGrowth;
    var scEarned = !!(g && g.isGrowthBadgeEarned && g.isGrowthBadgeEarned('starter_challenger'));
    var amEarned = !!(g && g.isGrowthBadgeEarned && g.isGrowthBadgeEarned('ambassador'));
    list.push({ id: 'starter_challenger', icon: '🚀', name: 'Starter Challenger', text: 'Finish the 3-step Free Starter Practice Challenge.', reward: 'Starter Emblem', done: scEarned, group: 'growth' });
    list.push({ id: 'ambassador', icon: '🏅', name: 'Ambassador', text: 'Refer a friend who completes their first Practice trade.', reward: 'Community Emblem', done: amEarned, group: 'growth' });
    return list;
  }

  function getDisplayedBadges(acct, st) {
    var all = getEarnedBadgesList(acct, st);
    var earned = all.filter(function (b) { return b.done; });
    var pinned = readPinnedBadgeIds();
    if (pinned) {
      var chosen = earned.filter(function (b) { return pinned.indexOf(b.id) >= 0; });
      if (chosen.length || !pinned.length) return chosen.slice(0, 3);
    }
    return earned.slice(0, 3);
  }

  function computeStarterStatus(acct) {
    var g = window.AQGrowth;
    var gst = (g && typeof g.starterStatus === 'function') ? g.starterStatus() : null;
    var openN = (acct && Array.isArray(acct.positions)) ? acct.positions.length : 0;
    var closedN = (acct && Array.isArray(acct.history)) ? acct.history.length : 0;
    if (gst && (gst.done > 0 || (openN + closedN === 0))) return gst;
    var step1 = (openN + closedN) >= 1;
    var notes = (acct && acct.notes && typeof acct.notes === 'object') ? acct.notes : {};
    var allT = ((acct && acct.positions) || []).concat((acct && acct.history) || []);
    var step2 = allT.some(function (t) {
      if (!t) return false;
      var id = t.id || t.posId;
      var n = id && notes[id];
      return !!(t.note || t.thesis || (t.exitPlan && (t.exitPlan.target || t.exitPlan.stop)) || (n && (n.thesis || n.lesson || n.note)));
    });
    var revCnt = 0;
    try {
      var rv = JSON.parse(localStorage.getItem('apolloqlabs.aiReviews.v1') || '{}');
      revCnt = Number(rv && rv.count) || 0;
    } catch (_) {}
    var step3 = closedN >= 1 && revCnt >= 1;
    var done = (step1 ? 1 : 0) + (step2 ? 1 : 0) + (step3 ? 1 : 0);
    return { step1: step1, step2: step2, step3: step3, done: done, earned: done === 3 || !!(gst && gst.earned) };
  }

  function syncCommunityBadges() {
    var spot = document.getElementById('cmSpot-sim');
    if (!spot) return;
    var acct = window.AQSim && window.AQSim.account ? window.AQSim.account() : null;
    var C = window.AQSimCore;
    var st = (acct && C) ? C.stats(acct) : { closed: 0, winRate: null };
    var disp = getDisplayedBadges(acct, st);
    var myUid = (window.AQAuth && window.AQAuth.uid) ? window.AQAuth.uid() : '';
    var commList = getRealCommunityList();
    var myIds = {};
    commList.forEach(function (t) { if (t && t.id && myUid && t.uid === myUid) myIds[t.id] = true; });
    var cards = spot.querySelectorAll('.cm-card');
    Array.prototype.forEach.call(cards, function (card) {
      if (card.classList.contains('pc-community-card')) return;
      var old = card.querySelector('.cm-pinned-badges');
      if (old) old.remove();
      if (!disp.length) return;
      var cid = card.getAttribute('data-id') || '';
      var nmEl = card.querySelector('.cm-name');
      var nmTxt = nmEl ? (nmEl.textContent || '') : '';
      var isMine = !!(myIds[cid] || /(you)/i.test(nmTxt));
      if (!isMine) return;
      var hdr = card.querySelector('.cm-ch');
      if (!hdr) return;
      var strip = el('span', {
        class: 'pc-badge-strip cm-pinned-badges',
        title: 'Pinned badges: ' + disp.map(function (b) { return b.name; }).join(' · ')
      }, disp.map(function (b) { return el('span', { class: 'pc-b-ico', text: b.icon }); }));
      var stEl = hdr.querySelector('.cm-status');
      if (stEl) hdr.insertBefore(strip, stEl);
      else hdr.appendChild(strip);
    });
  }

  function syncProfileBadges() {
    var prof = document.getElementById('view-profile');
    if (!prof) return;
    var acct = window.AQSim && window.AQSim.account ? window.AQSim.account() : null;
    var C = window.AQSimCore;
    var st = (acct && C) ? C.stats(acct) : { closed: 0, winRate: null };
    var disp = getDisplayedBadges(acct, st);
    var chals = getRealChallenges(acct, st);
    var doneN = chals.filter(function (c) { return c.done; }).length;
    var old = document.getElementById('pcProfBadges');
    if (old) old.remove();
    var anchor = prof.querySelector('.pf-head, .pf-hero, h2, .card') || prof.firstChild;
    if (!anchor) return;
    var strip = el('div', { class: 'pc-prof-badges', id: 'pcProfBadges' },
      el('span', { class: 'pc-pb-lbl', text: 'Displayed Practice Badges' }),
      el('div', { class: 'pc-pb-list' },
        disp.length ? disp.map(function (b) { return el('span', { class: 'pc-pb-pill', title: b.name + ' — ' + b.reward, text: b.icon + ' ' + b.name }); })
          : el('span', { class: 'pc-pb-empty', text: 'Complete Practice Challenges to display badges here' })),
      el('span', { class: 'pc-pb-vault' + (doneN >= 6 ? ' unlocked' : ''), text: doneN >= 6 ? '👑 6/6 Practice Master Unlocked' : ('🏆 Vault ' + doneN + '/6') }));
    if (anchor.nextSibling) anchor.parentNode.insertBefore(strip, anchor.nextSibling);
    else anchor.parentNode.appendChild(strip);
  }

  function openChallengesHub(acct, st, commList, rank, userInfo) {
    var allBadges = getEarnedBadgesList(acct, st);
    var coreBadges = allBadges.filter(function (b) { return b.group === 'core'; });
    var coreDone = coreBadges.filter(function (b) { return b.done; }).length;
    var vaultPct = Math.round((coreDone / 6) * 100);
    var pinnedIds = readPinnedBadgeIds();
    var dispIds = getDisplayedBadges(acct, st).map(function (b) { return b.id; });
    var g = window.AQGrowth;
    var starterSt = computeStarterStatus(acct);
    var perf = calcClosedPerf(acct);
    var isSignedIn = false;
    var myUid = '';
    try {
      myUid = (window.AQAuth && window.AQAuth.uid && window.AQAuth.uid()) || (window.AQCommunity && window.AQCommunity._cm && window.AQCommunity._cm.uid && window.AQCommunity._cm.uid()) || '';
      isSignedIn = !!(myUid || (window.AQCommunity && window.AQCommunity._cm && window.AQCommunity._cm.signedIn && window.AQCommunity._cm.signedIn()));
    } catch (_) {}

    // Build Monthly Practice Leaderboard rows from real Community data + user's own live Practice row
    var lbMap = {};
    var monthAgo = Date.now() - 31 * 86400000;
    var allCommRows = (commList || []).filter(function (t) { return t && !t.hidden; });
    var monthCommRows = allCommRows.filter(function (t) {
      var ts = Date.parse(t.closedAt || t.openedAt || '');
      return !isNaN(ts) ? ts >= monthAgo : true;
    });
    var useCommRows = monthCommRows.length ? monthCommRows : allCommRows;
    var myIcons = getDisplayedBadges(acct, st).map(function (b) { return b.icon; });
    useCommRows.forEach(function (t) {
      var who = (t.name || t.authorName || t.displayName || t.userName || t.handle || '').trim();
      if (!who) return;
      var key = t.uid ? ('u:' + t.uid) : ('n:' + who.toLowerCase());
      var isMeRow = !!(myUid && t.uid === myUid);
      var plv = fin(t.pnl) ? t.pnl : (fin(t.pl) ? t.pl : 0);
      if (!lbMap[key]) lbMap[key] = { name: isMeRow ? (who + ' (You)') : who, pnl: 0, trades: 0, wins: 0, badges: isMeRow ? (myIcons.length ? myIcons : ['🏆']) : ['🎯', '🛡️'], isMe: isMeRow };
      lbMap[key].pnl += plv;
      lbMap[key].trades += 1;
      if (plv > 0) lbMap[key].wins += 1;
    });
    var lbRows = Object.keys(lbMap).map(function (k) { return lbMap[k]; });
    var hasMe = lbRows.some(function (r) { return r.isMe; });
    if (!hasMe) {
      var myName = userInfo.name === 'You' ? 'You (Practice)' : (/(you)/i.test(userInfo.name) ? userInfo.name : userInfo.name + ' (You)');
      lbRows.push({ name: myName, pnl: perf.closedPL || 0, trades: perf.count || 0, wins: perf.wins || 0, badges: myIcons.length ? myIcons : ['🏆'], isMe: true });
    }
    lbRows.sort(function (a, b) { return b.pnl - a.pnl; });

    var badgeCards = allBadges.map(function (b) {
      var isPinned = pinnedIds ? pinnedIds.indexOf(b.id) >= 0 : dispIds.indexOf(b.id) >= 0;
      return el('div', { class: 'pc-chal-badge' + (b.done ? ' earned' : ' locked'), 'data-badge-group': b.group },
        el('div', { class: 'pc-cb-top' },
          el('span', { class: 'pc-cb-ico', text: b.icon }),
          el('div', { class: 'pc-cb-meta' },
            el('b', { text: b.name }),
            el('small', { text: (b.group === 'core' ? 'Core · ' : 'Bonus · ') + b.reward })),
          el('span', { class: 'pc-cb-st ' + (b.done ? 'ok' : 'lock'), text: b.done ? 'EARNED' : 'LOCKED' })),
        el('p', { class: 'pc-cb-desc', text: b.text }),
        b.done ? el('button', {
          type: 'button',
          class: 'pc-cb-pin' + (isPinned ? ' on' : ''),
          text: isPinned ? '★ Displayed on Profile & Cards' : '☆ Pin to Profile & Cards',
          onclick: function () {
            togglePinnedBadge(b.id);
            closeOverlay();
            openChallengesHub(acct, st, commList, rank, userInfo);
          }
        }) : el('span', { class: 'pc-cb-hint', text: 'Complete to unlock badge display' }));
    });

    var fill = el('i');
    fill.style.width = vaultPct + '%';

    var content = el('div', { class: 'pc-chal-hub' },
      el('div', { class: 'p2-sh-hd' },
        el('div', null,
          el('h3', { class: 'p2-sh-title', text: 'Practice Challenges & Badges Vault' }),
          el('div', { class: 'pc-chal-sub', text: 'Earn verifiable badges, display them on your Profile & Community cards, and unlock the 6/6 Practice Master collectible.' })),
        el('button', { type: 'button', class: 'p2-sh-x', 'aria-label': 'Close', text: '×', onclick: closeOverlay })),

      // 6/6 Practice Master Vault Collectible Showcase
      el('div', { class: 'pc-vault-hero' + (coreDone >= 6 ? ' unlocked' : '') },
        el('div', { class: 'pc-vh-left' },
          el('span', { class: 'pc-vh-crest', text: coreDone >= 6 ? '👑' : '🏆' }),
          el('div', null,
            el('div', { class: 'pc-vh-k', text: '6/6 VAULT COLLECTIBLE' }),
            el('b', { class: 'pc-vh-t', text: 'Practice Master Collectible' }),
            el('div', { class: 'pc-vh-d', text: coreDone >= 6 ? 'Unlocked! Gold Practice Master emblem is active on your Profile & Community cards.' : ('Complete all 6 core challenges (' + coreDone + '/6 done) to mint your Gold Practice Master Vault Collectible.') }))),
        el('div', { class: 'pc-vh-right' },
          el('div', { class: 'pc-vh-pct', text: coreDone + '/6 · ' + vaultPct + '%' }),
          el('div', { class: 'pc-prog' }, fill))),

      // Integrated Growth Challenges & Tools (merged — no separate bolted-on card!)
      el('div', { class: 'pc-chal-growth' },
        el('button', { type: 'button', class: 'pc-cg-card teal', onclick: function () { closeOverlay(); if (g && g.openStarterChallenge) g.openStarterChallenge(); } },
          el('span', { class: 'pc-cg-k', text: starterSt.earned ? 'STARTER BADGE EARNED' : ('STARTER · ' + starterSt.done + '/3 STEPS') }),
          el('b', { text: '🎯 Starter Challenge' }),
          el('small', { text: '3 risk-free steps to earn Starter Challenger' })),
        el('button', { type: 'button', class: 'pc-cg-card gold', onclick: function () { closeOverlay(); if (g && g.openDailyMarketChallenge) g.openDailyMarketChallenge(); } },
          el('span', { class: 'pc-cg-k', text: 'LIVE DAILY MOVE · AI COACH' }),
          el('b', { text: '⚡ Daily Market Challenge' }),
          el('small', { text: 'Pick the daily setup and get instant AI coaching' })),
        el('button', { type: 'button', class: 'pc-cg-card blue', onclick: function () { closeOverlay(); if (g && g.openAITradeReview) g.openAITradeReview(); } },
          el('span', { class: 'pc-cg-k', text: 'AI DIAGNOSTICS' }),
          el('b', { text: '✨ AI Trade Review' }),
          el('small', { text: 'Grade closed trades & spot your costliest habit' })),
        el('button', { type: 'button', class: 'pc-cg-card purple', onclick: function () { closeOverlay(); if (g && g.openScorecardModal) g.openScorecardModal(); } },
          el('span', { class: 'pc-cg-k', text: 'SHARE & EARN PRO' }),
          el('b', { text: '🏆 Shareable Scorecard' }),
          el('small', { text: 'Export your Practice stats & referral link' }))),

      // Badge Rewards Grid
      el('div', { class: 'pc-chal-sec-h', text: 'Counts toward Practice Master · ' + coreDone + '/' + coreBadges.length + ' core badges (Pin up to 3 to Profile & Community Cards)' }),
      el('div', { class: 'pc-chal-grid pc-chal-core' }, badgeCards.filter(function (c) { return c.getAttribute('data-badge-group') === 'core'; })),
      el('div', { class: 'pc-chal-bonus-row' },
        el('div', { class: 'pc-chal-bonus-label' },
          el('b', { text: 'Bonus badges · ' + allBadges.filter(function (b) { return b.group !== 'core' && b.done; }).length + '/' + allBadges.filter(function (b) { return b.group !== 'core'; }).length }),
          el('span', { text: 'Can be displayed, but do not count toward the 6 core badges.' })),
        el('div', { class: 'pc-chal-bonus-grid' }, badgeCards.filter(function (c) { return c.getAttribute('data-badge-group') !== 'core'; }))),

      // Monthly Practice Leaderboard
      el('div', { class: 'pc-chal-sec-h', text: 'Monthly Practice Leaderboard' + (lbRows.length > 1 ? (' · ' + lbRows.length + ' Members') : '') }),
      el('div', { class: 'pc-lb-table' },
        lbRows.slice(0, 6).map(function (row, idx) {
          var wr = row.trades ? Math.round((row.wins / row.trades) * 100) + '% win' : 'No closed';
          return el('div', { class: 'pc-lb-row' + (row.isMe ? ' me' : '') },
            el('span', { class: 'pc-lb-rk', text: '#' + (idx + 1) }),
            el('b', { class: 'pc-lb-nm', text: row.name }),
            el('span', { class: 'pc-lb-bdg', text: row.badges.join(' ') }),
            el('span', { class: 'pc-lb-wr', text: row.trades + (row.trades === 1 ? ' trade' : ' trades') + ' · ' + wr }),
            el('span', { class: 'pc-lb-pl ' + toneClass(row.pnl), text: smoney(row.pnl) }));
        }),
        (!isSignedIn && lbRows.length <= 1) ? el('div', { class: 'pc-lb-signedout' },
          el('span', { text: 'Sign in to compare your monthly Practice P/L against the live ApolloQLabs Community leaderboard.' }),
          el('button', { type: 'button', class: 'pc-grow-btn gold', text: 'Sign in to join', onclick: function () {
            closeOverlay();
            if (window.AQAuth && window.AQAuth.open) window.AQAuth.open('signin');
          } })) : null));

    openSheet(content, false, 'p2-d2-modal pc-chal-modal');
  }

  function openClosedPositionDetails(r) {
    var C = window.AQSimCore;
    var stratLbl = C ? C.labelOf(r.preset) : (r.preset || 'Custom');
    var basis = fin(r.basis) ? r.basis : 0;
    var proceeds = fin(r.proceeds) ? r.proceeds : (basis + (r.pnl || 0));
    var pl = fin(r.pnl) ? r.pnl : (proceeds - basis);
    var plPct = Math.abs(basis) > 0.01 ? (pl / Math.abs(basis)) * 100 : 0;
    var ivOpen = fin(r.ivAtOpen) ? r.ivAtOpen : (fin(r.iv0) ? r.iv0 : (fin(r.iv) ? r.iv : null));
    var ivClose = fin(r.ivAtClose) ? r.ivAtClose : null;
    var daysHeld = (r.openedAt && r.closedAt) ? Math.max(0, Math.round((new Date(r.closedAt) - new Date(r.openedAt)) / 86400000)) : null;

    var legRows = (r.legs || []).map(function (L) {
      var isSell = legSign(L) < 0;
      return el('tr', null,
        el('td', null, el('span', { class: 'p2-act-pill ' + (isSell ? 'sell' : 'buy'), text: isSell ? 'SELL' : 'BUY' })),
        el('td', null, String(Number(L.qty) || 1)),
        el('td', null, L.type === 'stock' ? 'Stock' : (L.type === 'put' ? 'Put' : 'Call')),
        el('td', { class: 'p2-td-b', text: L.type === 'stock' ? '—' : fmtStrike(Number(L.strike)) }),
        el('td', null, fmtDateShort(L.expiry || r.expiry)));
    });

    var content = el('div', { class: 'p2-d2-wrap' },
      el('div', { class: 'p2-d2-top' },
        el('div', { class: 'p2-d2-brand' },
          el('span', { class: 'p2-d2-brandname', text: 'APOLLOQLABS' }),
          el('span', { class: 'p2-d2-v2', text: '2.0' }),
          el('span', { class: 'p2-d2-sep', text: '|' }),
          el('span', { class: 'p2-d2-pagetitle', text: 'Closed Trade Details' })),
        el('button', { type: 'button', class: 'p2-sh-x', 'aria-label': 'Close', text: '×', onclick: closeOverlay })),
      el('div', { class: 'p2-d2-hero' },
        el('div', { class: 'p2-d2-herol' },
          el('div', { class: 'p2-tk-ico lg' }, barsBadgeSvg()),
          el('div', null,
            el('div', { class: 'p2-d2-tk', text: r.ticker }),
            el('div', { class: 'p2-d2-comp', text: companyNameFor(r.ticker) || stratLbl }))),
        el('div', { class: 'p2-d2-herom' },
          el('div', { class: 'p2-d2-dates', text: 'Opened ' + fmtDateShort(openedTradeDay(r)) + ' · Closed ' + fmtDateShort(closedTradeDay(r)) + (daysHeld != null ? ' (' + daysHeld + 'd held)' : '') }),
          el('div', { class: 'p2-d2-pills' },
            el('span', { class: 'p2-pill-tag purple', text: stratLbl }),
            el('span', { class: 'p2-pill-tag ' + (pl >= 0 ? 'cyan' : 'blue'), text: pl >= 0 ? 'WIN' : 'LOSS' }),
            ivOpen != null ? el('span', { class: 'p2-pill-tag gold', text: 'IV ' + Math.round(ivOpen) + '%' + (ivClose != null ? ' → ' + Math.round(ivClose) + '%' : '') }) : null)),
        el('div', { class: 'p2-d2-plbox ' + toneClass(pl) },
          el('span', { class: 'p2-d2-plarrow', text: pl >= 0 ? '▲' : '▼' }),
          el('span', { class: 'p2-d2-plval', text: smoney(pl) }),
          el('span', { class: 'p2-d2-plpct', text: spct(plPct) }))),
      el('div', { class: 'p2-d2-row1' },
        el('div', { class: 'p2-d2-card' },
          el('div', { class: 'p2-d2-chd' }, el('span', { text: 'Option Legs' })),
          el('div', { class: 'p2-tbl-wrap' },
            el('table', { class: 'p2-d2-tbl' },
              el('thead', null, el('tr', null, ['ACTION', 'QTY', 'TYPE', 'STRIKE', 'EXPIRATION'].map(function (c) { return el('th', { text: c }); }))),
              el('tbody', null, legRows)))),
        el('div', { class: 'p2-d2-kpis' },
          el('div', { class: 'p2-d2-kpi k-purple' }, el('span', { class: 'p2-d2-klbl', text: 'ENTRY' }), el('b', { class: 'p2-d2-kval', text: money(Math.abs(basis)) + (basis < 0 ? ' cr' : '') })),
          el('div', { class: 'p2-d2-kpi k-blue' }, el('span', { class: 'p2-d2-klbl', text: 'EXIT' }), el('b', { class: 'p2-d2-kval', text: money(Math.abs(proceeds)) + (proceeds < 0 ? ' cr' : '') })),
          el('div', { class: 'p2-d2-kpi ' + (pl >= 0 ? 'k-green' : 'k-red') }, el('span', { class: 'p2-d2-klbl', text: 'REALIZED P/L' }), el('b', { class: 'p2-d2-kval ' + toneClass(pl), text: smoney(pl) })),
          el('div', { class: 'p2-d2-kpi' }, el('span', { class: 'p2-d2-klbl', text: 'HELD' }), el('b', { class: 'p2-d2-kval', text: daysHeld != null ? (daysHeld + ' days') : '—' })))),
      el('div', { class: 'p2-sh-acts' },
        el('button', { type: 'button', class: 'p2-btn-sec', text: '✨ Ask Aki to Review', onclick: function () {
          closeOverlay();
          closedPracticeAkiReview(r, stratLbl, pl);
        } }),
        el('button', { type: 'button', class: 'p2-btn-pri', text: '✨ Open AI Trade Review', onclick: function () {
          closeOverlay();
          if (window.AQGrowth && window.AQGrowth.openAITradeReview) window.AQGrowth.openAITradeReview();
        } })));
    openSheet(content, false, 'p2-d2-modal');
  }

  function showPracticeAkiReview(question, title, lines) {
    if (!window.AQAssist || !window.AQAssist.open) return;
    var log = $('aqaLog');
    if (!log) { if (window.AQAssist.ask) window.AQAssist.ask(question); return; }
    window.AQAssist.open();
    function add(cls, text, parent) {
      var n = document.createElement(cls === 'aqa-msg me' || cls.indexOf('aqa-msg ') === 0 ? 'div' : 'p');
      n.className = cls;
      if (text) n.textContent = text;
      parent.appendChild(n);
      return n;
    }
    var me = add('aqa-msg me', '', log);
    add('', question, me);
    var bot = add('aqa-msg bot pc-aki-review', '', log);
    bot.setAttribute('data-kind', 'answer');
    add('aqa-at', title, bot);
    lines.forEach(function (line) { add('', line, bot); });
    add('aqa-src', 'Your Practice account · Education only, not financial advice.', bot);
    function scrollReview() {
      if (bot.offsetHeight + 8 <= log.clientHeight) log.scrollTop = log.scrollHeight;
      else log.scrollTop += bot.getBoundingClientRect().top - log.getBoundingClientRect().top - 6;
    }
    scrollReview();
    setTimeout(scrollReview, 80);
    setTimeout(scrollReview, 250);
  }
  function closedPracticeAkiReview(r, strat, pl) {
    var basis = Math.abs(fin(r.basis) ? r.basis : 0);
    var pct = basis > 0.005 ? pl / basis * 100 : 0;
    var days = r.openedAt && r.closedAt ? Math.max(0, Math.round((new Date(r.closedAt) - new Date(r.openedAt)) / 86400000)) : null;
    var lines = ['This closed trade finished with a realized P/L of ' + smoney(pl) + ' (' + spct(pct) + ')' + (days != null ? ' after ' + days + (days === 1 ? ' day.' : ' days.') : '.')];
    if (fin(r.ivAtOpen) && fin(r.ivAtClose)) lines.push('Implied volatility: ' + Math.round(r.ivAtOpen) + '% at entry, ' + Math.round(r.ivAtClose) + '% at exit.');
    lines.push(pl >= 0 ? 'Compare this result with your original exit plan and note what worked before repeating the setup.' : 'Compare this loss with the risk you planned before entering, and note what you would change before repeating the setup.');
    showPracticeAkiReview('Review my closed ' + r.ticker + ' ' + strat + ' practice trade (' + smoney(pl) + ', ' + spct(pct) + ').', r.ticker + ' ' + strat + ' review', lines);
  }

  function buildOptionCCardSurface(p, m, cardEl, curD, isFeatured, userInfo, rank, chalDone, chalTotal, dispBadges) {
    var C = window.AQSimCore;
    var td = todayYmd();
    var basis = posBasis(p);
    var nowVal = m && fin(m.value) ? m.value : basis;
    var pl = nowVal - basis - (p.commissionPaid || 0) + (p.realized || 0);
    var denom = Math.abs(basis) > 0.01 ? Math.abs(basis) : 1;
    var plPct = (pl / denom) * 100;
    var dl = p.expiry && C ? C.daysLeft(p, td) : null;
    var an = computePositionAnalytics(p, m, pl, basis, dl);
    var stratName = C ? C.labelOf(p.preset) : (p.preset || 'Custom');
    var sig = signalForPosition(an, pl, plPct);
    var alertOn = !!(window.AQAlerts && window.AQAlerts.list && window.AQAlerts.list().some(function (a) { return a.posId === p.id && a.enabled !== false; }));
    var ivVal = fin(p.iv0) ? p.iv0 : (fin(p.ivAtOpen) ? p.ivAtOpen : (fin(p.iv) ? p.iv : (fin(an.iv) ? an.iv * 100 : null)));

    var dateTxt = ((p.openedAt || p.openDay) ? ('Opened ' + fmtDateShort(openedTradeDay(p))) : '') +
      (p.expiry ? (' · expires ' + fmtExpTiny(p.expiry) + (dl != null ? ' (' + Math.max(0, dl) + 'd left)' : '')) : '');

    var headerRow = el('div', { class: 'pc-ch' },
      el('div', { class: 'pc-ch-l' },
        el('span', { class: 'pc-avatar me', text: userInfo.initials }),
        el('b', { text: userInfo.name }),
        el('span', { class: 'pc-ch-dates', title: dateTxt },
          el('span', { class: 'pc-date-full', text: dateTxt }),
          el('span', { class: 'pc-date-short', text: ((p.openedAt || p.openDay) ? ('Opened ' + fmtExpTiny(openedTradeDay(p)).replace(/, '\d\d$/, '')) : '') + (p.expiry ? (' · expires ' + fmtExpTiny(p.expiry).replace(/, '\d\d$/, '')) : '') }))),
      el('div', { class: 'pc-ch-r' },
        (dispBadges && dispBadges.length) ? el('span', { class: 'pc-badge-strip', title: dispBadges.map(function (b) { return b.name; }).join(' · ') }, dispBadges.map(function (b) { return el('span', { class: 'pc-b-ico', text: b.icon }); })) : null,
        el('span', { class: 'pc-rank-tag' + (rank ? '' : ' unranked'), title: rank ? 'All-time community leaderboard by realized P/L' : 'No rank yet on the community leaderboard', text: rank ? ('Rank #' + rank) : 'Unranked' }),
        el('span', { class: 'pc-trophy-tag', text: '🏆 ' + chalDone + '/' + chalTotal })));

    var tkRow = el('div', { class: 'pc-tk-row' },
      el('div', { class: 'pc-tk-l' },
        el('span', { class: 'pc-ticker', text: p.ticker }),
        el('span', { class: 'pc-strat', text: stratName })),
      el('span', { class: 'pc-pl-pill ' + toneClass(pl), text: smoney(pl) + ' ' + spct(plPct) }));

    var pillsRow = el('div', { class: 'pc-pills-row' },
      el('span', { class: 'pc-tag pop', text: 'POP ' + (an.pop != null ? Math.round(an.pop) + '%' : '—') }),
      el('span', { class: 'pc-tag pomp', text: 'POMP ' + (an.pomp != null ? Math.round(an.pomp) + '%' : (an.maxProfit == null ? 'No cap' : '—')) }),
      ivVal != null ? el('span', { class: 'pc-tag iv', text: 'IV ' + Math.round(ivVal) + '%' }) : null,
      sig ? el('span', { class: 'pc-tag sig' + (sig.warn ? ' warn' : ''), text: sig.label }) : null);

    var isDense = curD === 'compact' || curD === 'ultra';
    var isCompactNums = isDense || (typeof window !== 'undefined' && window.innerWidth && window.innerWidth <= 600);
    var entryStr = isCompactNums ? (moneyCompact(Math.abs(basis)) + (basis < 0 ? ' cr' : '')) : (basis < 0 ? (money(Math.abs(basis)) + ' cr') : money(basis));
    var nowStr = isCompactNums ? (moneyCompact(Math.abs(nowVal)) + (nowVal < 0 ? ' cr' : '')) : (nowVal < 0 ? (money(Math.abs(nowVal)) + ' cr') : money(nowVal));
    var plNumStr = isCompactNums ? smoneyCompact(pl) : smoney(pl);
    var pctMaxStr = an.pctOfMax != null ? (Math.round(an.pctOfMax) + '%') : (!fin(an.maxProfit) ? 'No cap' : '—');

    var numsRow = el('div', { class: 'cm-nums pc-open-nums' },
      el('div', { class: 'cm-num' }, el('span', { class: 'cm-num-k', text: 'Entry' }), el('span', { class: 'cm-num-v', text: entryStr })),
      el('div', { class: 'cm-num' }, el('span', { class: 'cm-num-k', text: 'Now' }), el('span', { class: 'cm-num-v', text: nowStr })),
      el('div', { class: 'cm-num' }, el('span', { class: 'cm-num-k', text: 'P/L' }), el('span', { class: 'cm-num-v ' + toneClass(pl), text: plNumStr })),
      el('div', { class: 'cm-num pc-num-plpct' }, el('span', { class: 'cm-num-k', text: 'P/L %' }), el('span', { class: 'cm-num-v ' + toneClass(plPct), text: spct(plPct) })),
      el('div', { class: 'cm-num' }, el('span', { class: 'cm-num-k pc-max-profit-k', text: isDense ? '% Max' : '% of Max Profit' }), el('span', { class: 'cm-num-v ' + (an.pctOfMax != null ? toneClass(an.pctOfMax) : ''), text: pctMaxStr })));

    var featBoxes = isFeatured ? el('div', { class: 'pc-feat-boxes' },
      el('div', { class: 'pc-feat-box' },
        el('span', { text: 'Breakeven' }),
        el('b', { text: an.breakevens && an.breakevens.length ? ('$' + an.breakevens[0].toFixed(2)) : '—' })),
      el('div', { class: 'pc-feat-box' },
        el('span', { text: 'Max Loss' }),
        el('b', { class: 'neg', text: fin(an.maxLoss) ? ('−' + money(an.maxLoss)) : 'Uncapped' })),
      el('div', { class: 'pc-feat-box' },
        el('span', { text: 'Max Profit' }),
        el('b', { class: 'pos', text: fin(an.maxProfit) ? money(an.maxProfit) : 'Uncapped' }))) : null;

    var payoffSvg = buildMiniPayoffSvg(p, basis, an, curD, p._pcExit || null);
    var payoffBox = el('div', { class: 'cm-payoff' }, payoffSvg);
    // Ultra charts are very short: put the exit label beside the curve instead of over it.
    if (p._pcExit && (curD === 'ultra' || curD === '16')) {
      var exitLabel = payoffSvg.querySelector('.pc-exit-marker text');
      if (exitLabel) {
        var exitRect = payoffSvg.querySelector('.pc-exit-marker rect');
        payoffBox.classList.add('pc-payoff-side-exit');
        payoffBox.appendChild(el('span', { class: 'pc-exit-side', text: exitLabel.textContent }));
        exitLabel.remove();
        if (exitRect) exitRect.remove();
      }
    }

    var g = an.greeks || {};
    var greeksStr = (fin(g.delta) ? ('Δ ' + signedNum(g.delta, 2)) : 'Δ —') + ' ' +
      (fin(g.gamma) ? ('Γ ' + signedNum(g.gamma, 2)) : '') + ' ' +
      (fin(g.theta) ? ('Θ ' + signedNum(g.theta, 2)) : '') + ' ' +
      (fin(g.vega) ? ('ν ' + signedNum(g.vega, 1)) : '');

    var foot = el('div', { class: 'cm-foot' },
      el('span', { class: 'pc-greeks', text: greeksStr.trim() }),
      el('div', { class: 'p2-pc-acts' },
        el('button', { type: 'button', class: 'pc-act-btn bell' + (alertOn ? ' on' : ''), title: 'Alerts', 'aria-label': 'Alerts ' + p.ticker, onclick: function (e) { e.stopPropagation(); openAlertsSheet(p); } }, bellSvg(13)),
        el('button', { type: 'button', class: 'pc-act-btn aki', title: 'Ask Aki about ' + p.ticker, onclick: function (e) {
          e.stopPropagation();
          var reviewLines = ['This open position has a P/L of ' + smoney(pl) + ' (' + spct(plPct) + ').'];
          var levels = [];
          if (an.breakevens && an.breakevens.length) levels.push('Breakeven: ' + an.breakevens.map(function (v) { return '$' + v.toFixed(2); }).join(', '));
          if (an.S > 0) levels.push('Underlying: $' + an.S.toFixed(2));
          if (dl != null) levels.push(Math.max(0, dl) + ' days to expiration');
          if (levels.length) reviewLines.push(levels.join(' · '));
          reviewLines.push('Max profit: ' + (fin(an.maxProfit) ? money(an.maxProfit) : 'Unlimited') + ' · Max loss: ' + (fin(an.maxLoss) ? money(an.maxLoss) : 'Uncapped') + (an.pop != null ? ' · Probability of profit: ' + Math.round(an.pop) + '%' : '') + '.');
          reviewLines.push(pl < 0 ? 'Check whether the original reason for the trade still holds and compare the loss with your planned risk.' : 'Compare the current result with your exit plan. Use Alerts to watch for a target profit, a loss limit, or the date you plan to leave.');
          showPracticeAkiReview('Review my ' + p.ticker + ' ' + stratName + ' practice position (P/L ' + smoney(pl) + ', POP ' + (an.pop != null ? Math.round(an.pop) + '%' : 'N/A') + ').', p.ticker + ' ' + stratName + ' review', reviewLines);
        } }, '✨ Aki'),
        el('button', { type: 'button', class: 'pc-act-btn sim-detbtn', text: 'Details', onclick: function (e) {
          e.stopPropagation();
          openPositionDetails(p, m, cardEl);
        } }),
        el('button', { type: 'button', class: 'pc-act-btn close-btn', text: 'Close', onclick: function (e) {
          e.stopPropagation();
          openCloseSheet(p, pl, cardEl);
        } })));

    var surface = el('div', { class: 'pc-surface' }, headerRow, tkRow, pillsRow);
    if (isFeatured) {
      var be0 = an.breakevens && an.breakevens.length ? an.breakevens[0] : null;
      var distBe = (an.S > 0 && be0 > 0) ? (((an.S - be0) / be0) * 100) : null;
      var featMeta = el('div', { class: 'pc-feat-meta' },
        el('div', { class: 'pc-fm-item' }, el('span', { text: 'Spot' }), el('b', { text: an.S > 0 ? ('$' + an.S.toFixed(2)) : '—' })),
        el('div', { class: 'pc-fm-item' }, el('span', { text: 'vs Breakeven' }), el('b', { class: distBe != null ? toneClass(distBe) : '', text: distBe != null ? spct(distBe) : '—' })),
        el('div', { class: 'pc-fm-item' }, el('span', { text: 'Time Left' }), el('b', { text: dl != null ? (Math.max(0, dl) + 'd') : '—' })),
        el('div', { class: 'pc-fm-item' }, el('span', { text: 'Daily Θ' }), el('b', { class: fin(g.theta) ? toneClass(g.theta) : '', text: fin(g.theta) ? smoney(g.theta) : '—' })));
      surface.appendChild(el('div', { class: 'pc-feat-left' }, formatLegRow(p), numsRow, featBoxes, featMeta));
      surface.appendChild(payoffBox);
    } else {
      surface.appendChild(formatLegRow(p));
      surface.appendChild(numsRow);
      surface.appendChild(payoffBox);
    }
    surface.appendChild(foot);
    addPhoneActionMenu(surface, p.ticker);
    return surface;
  }

  function closePhoneActionMenu() {
    var menu = $('pcActionMenu');
    if (menu) {
      var owner = menu._owner;
      if (owner) owner.setAttribute('aria-expanded', 'false');
      menu.remove();
    }
  }

  function addPhoneActionMenu(surface, ticker) {
    var acts = surface.querySelector('.p2-pc-acts');
    if (!acts || acts.querySelector('.pc-menu-btn')) return;
    var btn = el('button', {
      type: 'button', class: 'pc-menu-btn', text: 'Actions ▾',
      'aria-label': 'Actions for ' + ticker, 'aria-haspopup': 'menu', 'aria-expanded': 'false',
      onclick: function (e) {
        e.stopPropagation();
        e.preventDefault();
        var existing = $('pcActionMenu');
        if (existing && existing._owner === btn) { closePhoneActionMenu(); return; }
        closePhoneActionMenu();
        var menu = el('div', { id: 'pcActionMenu', class: 'pc-action-menu', role: 'menu', 'aria-label': 'Actions for ' + ticker });
        menu._owner = btn;
        Array.prototype.forEach.call(acts.querySelectorAll('button'), function (b) {
          if (b === btn) return;
          var label = b.classList.contains('bell') ? 'Alerts' : b.textContent.trim();
          menu.appendChild(el('button', { type: 'button', role: 'menuitem', class: b.classList.contains('close-btn') ? 'close-btn' : '', text: label, onclick: function (ev) {
            ev.stopPropagation();
            closePhoneActionMenu();
            b.click();
          } }));
        });
        document.body.appendChild(menu);
        btn.setAttribute('aria-expanded', 'true');
        menu._place = function () {
          var r = btn.getBoundingClientRect();
          var mw = menu.offsetWidth, mh = menu.offsetHeight;
          var left = Math.max(8, Math.min(window.innerWidth - mw - 8, r.right - mw));
          var top = r.bottom + 4;
          if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 4);
          menu.style.left = left + 'px';
          menu.style.top = top + 'px';
        };
        menu._place();
      }
    });
    acts.appendChild(btn);
  }
  document.addEventListener('click', function (e) {
    var menu = $('pcActionMenu');
    if (menu && !menu.contains(e.target) && e.target !== menu._owner && !(menu._owner && menu._owner.contains(e.target))) closePhoneActionMenu();
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePhoneActionMenu(); });
  window.addEventListener('scroll', function (e) {
    var menu = $('pcActionMenu');
    if (menu && !menu.contains(e.target)) {
      // Scrolling a card into view can finish after the menu opens; keep the menu attached to its card.
      var owner = menu._owner;
      var r = owner && owner.isConnected ? owner.getBoundingClientRect() : null;
      if (r && r.width > 0 && r.bottom > 0 && r.top < window.innerHeight && menu._place) menu._place();
      else closePhoneActionMenu();
    }
  }, true);
  window.addEventListener('resize', closePhoneActionMenu);

  function estimateClosedMaxProfit(r, basis) {
    if (fin(r.maxProfit) && r.maxProfit > 0) return r.maxProfit;
    var pr = String(r.preset || '').toLowerCase();
    if (pr === 'long_call' || pr === 'long_put' || pr === 'straddle' || pr === 'strangle') return null;
    if (basis < -0.01) return Math.abs(basis);
    var legs = Array.isArray(r.legs) ? r.legs : [];
    if (legs.length === 2 && legs[0].type === legs[1].type && legs[0].side !== legs[1].side) {
      var w = Math.abs((Number(legs[0].strike) || 0) - (Number(legs[1].strike) || 0));
      var q = Math.min(Number(legs[0].qty) || 1, Number(legs[1].qty) || 1);
      var mp = w * 100 * q - Math.max(0, basis);
      if (mp > 0) return mp;
    }
    return null;
  }

  function buildClosedOutcomeSvg(pl, plPct, entryStr, exitStr, curD) {
    var w = 340, h = 88; // same graph geometry as open cards, every density
    var padL = 14, padR = 14, padT = 12, padB = 14;
    var iw = w - padL - padR, ih = h - padT - padB;
    var isWin = pl >= 0;
    var stroke = isWin ? '#4ade80' : '#fb7185';
    var uid = 'p2c' + Math.random().toString(36).slice(2, 7);
    var mag = Math.min(1, Math.max(0.22, Math.abs(plPct) / 100));
    var y0 = isWin ? (padT + ih * 0.72) : (padT + ih * 0.28);
    var yEnd = isWin ? (y0 - ih * 0.62 * mag) : (y0 + ih * 0.62 * mag);
    var x0 = padL, x1 = padL + iw * 0.35, x2 = padL + iw * 0.68, x3 = w - padR;
    var y1 = y0 + (yEnd - y0) * 0.28;
    var y2 = y0 + (yEnd - y0) * 0.74;
    var dLine = 'M' + x0.toFixed(1) + ',' + y0.toFixed(1) +
      ' C' + x1.toFixed(1) + ',' + y1.toFixed(1) + ' ' + x2.toFixed(1) + ',' + y2.toFixed(1) + ' ' + x3.toFixed(1) + ',' + yEnd.toFixed(1);
    var dArea = dLine + ' L' + x3.toFixed(1) + ',' + y0.toFixed(1) + ' L' + x0.toFixed(1) + ',' + y0.toFixed(1) + ' Z';
    var svg = svgEl('svg', { class: 'pc-cv-svg', viewBox: '0 0 ' + w + ' ' + h, preserveAspectRatio: 'none', 'aria-label': 'Closed trade outcome chart' });
    svg.appendChild(svgEl('defs', null,
      svgEl('linearGradient', { id: uid, x1: '0', y1: '0', x2: '0', y2: '1' },
        svgEl('stop', { offset: '0%', 'stop-color': stroke, 'stop-opacity': isWin ? '0.35' : '0.06' }),
        svgEl('stop', { offset: '100%', 'stop-color': stroke, 'stop-opacity': isWin ? '0.03' : '0.35' }))));
    svg.appendChild(svgEl('line', { x1: x0, y1: y0.toFixed(1), x2: x3, y2: y0.toFixed(1), stroke: 'rgba(148,163,184,0.3)', 'stroke-width': '1', 'stroke-dasharray': '3 3' }));
    svg.appendChild(svgEl('path', { d: dArea, fill: 'url(#' + uid + ')' }));
    svg.appendChild(svgEl('path', { d: dLine, fill: 'none', stroke: stroke, 'stroke-width': '2.2', 'stroke-linecap': 'round' }));
    svg.appendChild(svgEl('circle', { cx: x0.toFixed(1), cy: y0.toFixed(1), r: '3', fill: '#94a3b8' }));
    svg.appendChild(svgEl('circle', { cx: x3.toFixed(1), cy: yEnd.toFixed(1), r: '3.6', fill: stroke, stroke: '#081020', 'stroke-width': '1.2' }));
    if (curD !== 'ultra') {
      var lbl0 = svgEl('text', { x: (x0 + 4).toFixed(1), y: (h - 2).toFixed(1), fill: '#94a3b8', 'font-size': '9', 'font-weight': '600' });
      lbl0.textContent = 'Entry ' + entryStr;
      var lbl1 = svgEl('text', { x: (x3 - 2).toFixed(1), y: (h - 2).toFixed(1), fill: stroke, 'font-size': '9', 'font-weight': '700', 'text-anchor': 'end' });
      lbl1.textContent = 'Exit ' + exitStr;
      svg.appendChild(lbl0);
      svg.appendChild(lbl1);
    }
    return svg;
  }

  function setCardText(node, text) { if (node) node.textContent = text; }

  function dayDistance(a, b) {
    var x = Date.parse(String(a || '').slice(0, 10) + 'T12:00:00Z');
    var y = Date.parse(String(b || '').slice(0, 10) + 'T12:00:00Z');
    return isFinite(x) && isFinite(y) ? Math.round((y - x) / 86400000) : null;
  }

  function storedPop(r) {
    if (!r) return null;
    var v = fin(r.pop0) ? r.pop0 : (fin(r.pop) ? r.pop : null);
    if (v == null || v < 0) return null;
    return Math.max(0, Math.min(100, v <= 1 ? v * 100 : v));
  }

  function entryAnalytics(p, basis, pl, S0, iv, days) {
    var q = Object.assign({}, p, { S: S0, S0: S0, ivMark: iv, iv0: iv, ivAtOpen: iv, iv: iv });
    return computePositionAnalytics(q, { S: S0 }, pl, basis, days != null && days > 0 ? days : 1);
  }

  // Older closed records omit expiration but retain the position's vega at entry.
  var pcClosedDaysCache = typeof WeakMap === 'function' ? new WeakMap() : null;
  function closedEntryDays(r, p, iv) {
    if (pcClosedDaysCache && pcClosedDaysCache.has(r)) return pcClosedDaysCache.get(r);
    var result = null;
    try {
      var shared = window.AQCommunity && window.AQCommunity._cm && window.AQCommunity._cm.list ? window.AQCommunity._cm.list() : [];
      var me = window.AQCommunity && window.AQCommunity._cm && window.AQCommunity._cm.uid ? window.AQCommunity._cm.uid() : '';
      (shared || []).forEach(function (t) {
        if (me && t.uid === me && t.posId === r.posId) {
          var exp = '';
          (t.legs || []).forEach(function (L) { if (L.expiry && L.expiry > exp) exp = L.expiry; });
          if (exp) result = dayDistance(openedTradeDay(r), exp);
        }
      });
    } catch (_) {}
    var M = window.OptMath;
    if (result == null && M && M.greeks && fin(r.vega0) && Math.abs(r.vega0) >= 0.01 && fin(r.S0) && r.S0 > 0 && fin(iv) && iv > 0) {
      try {
        var legs = toOptMathLegs(p);
        var vol = iv >= 1 ? iv / 100 : iv;
        var rate = fin(r.r) ? (r.r > 1 ? r.r / 100 : r.r) : 0.045;
        var best = Infinity;
        for (var d = 1; d <= 1095; d++) {
          var g = M.greeks(legs, r.S0, d, rate, vol);
          var v = g && g.total ? g.total.vega : null;
          if (!fin(v)) continue;
          var err = Math.abs(v - r.vega0);
          if (err < best) { best = err; result = d; }
        }
        if (best > Math.max(0.02, Math.abs(r.vega0) * 0.03)) result = null;
      } catch (_) { result = null; }
    }
    if (pcClosedDaysCache) pcClosedDaysCache.set(r, result);
    return result;
  }

  function buildClosedCard(r, userInfo, rank, chalDone, chalTotal, curD, dispBadges, isFeatured) {
    var C = window.AQSimCore;
    var stratName = C ? C.labelOf(r.preset) : (r.preset || 'Custom');
    var basis = fin(r.basis) ? r.basis : 0;
    var proceeds = fin(r.proceeds) ? r.proceeds : (basis + (r.pnl || 0));
    var pl = fin(r.pnl) ? r.pnl : (proceeds - basis);
    var ivVal = fin(r.ivAtOpen) ? r.ivAtOpen : (fin(r.iv0) ? r.iv0 : (fin(r.iv) ? r.iv : null));
    var daysHeld = (r.openedAt && r.closedAt) ? Math.max(0, Math.round((new Date(r.closedAt) - new Date(r.openedAt)) / 86400000)) : null;
    var expiry = r.expiry || '';
    (r.legs || []).forEach(function (L) { if (!expiry && L.expiry) expiry = L.expiry; });
    var exitS = fin(r.S) && r.S > 0 ? r.S : (fin(r.S1) && r.S1 > 0 ? r.S1 : null);
    var p = Object.assign({}, r, {
      id: r.posId || r.id || '', basis: basis, commissionPaid: 0, realized: 0,
      expiry: expiry, iv0: ivVal, ivMark: ivVal,
      S: exitS || r.S0 || 0,
      _pcExit: { S: exitS, pl: pl }
    });
    var card = el('div', { class: 'pc-card cm-card pc-closed-card closed-card' + (isFeatured ? ' pc-featured' : ''), onclick: function (e) {
      if (e.target.closest && e.target.closest('button, a')) return;
      openClosedPositionDetails(r);
    } });
    var surface = buildOptionCCardSurface(p, { value: basis + pl, S: p.S }, card, curD, !!isFeatured, userInfo, rank, chalDone, chalTotal, dispBadges);
    var nums = surface.querySelector('.pc-open-nums');
    var dense = curD !== 'standard' || window.innerWidth <= 600;
    if (nums) {
      setCardText(nums.children[1].querySelector('.cm-num-k'), 'Exit');
      setCardText(nums.children[1].querySelector('.cm-num-v'), (dense ? moneyCompact(Math.abs(proceeds)) : money(Math.abs(proceeds))) + (proceeds < 0 ? ' cr' : ''));
    }
    var dates = surface.querySelector('.pc-ch-dates');
    if (dates) {
      var full = 'Opened ' + fmtDateShort(openedTradeDay(r)) + ' · Closed ' + fmtDateShort(closedTradeDay(r));
      dates.setAttribute('title', full);
      setCardText(dates.querySelector('.pc-date-full'), full);
      setCardText(dates.querySelector('.pc-date-short'), 'Opened ' + fmtExpTiny(openedTradeDay(r)).replace(/, '\d\d$/, '') + ' · Closed ' + fmtExpTiny(closedTradeDay(r)).replace(/, '\d\d$/, ''));
    }
    var right = surface.querySelector('.pc-ch-r');
    if (right) {
      var rankEl = right.querySelector('.pc-rank-tag');
      if (rankEl) rankEl.remove();
      var trophy = right.querySelector('.pc-trophy-tag');
      if (trophy) trophy.remove();
      right.appendChild(el('span', { class: 'pc-trophy-tag', text: r.reason === 'expired' ? 'EXPIRED' : 'CLOSED' }));
    }
    var dte0 = fin(r.dteAtOpen) ? r.dteAtOpen : dayDistance(openedTradeDay(r), expiry);
    if (dte0 == null) dte0 = closedEntryDays(r, p, ivVal);
    var entryAn = entryAnalytics(p, basis, pl, fin(r.S0) && r.S0 > 0 ? r.S0 : p.S, ivVal, dte0);
    var pop = storedPop(r);
    if (pop == null && ivVal != null && dte0 != null) pop = entryAn.pop;
    var pills = surface.querySelector('.pc-pills-row');
    pills.innerHTML = '';
    pills.appendChild(el('span', { class: 'pc-tag pop', title: 'Probability of profit at entry', text: 'POP ' + (pop != null ? Math.round(pop) + '%' : '—') }));
    pills.appendChild(el('span', { class: 'pc-tag pomp', title: 'Probability of max profit at entry', text: 'POMP ' + (entryAn.pomp != null && ivVal != null && dte0 != null ? Math.round(entryAn.pomp) + '%' : (entryAn.maxProfit == null ? 'No cap' : '—')) }));
    if (ivVal != null) pills.appendChild(el('span', { class: 'pc-tag iv', text: 'IV ' + Math.round(ivVal) + '%' }));
    pills.appendChild(el('span', { class: 'pc-tag sig' + (pl < 0 ? ' warn' : ''), text: pl >= 0 ? 'WIN' : 'LOSS' }));
    surface.querySelector('.pc-pills-row').appendChild(el('span', { class: 'pc-trophy-tag pc-closed-inline', text: r.reason === 'expired' ? 'EXPIRED' : 'CLOSED' }));
    var meta = surface.querySelector('.pc-feat-meta');
    if (meta) {
      setCardText(meta.children[0].querySelector('span'), 'Exit Spot');
      setCardText(meta.children[2].querySelector('span'), 'Time Held');
      setCardText(meta.children[2].querySelector('b'), daysHeld != null ? daysHeld + 'd' : '—');
      setCardText(meta.children[3].querySelector('span'), 'Realized P/L');
      var realized = meta.children[3].querySelector('b');
      realized.textContent = smoney(pl);
      realized.className = toneClass(pl);
    }
    setCardText(surface.querySelector('.pc-greeks'), 'Closed ' + fmtExpTiny(closedTradeDay(r)) + (daysHeld != null ? ' · Held ' + daysHeld + 'd' : ''));
    var foot = surface.querySelector('.cm-foot');
    var oldActs = foot.querySelector('.p2-pc-acts');
    var newActs =
el('div', { class: 'p2-pc-acts' },
            el('button', { type: 'button', class: 'pc-act-btn aki', onclick: function (e) {
              e.stopPropagation();
              closedPracticeAkiReview(r, stratName, pl);
            } }, '✨ Aki'),
            el('button', { type: 'button', class: 'pc-act-btn sim-detbtn', text: 'Details', onclick: function (e) {
              e.stopPropagation();
              openClosedPositionDetails(r);
            } }),
            el('button', { type: 'button', class: 'pc-act-btn', text: 'Review', onclick: function (e) {
              e.stopPropagation();
              if (window.AQGrowth && window.AQGrowth.openAITradeReview) window.AQGrowth.openAITradeReview();
              else openClosedPositionDetails(r);
            } }));
    foot.replaceChild(newActs, oldActs);
    addPhoneActionMenu(surface, r.ticker);
    card.appendChild(surface);
    return card;
  }

  var pcCommunityExtras = Object.create(null);
  var pcCommunityFilter = 'all';
  var pcCommunityObserver = null;

  function strategyDisplayName(key) {
    var raw = String(key || 'custom');
    var k = raw.toLowerCase().replace(/[\s-]+/g, '_');
    if (k === 'cash_secured_put') k = 'csp';
    var CC = window.AQCommunityCore, C = window.AQSimCore;
    if (CC && CC.LABELS && CC.LABELS[k]) return CC.LABELS[k];
    if (C && C.labelOf) {
      var label = C.labelOf(k);
      if (label && (label !== 'Custom' || k === 'custom')) return label;
    }
    return raw.replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  function communityLegs(t) {
    var legs = (t.legs || []).map(function (L) {
      return Object.assign({}, L, { side: legSign(L) < 0 ? 'sell' : 'buy' });
    });
    var hasPremiums = legs.length && legs.every(function (L) { return fin(L.entry) || fin(L.premium); });
    if (hasPremiums) return legs;
    // Shared trades publish the net entry only. Preserve that net value for the payoff.
    var assigned = false;
    return legs.map(function (L) {
      var q = Number(L.qty) || 0;
      L.entry = 0;
      L.premium = 0;
      L.quoted = 0;
      if (!assigned && q > 0) {
        L.entry = (Number(t.entry) || 0) / (legSign(L) * (L.type === 'stock' ? 1 : 100) * q);
        assigned = true;
      }
      return L;
    });
  }

  function communityExtra(t) {
    var key = String(t.id || '');
    var local = null;
    try {
      var me = window.AQCommunity && window.AQCommunity._cm && window.AQCommunity._cm.uid ? window.AQCommunity._cm.uid() : '';
      if (me && t.uid === me && window.AQSim && window.AQSim.account) {
        var a = window.AQSim.account();
        var op = (a.positions || []).filter(function (x) { return x.id === t.posId; })[0];
        if (op) {
          var marks = window.AQSimCore.marks(a, todayYmd());
          local = { S0: op.S0, S1: marks[op.id] && marks[op.id].S, iv: op.iv0, ivShow: op.iv0, ivShowSource: 'stored', r: op.r, dte: op.dteAtOpen };
        } else {
          var hs = (a.history || []).filter(function (x) { return x.posId === t.posId; });
          if (hs.length) {
            var h = hs[hs.length - 1];
            var exp = '';
            (t.legs || []).forEach(function (L) { if (L.expiry && L.expiry > exp) exp = L.expiry; });
            local = { S0: h.S0, S1: h.S, iv: h.ivAtOpen, ivShow: h.ivAtOpen, ivShowSource: 'stored', r: h.r, dte: dayDistance(openedTradeDay(h), exp) };
          }
        }
      }
    } catch (_) {}
    var direct = {
      S0: fin(t.S0) ? t.S0 : null,
      S1: fin(t.S1) ? t.S1 : (fin(t.S) ? t.S : null),
      iv: fin(t.iv0) ? t.iv0 : (fin(t.ivAtOpen) ? t.ivAtOpen : (fin(t.iv) ? t.iv : null)),
      r: fin(t.r) ? t.r : null,
      dte: fin(t.dteAtOpen) ? t.dteAtOpen : null
    };
    if (direct.iv != null) { direct.ivShow = direct.iv; direct.ivShowSource = 'stored'; }
    var cached = pcCommunityExtras[key];
    if (!cached && key && t.source !== 'journal' && window.AQSocial && window.AQSocial.exFor) {
      cached = pcCommunityExtras[key] = { data: null };
      try {
        Promise.resolve(window.AQSocial.exFor(t)).then(function (d) {
          cached.data = d || {};
          scheduleCommunityCards();
        }, function () { cached.data = {}; });
      } catch (_) { cached.data = {}; }
    }
    var out = {};
    [cached && cached.data, local, direct].forEach(function (d) {
      if (!d) return;
      Object.keys(d).forEach(function (k) { if (d[k] != null) out[k] = d[k]; });
    });
    return out;
  }

  var pcCommunityTimer = null;
  function scheduleCommunityCards() {
    if (pcCommunityTimer) return;
    pcCommunityTimer = setTimeout(function () {
      pcCommunityTimer = null;
      try { syncCommunityCards(); } catch (e) { if (window.console) console.error(e); }
      try { syncCommunityBadges(); } catch (_) {}
      if (pcCommunityObserver) pcCommunityObserver.takeRecords();
    }, 20);
  }

  function syncCommunityCards() {
    var spot = $('cmSpot-sim');
    if (!spot) return;
    if (!pcCommunityObserver && window.MutationObserver) {
      pcCommunityObserver = new MutationObserver(scheduleCommunityCards);
      pcCommunityObserver.observe(spot, { childList: true, subtree: true });
    }
    var view = $('view-sim');
    var active = view && (view.classList.contains('pc-mode-comm') || view.classList.contains('cm-on'));
    if (!active) return;
    paintCommunityFilter();
    var curD = getDensity();
    var list = [];
    try { list = window.AQCommunity._cm.list() || []; } catch (_) {}
    var byId = Object.create(null);
    list.forEach(function (t) { if (t && t.id) byId[t.id] = t; });
    var me = '';
    try { me = (window.AQCommunity._cm.uid && window.AQCommunity._cm.uid()) || ''; } catch (_) {}
    var acct = window.AQSim && window.AQSim.account ? window.AQSim.account() : null;
    var C = window.AQSimCore;
    var st = acct && C ? C.stats(acct) : { closed: 0 };
    var disp = getDisplayedBadges(acct, st);

    Array.prototype.forEach.call(spot.querySelectorAll('.cm-grid'), function (grid) {
      if (grid.classList.contains('cm-sk-grid')) return;
      grid.classList.add('pc-cards-grid', 'pc-community-grid');
      if (grid.getAttribute('data-pc-view') !== curD) grid.setAttribute('data-pc-view', curD);
      var cards = Array.prototype.slice.call(grid.querySelectorAll(':scope > .cm-card'));
      var firstVisible = null;
      cards.forEach(function (card) {
        var t = card._t || byId[card.getAttribute('data-id')];
        var done = t && (t.status === 'closed' || t.status === 'expired');
        var hide = !!t && ((pcCommunityFilter === 'open' && done) || (pcCommunityFilter === 'closed' && !done));
        card.classList.toggle('pc-comm-filtered', hide);
        if (!hide && !firstVisible) firstVisible = card;
      });
      cards.forEach(function (card) {
        var t = card._t || byId[card.getAttribute('data-id')];
        if (!t) return;
        var featured = curD === 'standard' && card === firstVisible;
        var ex = communityExtra(t);
        var mine = !!(me && t.uid === me);
        var badges = mine ? disp : [];
        var sig = JSON.stringify([t.id, t.name, t.ticker, t.strategy, t.legs, t.entry, t.exit, t.pnl, t.pnlPct, t.status, t.maxProfit, t.hidden,
          curD, featured, mine, t.icon || '', window.innerWidth <= 960, ex.S0, ex.S1, ex.iv, ex.ivShow, ex.ivShowSource, badges.map(function (b) { return b.id; })]);
        var old = card.querySelector(':scope > .pc-surface');
        if (old && card._pcCommunitySig === sig) return;

        var done = t.status === 'closed' || t.status === 'expired';
        var basis = fin(t.entry) ? t.entry : 0;
        var pl = fin(t.pnl) ? t.pnl : 0;
        var expiry = '';
        (t.legs || []).forEach(function (L) { if (L.expiry && L.expiry > expiry) expiry = L.expiry; });
        var iv = fin(ex.ivShow) ? ex.ivShow : (fin(ex.iv) ? ex.iv : null);
        var S = fin(ex.S1) && ex.S1 > 0 ? ex.S1 : (fin(ex.S0) && ex.S0 > 0 ? ex.S0 : 0);
        var pos = {
          id: 'community-' + t.id, ticker: t.ticker, preset: t.strategy || 'custom',
          legs: communityLegs(t), basis: basis, entryNet: basis, expiry: expiry,
          openedAt: t.openedAt, closedAt: done ? t.closedAt : null,
          S: S, S0: ex.S0, iv0: iv, ivMark: iv, r: fin(ex.r) ? ex.r : 4.5,
          dteAtOpen: ex.dte, maxProfit: t.maxProfit, commissionPaid: 0, realized: 0,
          _pcExit: done ? { S: fin(ex.S1) ? ex.S1 : null, pl: pl } : null
        };
        var name = String(t.name || 'Member');
        var initials = name.split(/\s+/).map(function (w) { return w[0] || ''; }).join('').toUpperCase().slice(0, 2) || 'M';
        var surface = buildOptionCCardSurface(pos, { value: basis + pl, S: S }, card, curD, featured,
          { name: name + (mine ? ' (you)' : ''), initials: initials }, null, 0, 6, []);
        card.classList.add('pc-card', 'pc-community-card');
        card.classList.toggle('pc-featured', featured);

        var originalHeader = card.querySelector(':scope > .cm-ch');
        var headerLeft = surface.querySelector('.pc-ch-l');
        var nameEl = headerLeft.querySelector('b');
        var profile = originalHeader && originalHeader.querySelector('.cm-name');
        if (profile) {
          profile.classList.add('pc-community-name');
          nameEl.replaceWith(profile);
        } else if (old) {
          var previousProfile = old.querySelector('.pc-community-name');
          if (previousProfile) nameEl.replaceWith(previousProfile);
        }
        var avatar = headerLeft.querySelector('.pc-avatar');
        var origAv = originalHeader && originalHeader.querySelector('.cm-av');
        if (avatar && origAv) { origAv.classList.add('pc-avatar'); avatar.replaceWith(origAv); avatar = origAv; }
        else if (old) { var prevAv = old.querySelector('.cm-av.pc-avatar'); if (avatar && prevAv) { avatar.replaceWith(prevAv); avatar = prevAv; } }
        if (avatar && !mine) avatar.classList.remove('me');
        var right = surface.querySelector('.pc-ch-r');
        right.innerHTML = '';
        if (badges.length) right.appendChild(el('span', { class: 'pc-badge-strip cm-pinned-badges', title: 'Pinned badges: ' + badges.map(function (b) { return b.name; }).join(' · ') },
          badges.map(function (b) { return el('span', { class: 'pc-b-ico', text: b.icon }); })));
        if (done) {
          var closedText = t.status === 'expired' ? 'EXPIRED' : 'CLOSED';
          right.appendChild(el('span', { class: 'pc-trophy-tag', text: closedText }));
        }

        var strat = strategyDisplayName(t.strategy);
        setCardText(surface.querySelector('.pc-strat'), strat);
        var plPct = fin(t.pnlPct) ? t.pnlPct : (Math.abs(basis) > 0.01 ? pl / Math.abs(basis) * 100 : 0);
        setCardText(surface.querySelector('.pc-pl-pill'), smoney(pl) + ' ' + spct(plPct));
        var dense = curD !== 'standard' || window.innerWidth <= 600;
        var fmt = function (v) { return fin(v) ? (dense ? moneyCompact(Math.abs(v)) : money(Math.abs(v))) + (v < 0 ? ' cr' : '') : '—'; };
        var nums = surface.querySelector('.pc-open-nums');
        setCardText(nums.children[0].querySelector('.cm-num-v'), fmt(t.entry));
        setCardText(nums.children[1].querySelector('.cm-num-k'), done ? 'Exit' : 'Now');
        setCardText(nums.children[1].querySelector('.cm-num-v'), fmt(t.exit));
        setCardText(nums.children[3].querySelector('.cm-num-v'), spct(plPct));
        if (curD === 'ultra' && window.innerWidth <= 960) {
          [[0, t.entry], [1, t.exit]].forEach(function (pair) {
            if (fin(pair[1]) && pair[1] < 0) {
              var cell = nums.children[pair[0]];
              var key = cell.querySelector('.cm-num-k');
              setCardText(key, key.textContent + ' cr');
              setCardText(cell.querySelector('.cm-num-v'), moneyCompact(Math.abs(pair[1])));
            }
          });
        }

        var dte0 = fin(ex.dte) && ex.dte > 0 ? ex.dte : dayDistance(localTradeDay(t.openedAt), expiry);
        var an = computePositionAnalytics(pos, { S: S }, pl, basis, expiry && C && !done ? C.daysLeft(pos, todayYmd()) : dte0);
        var pop = storedPop(t), pomp = null;
        if (pop == null) {
          if (done) {
            var ea = entryAnalytics(pos, basis, pl, fin(ex.S0) ? ex.S0 : S, iv, dte0);
            pop = iv != null && dte0 != null ? ea.pop : null;
            pomp = iv != null && dte0 != null ? ea.pomp : null;
          } else {
            pop = iv != null && S > 0 ? an.pop : null;
            pomp = iv != null && S > 0 ? an.pomp : null;
          }
        }
        var pills = surface.querySelector('.pc-pills-row');
        pills.innerHTML = '';
        pills.appendChild(el('span', { class: 'pc-tag pop', title: done ? 'Probability of profit at entry' : 'Probability of profit', text: 'POP ' + (pop != null ? Math.round(pop) + '%' : '—') }));
        pills.appendChild(el('span', { class: 'pc-tag pomp', text: 'POMP ' + (pomp != null ? Math.round(pomp) + '%' : (an.maxProfit == null ? 'No cap' : '—')) }));
        var ivSource = ex.ivShowSource || '';
        pills.appendChild(el('span', { class: 'pc-tag iv', title: ivSource === 'past' ? 'Estimated from recent stock volatility' : ivSource === 'solved' ? 'Implied volatility calculated from entry price' : 'Implied volatility at entry',
          text: (ivSource === 'past' ? 'Vol ' : 'IV ') + (iv != null ? Math.round(iv) + '%' : '—') }));
        if (done) {
          var dates = surface.querySelector('.pc-ch-dates');
          var full = 'Opened ' + fmtDateShort(openedTradeDay(pos)) + ' · Closed ' + fmtDateShort(closedTradeDay(pos));
          dates.setAttribute('title', full);
          setCardText(dates.querySelector('.pc-date-full'), full);
          setCardText(dates.querySelector('.pc-date-short'), 'Opened ' + fmtExpTiny(openedTradeDay(pos)).replace(/, '\d\d$/, '') + ' · Closed ' + fmtExpTiny(closedTradeDay(pos)).replace(/, '\d\d$/, ''));
          var meta = surface.querySelector('.pc-feat-meta');
          if (meta) {
            setCardText(meta.children[0].querySelector('span'), 'Exit Spot');
            setCardText(meta.children[2].querySelector('span'), 'Status');
            setCardText(meta.children[2].querySelector('b'), 'Closed');
            setCardText(meta.children[3].querySelector('span'), 'Realized P/L');
            setCardText(meta.children[3].querySelector('b'), smoney(pl));
            meta.children[3].querySelector('b').className = toneClass(pl);
          }
        }
        var foot = surface.querySelector('.cm-foot');
        foot.innerHTML = '';
        foot.appendChild(el('span', { class: 'pc-greeks', text: done ? 'Closed ' + fmtExpTiny(closedTradeDay(pos)) : (expiry ? 'Expires ' + fmtExpTiny(expiry) : 'Shared practice trade') }));
        var detail = el('button', { type: 'button', class: 'pc-act-btn sim-detbtn', text: 'Details', onclick: function (e) {
          e.stopPropagation();
          if (window.AQSocial && window.AQSocial.openTrade) window.AQSocial.openTrade(t.id);
        } });
        foot.appendChild(el('div', { class: 'p2-pc-acts' }, detail));
        addPhoneActionMenu(surface, t.ticker);
        if (t.hidden) surface.appendChild(el('div', { class: 'pc-community-hidden', text: 'Hidden from the feed by the admin. Only you (the admin) can see it.' }));
        if (old) card.replaceChild(surface, old);
        else card.appendChild(surface);
        card._pcCommunitySig = sig;
      });
    });
    syncCommunityPerformance(spot);
    if (pcCommunityObserver) pcCommunityObserver.takeRecords();
  }

  function syncCommunityPerformance(spot) {
    var perf = spot.querySelector('#cmPerf-sim');
    var body = perf && perf.parentNode;
    Array.prototype.forEach.call(spot.querySelectorAll('.pc-community-perf-detail'), function (d) {
      if (!perf || d._pcPerf !== perf || d.parentNode !== body) d.remove();
    });
    if (!perf || !body) return;
    var detail = perf.querySelector(':scope > .cm-cperf-in');
    if (!detail) return;
    var box = el('section', { class: 'cm-sec pc-community-perf-detail', id: 'pcCommunityPerfDetail', 'aria-label': 'Full community performance' }, detail);
    box._pcPerf = perf;
    body.appendChild(box);
    var hd = perf.querySelector('.cm-cperf-hd');
    if (hd) {
      hd.appendChild(el('button', { type: 'button', class: 'btn sm pc-community-perf-link', text: 'Full performance ↓', onclick: function () {
        box.scrollIntoView({ block: 'start', behavior: 'smooth' });
      } }));
    }
    var slice = perf.querySelector('.cm-cperf-slice');
    if (slice) slice.title = slice.textContent;
  }

  function syncSharedPracticeNav(view, alternate) {
    var main = $('pcMain'), bar = $('pcBar'), mob = $('pcMobCtrl');
    if (!main || !bar || !mob) return;
    view.classList.toggle('pc-shared-nav', !!alternate);
    if (alternate) {
      var sub = $('pcSubNav');
      if (bar.parentNode !== view) view.insertBefore(bar, sub && sub.parentNode === view ? sub.nextSibling : view.firstChild);
      if (mob.parentNode !== view) view.insertBefore(mob, bar.nextSibling);
    } else {
      if (bar.parentNode !== main) main.insertBefore(bar, main.firstChild);
      if (mob.parentNode !== main) main.insertBefore(mob, bar.nextSibling);
    }
  }

  var pcCommunityFocus = null;
  function paintCommunityFilter() {
    var spot = $('cmSpot-sim');
    var status = $('cmF-status-sim');
    if (status && ['open', 'closed', 'all'].indexOf(status.value) >= 0) pcCommunityFilter = status.value;
    ['pcBar', 'pcMobCtrl'].forEach(function (id) {
      var nav = $(id);
      if (!nav) return;
      var group = nav.querySelector('[aria-label="Trade status filter"]') || nav.querySelector('.pc-mob-filter');
      if (!group) return;
      ['open', 'closed', 'all'].forEach(function (f, i) {
        var b = group.children[i];
        if (!b) return;
        if (b.classList.contains('on-blue') !== (pcCommunityFilter === f)) b.classList.toggle('on-blue', pcCommunityFilter === f);
        var pressed = pcCommunityFilter === f ? 'true' : 'false';
        if (b.getAttribute('aria-pressed') !== pressed) b.setAttribute('aria-pressed', pressed);
      });
    });
    return spot;
  }
  document.addEventListener('change', function (e) {
    if (!e.target || e.target.id !== 'cmF-status-sim') return;
    pcCommunityFilter = e.target.value;
    setTimeout(function () {
      var view = $('view-sim');
      if (view && (view.classList.contains('pc-mode-comm') || view.classList.contains('cm-on'))) {
        paintCommunityFilter();
        scheduleCommunityCards();
      }
    }, 0);
  });
  document.addEventListener('click', function (e) {
    var reset = e.target && e.target.closest && e.target.closest('#cmSpot-sim .cm-freset button');
    if (!reset) return;
    setTimeout(function () {
      paintCommunityFilter();
      scheduleCommunityCards();
    }, 0);
  });
  document.addEventListener('focusin', function (e) {
    if (!pcCommunityFocus || e.target.id !== 'cmF-status-sim') return;
    var keep = pcCommunityFocus;
    pcCommunityFocus = null;
    if (Date.now() - keep.at > 1000) return;
    var nav = $(keep.nav);
    var group = nav && (nav.querySelector('[aria-label="Trade status filter"]') || nav.querySelector('.pc-mob-filter'));
    var b = group && group.children[['open', 'closed', 'all'].indexOf(keep.filter)];
    if (b) b.focus({ preventScroll: true });
  });

  function practiceNavFilter(f) {
    var view = $('view-sim');
    if (view && (view.classList.contains('pc-mode-comm') || view.classList.contains('cm-on'))) {
      pcCommunityFilter = f;
      var status = $('cmF-status-sim');
      if (status && status.value !== f) {
        var active = document.activeElement;
        var nav = active && active.closest && active.closest('#pcBar, #pcMobCtrl');
        pcCommunityFocus = { nav: nav ? nav.id : (window.innerWidth <= 960 ? 'pcMobCtrl' : 'pcBar'), filter: f, at: Date.now() };
        status.value = f;
        status.dispatchEvent(new Event('change', { bubbles: true }));
      }
      enhancePractice();
      return;
    }
    if (view && view.getAttribute('data-simview') === 'compare') switchPracticeSubView('mine');
    setActiveTradeFilter(f);
  }

  function enhancePractice() {
    if (enhancing) return;
    var view = $('view-sim');
    var root = $('sim');
    if (!view || !root) return;
    enhancing = true;
    try {
      // Remove any stale sticky bar from earlier versions
      var oldSticky = $('p2StickyBar');
      if (oldSticky) oldSticky.remove();

      view.classList.add('pc-active');
      // Community and Compare hide the main Practice shell; keep a way back.
      if (!$('pcSubNav')) {
        var subNav = el('div', { id: 'pcSubNav', class: 'pc-subnav', role: 'navigation', 'aria-label': 'Practice sections' },
          el('button', { type: 'button', class: 'pc-seg-btn', 'data-sub': 'mine', text: 'My Practice', onclick: function () { switchPracticeSubView('mine'); } }),
          el('button', { type: 'button', class: 'pc-seg-btn', 'data-sub': 'comm', text: 'Community Trades', onclick: function () { switchPracticeSubView('comm'); } }),
          el('button', { type: 'button', class: 'pc-seg-btn', 'data-sub': 'compare', text: 'Compare Markets', onclick: function () { switchPracticeSubView('compare'); } }));
        view.insertBefore(subNav, view.firstChild);
      }
      var acct = window.AQSim && window.AQSim.account ? window.AQSim.account() : null;
      var C = window.AQSimCore;
      var td = todayYmd();
      var curD = getDensity();
      var mk = (acct && C) ? C.marks(acct, td) : {};
      var sm = (acct && C) ? C.summary(acct, td, mk) : { cash: 100000, positionsValue: 0, equity: 100000, buyingPower: 100000, reserved: 0, dayPL: 0, totalPL: 0, totalPct: 0 };
      var st = (acct && C) ? C.stats(acct) : { closed: 0, winRate: null };
      var perf = calcClosedPerf(acct);
      var openPos = (acct && Array.isArray(acct.positions)) ? acct.positions : [];
      var closedPos = (acct && Array.isArray(acct.history)) ? acct.history : [];
      var openPL = 0;
      openPos.forEach(function (p) {
        var m = mk[p.id];
        if (m && fin(m.value) && C) openPL += (m.value - posBasis(p));
      });

      var commList = getRealCommunityList();
      var rank = getUserRank(commList);
      var userInfo = getUserDisplayInfo();
      var chals = getRealChallenges(acct, st);
      var chalDone = chals.filter(function (c) { return c.done; }).length;
      var chalTotal = chals.length || 6;
      var vaultPct = Math.round((chalDone / chalTotal) * 100);
      var revTxt = $('simRvN') ? $('simRvN').textContent.trim() : '0';
      var revNum = parseInt(revTxt, 10) || 0;
      var activeFilter = getActiveTradeFilter();
      var isCommMode = view.classList.contains('pc-mode-comm') || ($('cmSpot-sim') && !$('cmSpot-sim').classList.contains('hidden'));
      var isCompareMode = view.getAttribute('data-simview') === 'compare';

      // Build or reuse .pc-shell
      var shell = $('pcShell');
      if (!shell) {
        shell = el('div', { class: 'pc-shell', id: 'pcShell' },
          el('aside', { class: 'pc-hub', id: 'pcHub' }),
          el('div', { class: 'pc-main', id: 'pcMain' },
            el('div', { class: 'pc-bar', id: 'pcBar' }),
            el('div', { class: 'pc-mob-ctrl', id: 'pcMobCtrl' }),
            el('div', { class: 'pc-grid-wrap', id: 'pcGridWrap' })));
        root.insertBefore(shell, root.firstChild);
      }

      // 1. Left Hub
      // Keep top-bar Practice $ balance 100% consistent with Portfolio equity
      try {
        var hdrBal = document.querySelector('#hdrSimEq, #hdrSimBal, .aq-simbal .v, .hdr-sim-val, [data-sim-bal]');
        if (hdrBal) hdrBal.textContent = money(sm.equity);
        else {
          var hdrBtn = Array.prototype.filter.call(document.querySelectorAll('header a, header button'), function (b) { return /Practice $/i.test(b.textContent); })[0];
          if (hdrBtn) {
            var numNode = hdrBtn.querySelector('b, strong, span:last-child');
            if (numNode && /$[0-9]/.test(numNode.textContent)) numNode.textContent = money(sm.equity);
          }
        }
      } catch (_) {}

      var dispBadges = getDisplayedBadges(acct, st);
      var staleGrowth = $('aqgSimGrowth');
      if (staleGrowth) staleGrowth.remove();
      var hub = $('pcHub');
      hub.setAttribute('data-growth-merged', '1');
      hub.innerHTML = '';

      // 1a. Practice Portfolio Card
      var earnRow = null;
      if (isFreeUser()) {
        var wk = weeklyTradesCount(acct);
        var pctW = Math.min(100, Math.round((Math.min(wk, 5) / 5) * 100));
        var fill = el('i');
        fill.style.width = pctW + '%';
        earnRow = el('div', { class: 'pc-earn-row' },
          el('span', { text: '🎁 Earn Pro Days' }),
          el('div', { class: 'pc-prog' }, fill),
          el('b', { text: Math.min(wk, 5) + '/5 trades' }));
      }
      hub.appendChild(el('div', { class: 'pc-bcard gold-b', id: 'pcPortfolioCard' },
        el('div', { class: 'pc-bh' },
          el('span', null, el('span', { class: 'pc-portfolio-full', text: 'Practice Portfolio' }), el('span', { class: 'pc-portfolio-short', text: 'Practice ·' })),
          el('span', { class: 'pc-bh-r', title: rank ? 'All-time community leaderboard by realized P/L' : 'No rank yet on the community leaderboard', text: 'FAKE MONEY · ' + (rank ? ('RANK #' + rank) : 'UNRANKED') })),
        el('div', { class: 'pc-bal-row' },
          el('b', { class: 'pc-bal-val', text: money(sm.equity) }),
          el('span', { class: 'pc-bal-closed ' + toneClass(perf.closedPL), text: smoney(perf.closedPL) + ' closed' })),
        el('div', { class: 'pc-bal-meta' },
          el('span', null, 'Open ', el('b', { class: toneClass(openPL), text: smoney(openPL) })),
          el('span', null, 'Cash ', el('b', { text: money(sm.cash) })),
          el('span', null, 'Active ', el('b', { text: openPos.length + (openPos.length === 1 ? ' trade' : ' trades') }))),
        earnRow));

      // 1b. Performance Snapshot Card
      var wrPct = perf.winRate != null ? perf.winRate : 0;
      var ring = el('div', { class: 'pc-ring' }, el('span', { text: perf.winRate != null ? (perf.winRate + '%') : '—' }));
      ring.style.background = 'conic-gradient(#4ade80 0 ' + wrPct + '%, rgba(148,163,184,0.18) ' + wrPct + '% 100%)';
      var oldMsLink = $('msLinkPractice'); if (oldMsLink && !oldMsLink.closest('#pcHub')) oldMsLink.remove();
      var pfTxt = perf.pf == null ? '—' : (!isFinite(perf.pf) ? '∞' : perf.pf.toFixed(2));
      hub.appendChild(el('div', { class: 'pc-bcard blue-b', id: 'pcPerfCard' },
        el('div', { class: 'pc-bh' },
          el('span', { text: 'Performance Snapshot' }),
          el('span', { text: perf.count + ' CLOSED TRADES' })),
        perf.count > 0 ? el('div', { class: 'pc-perf-row' },
          ring,
          el('div', { class: 'pc-pkpis' },
            el('div', { class: 'pc-pk' }, el('span', { text: 'Profit Factor' }), el('b', { class: 'pc-pf-val', text: pfTxt })),
            el('div', { class: 'pc-pk' }, el('span', { text: 'Expectancy' }), el('b', { class: perf.expectancy != null ? toneClass(perf.expectancy) : '', text: perf.expectancy != null ? smoney(perf.expectancy) : '—' })),
            el('div', { class: 'pc-pk' }, el('span', { text: 'Max Drawdown' }), el('b', { class: perf.maxDd < -0.01 ? 'neg' : '', text: perf.maxDd < -0.01 ? smoney(perf.maxDd) : '$0' })),
            el('div', { class: 'pc-pk' }, el('span', { text: 'Streak' }), el('b', { text: perf.streak }))))
          : el('p', { class: 'pc-perf-empty', text: 'Close your first practice trade to unlock win rate and performance stats.' }),
        el('a', { class: 'pc-mystats-btn', id: 'msLinkPractice', href: '#mystats', onclick: function (e) { e.preventDefault(); openMyStats(); } }, el('span', { class: 'pc-ms-desktop', text: '📊 Open My Stats →' }), el('span', { class: 'pc-ms-mobile', text: '📊 My Stats →' }))));

      // 1c. Challenge Trophy Case + Aki AI Insight
      var trophyGrid = el('div', { class: 'pc-trophies' });
      chals.slice(0, 6).forEach(function (ch) {
        trophyGrid.appendChild(el('button', {
          type: 'button',
          class: 'pc-tr' + (ch.done ? '' : ' locked'),
          title: ch.text + (ch.done ? ' (completed)' : ' (not completed)'),
          'aria-label': ch.short + ': ' + ch.text + (ch.done ? ' (completed)' : ' (not completed)'),
          onclick: function () { openChallengesHub(acct, st, commList, rank, userInfo); }
        }, el('i', { text: ch.icon }), el('span', { text: ch.short })));
      });
      var akiTxt = buildAkiInsight(acct, mk, perf);
      var _stG = computeStarterStatus(acct);
      hub.appendChild(el('div', { class: 'pc-bcard purple-b', id: 'pcTrophyCard' },
        el('div', { class: 'pc-bh' },
          el('span', { text: 'Challenge Trophy Case' }),
          el('button', { type: 'button', class: 'pc-bh-link', text: chalDone + '/' + chalTotal + ' completed →', onclick: function () { openChallengesHub(acct, st, commList, rank, userInfo); } })),
        trophyGrid,
        el('div', { class: 'pc-growth-row' },
          el('button', { type: 'button', class: 'pc-grow-btn gold', text: _stG.earned ? '🎯 Starter ✓' : ('🎯 Starter (' + _stG.done + '/3)'), onclick: function () { if (window.AQGrowth && window.AQGrowth.openStarterChallenge) window.AQGrowth.openStarterChallenge(); } }),
          el('button', { type: 'button', class: 'pc-grow-btn', text: '⚡ Daily Challenge', onclick: function () { if (window.AQGrowth && window.AQGrowth.openDailyMarketChallenge) window.AQGrowth.openDailyMarketChallenge(); } })),
        el('div', {
          class: 'pc-aki-line',
          role: 'button',
          tabindex: '0',
          title: akiTxt,
          onclick: function () { if (window.AQAssist && window.AQAssist.ask) window.AQAssist.ask(akiTxt.replace(/^✨ Aki AI:\s*/, '')); }
        }, akiTxt)));

      // 1d. Community Trades Sidebar — only visible, shared member trades
      var commListEl = el('div', { class: 'pc-comm-list' });
      var recentComm = commList.slice().sort(function (a, b) {
        return String(b.closedAt || b.updatedAt || b.openedAt || '').localeCompare(String(a.closedAt || a.updatedAt || a.openedAt || ''));
      });
      // Different accounts can share the same trade. Show each identical trade once in this sidebar.
      var seenTradeIds = Object.create(null), seenTradeValues = Object.create(null);
      var uniqueComm = recentComm.filter(function (t) {
        var pl = fin(t.pnl) ? t.pnl : (fin(t.pl) ? t.pl : null);
        var key = JSON.stringify([String(t.ticker || '').toUpperCase(), t.strategy || t.preset || t.stratLabel || '', t.status || '', pl != null ? Math.round(pl * 100) : null]);
        if ((t.id && seenTradeIds[t.id]) || seenTradeValues[key]) return false;
        if (t.id) seenTradeIds[t.id] = true;
        seenTradeValues[key] = true;
        return true;
      });
      var sideComm = [], seenMembers = {}, laterComm = [];
      uniqueComm.forEach(function (t) {
        var key = t.uid || t.name || t.id;
        if (!seenMembers[key]) { seenMembers[key] = true; sideComm.push(t); }
        else laterComm.push(t);
      });
      sideComm = sideComm.concat(laterComm);
      if (sideComm.length) {
        sideComm.slice(0, 10).forEach(function (t) {
          var who = String(t.name || t.displayName || t.author || 'Member');
          var ini = who.split(/\s+/).map(function (w) { return w[0] || ''; }).join('').toUpperCase().slice(0, 2) || 'M';
          var plv = fin(t.pnl) ? t.pnl : (fin(t.pl) ? t.pl : null);
          var CC = window.AQCommunityCore;
          var sl = (CC && t.strategy && CC.labelOf) ? CC.labelOf(t.strategy) : ((C && t.preset) ? C.labelOf(t.preset) : (t.strategy || t.stratLabel || 'Options'));
          commListEl.appendChild(el('button', {
            type: 'button',
            class: 'pc-comm-row',
            title: who + ' · ' + (t.ticker || '—') + ' · ' + sl,
            onclick: function () { switchPracticeSubView('comm'); }
          },
            el('span', { class: 'pc-avatar', text: ini }),
            el('div', { class: 'pc-comm-info' },
              el('b', { text: who }),
              el('small', { text: (t.ticker || '—') + ' · ' + sl })),
            el('span', { class: 'pc-comm-pl ' + (plv != null ? toneClass(plv) : ''), text: plv != null ? smoney(plv) : (t.status === 'closed' || t.status === 'expired' ? 'Closed' : 'Open') })));
        });
      } else {
        var commSigned = false;
        try { commSigned = !!(window.AQCommunity && window.AQCommunity._cm && window.AQCommunity._cm.signedIn()); } catch (_) {}
        commListEl.appendChild(el('div', { class: 'pc-comm-empty', text: commSigned ? 'No shared community trades to show.' : 'Sign in to see trades shared by community members.' }));
      }
      hub.appendChild(el('div', { class: 'pc-bcard pc-community' + (recentComm.length ? '' : ' pc-comm-none'), id: 'pcCommCard' },
        el('div', { class: 'pc-bh' },
          el('span', { text: 'Community Trades' }),
          el('button', { type: 'button', class: 'pc-bh-link', text: 'View all' + (commList.length ? (' ' + commList.length) : '') + ' →', onclick: function () { switchPracticeSubView('comm'); } })),
        commListEl));

      // 2. Desktop Top Toolbar (Clean 3-tab nav + 1 primary CTA + More menu)
      var totalTrades = openPos.length + closedPos.length;
      var bar = $('pcBar');
      bar.innerHTML = '';
      var moreMenu = el('details', { class: 'pc-more-wrap', id: 'pcMoreMenu' },
        el('summary', { class: 'pc-tool-btn pc-more-btn', text: 'More ▾' }),
        el('div', { class: 'pc-more-pop' },
          el('button', { type: 'button', text: 'Compare Markets', onclick: function () { moreMenu.open = false; switchPracticeSubView('compare'); } }),
          el('button', { type: 'button', text: 'My Stats', onclick: function () { moreMenu.open = false; openMyStats(); } }),
          el('button', { type: 'button', text: 'AI Trade Review', onclick: function () { moreMenu.open = false; if (window.AQGrowth && window.AQGrowth.openAITradeReview) window.AQGrowth.openAITradeReview(); } }),
          el('button', { type: 'button', text: 'Share Scorecard', onclick: function () { moreMenu.open = false; if (window.AQGrowth && window.AQGrowth.openScorecardModal) window.AQGrowth.openScorecardModal(); } }),
          el('button', { type: 'button', text: 'Core Principles', onclick: function () { moreMenu.open = false; openQuickPanel('core'); } }),
          el('button', { type: 'button', text: 'Trade Checklist' + (revNum > 0 ? (' (' + revNum + ')') : ''), onclick: function () { moreMenu.open = false; openQuickPanel('review'); } }),
          el('button', { type: 'button', text: 'Account Settings', onclick: function () { moreMenu.open = false; openSettingsModal(); } }),
          el('button', { type: 'button', text: 'Show First-Visit Guide', onclick: function () { moreMenu.open = false; try { localStorage.removeItem(GUIDE_KEY); } catch (_) {} enhancePractice(); } })));
      var barL = el('div', { class: 'pc-bar-l' },
        el('div', { class: 'pc-seg', role: 'tablist', 'aria-label': 'Practice sections' },
          el('button', { type: 'button', class: 'pc-seg-btn' + (!isCommMode && !isCompareMode ? ' on-gold' : ''), text: 'My Practice (' + openPos.length + ')', onclick: function () { switchPracticeSubView('mine'); } }),
          el('button', { type: 'button', class: 'pc-seg-btn' + (isCommMode ? ' on-gold' : ''), text: 'Community Trades' + (commList.length ? (' (' + commList.length + ')') : ''), onclick: function () { switchPracticeSubView('comm'); } }),
          el('button', { type: 'button', class: 'pc-seg-btn', text: 'Challenges (' + chalDone + '/' + chalTotal + ')', onclick: function () { openChallengesHub(acct, st, commList, rank, userInfo); } })),
        moreMenu);
      var barR = el('div', { class: 'pc-bar-r' },
        (totalTrades > 0 || isCommMode) ? el('div', { class: 'pc-seg', role: 'group', 'aria-label': 'Trade status filter' },
          el('button', { type: 'button', class: 'pc-seg-btn' + (activeFilter === 'open' ? ' on-blue' : ''), text: 'Open (' + openPos.length + ')', onclick: function () { practiceNavFilter('open'); } }),
          el('button', { type: 'button', class: 'pc-seg-btn' + (activeFilter === 'closed' ? ' on-blue' : ''), text: 'Closed (' + closedPos.length + ')', onclick: function () { practiceNavFilter('closed'); } }),
          el('button', { type: 'button', class: 'pc-seg-btn' + (activeFilter === 'all' ? ' on-blue' : ''), text: 'All (' + totalTrades + ')', onclick: function () { practiceNavFilter('all'); } })) : null,
        (totalTrades >= 2 && !isCommMode) ? el('div', { class: 'pc-seg', id: 'pcViewSwitcher', role: 'group', 'aria-label': 'Card layout' },
          el('button', { type: 'button', class: 'pc-seg-btn' + (curD === 'standard' ? ' on-gold' : ''), 'aria-pressed': curD === 'standard' ? 'true' : 'false', 'data-view': 'standard', text: 'Cards', onclick: function () { setDensity('standard'); } }),
          el('button', { type: 'button', class: 'pc-seg-btn' + (curD !== 'standard' ? ' on-gold' : ''), 'aria-pressed': curD !== 'standard' ? 'true' : 'false', 'data-view': 'compact', text: 'Compact', onclick: function () { setDensity('compact'); } })) : null,
        el('button', { type: 'button', class: 'p2-btn-pri pc-new-trade-pri', text: '+ New Fake-Money Trade', onclick: openNewPaperTrade }));
      bar.appendChild(barL);
      bar.appendChild(barR);

      // 3. Mobile Controls (Clean 3-tab nav + primary CTA above the fold + More menu)
      var mobCtrl = $('pcMobCtrl');
      if (window.AQPracticeDock) window.AQPracticeDock.release();
      mobCtrl.innerHTML = '';
      var toolsDetails = el('details', { class: 'pc-mob-tools' },
        el('summary', { text: 'More ▾' }),
        el('div', { class: 'pc-mob-menu' },
          el('button', { type: 'button', text: 'Compare Markets', onclick: function () { toolsDetails.open = false; switchPracticeSubView('compare'); } }),
          el('button', { type: 'button', text: 'My Stats', onclick: function () { toolsDetails.open = false; openMyStats(); } }),
          el('button', { type: 'button', text: 'AI Trade Review', onclick: function () { toolsDetails.open = false; if (window.AQGrowth && window.AQGrowth.openAITradeReview) window.AQGrowth.openAITradeReview(); } }),
          el('button', { type: 'button', text: 'Share Scorecard', onclick: function () { toolsDetails.open = false; if (window.AQGrowth && window.AQGrowth.openScorecardModal) window.AQGrowth.openScorecardModal(); } }),
          el('button', { type: 'button', text: 'Starter Challenge', onclick: function () { toolsDetails.open = false; if (window.AQGrowth && window.AQGrowth.openStarterChallenge) window.AQGrowth.openStarterChallenge(); } }),
          el('button', { type: 'button', text: 'Daily Challenge', onclick: function () { toolsDetails.open = false; if (window.AQGrowth && window.AQGrowth.openDailyMarketChallenge) window.AQGrowth.openDailyMarketChallenge(); } }),
          el('button', { type: 'button', text: 'Core Principles', onclick: function () { toolsDetails.open = false; openQuickPanel('core'); } }),
          el('button', { type: 'button', text: 'Account Settings', onclick: function () { toolsDetails.open = false; openSettingsModal(); } }),
          el('button', { type: 'button', text: 'Show First-Visit Guide', onclick: function () { toolsDetails.open = false; try { localStorage.removeItem(GUIDE_KEY); } catch (_) {} enhancePractice(); } })));
      mobCtrl.appendChild(el('div', { class: 'pc-mob-row' },
        el('div', { class: 'pc-seg pc-mob-tabs', role: 'tablist', 'aria-label': 'Practice sections' },
          el('button', { type: 'button', class: 'pc-seg-btn' + (!isCommMode && !isCompareMode ? ' on-gold' : ''), text: 'My Practice (' + openPos.length + ')', onclick: function () { switchPracticeSubView('mine'); } }),
          el('button', { type: 'button', class: 'pc-seg-btn' + (isCommMode ? ' on-gold' : ''), text: 'Community', onclick: function () { switchPracticeSubView('comm'); } }),
          el('button', { type: 'button', class: 'pc-seg-btn', text: 'Challenges (' + chalDone + '/' + chalTotal + ')', onclick: function () { openChallengesHub(acct, st, commList, rank, userInfo); } }))));
      mobCtrl.appendChild(el('div', { class: 'pc-mob-row pc-mob-cta-row' },
        el('button', { type: 'button', class: 'p2-btn-pri pc-mob-new-btn', text: '+ New Fake-Money Trade', onclick: openNewPaperTrade }),
        toolsDetails));
      if (totalTrades > 0 || isCommMode) {
        mobCtrl.appendChild(el('div', { class: 'pc-mob-row' },
          el('div', { class: 'pc-seg pc-mob-filter', role: 'group', 'aria-label': 'Trade status filter' },
            el('button', { type: 'button', class: 'pc-seg-btn' + (activeFilter === 'open' ? ' on-blue' : ''), text: 'Open (' + openPos.length + ')', onclick: function () { practiceNavFilter('open'); } }),
            el('button', { type: 'button', class: 'pc-seg-btn' + (activeFilter === 'closed' ? ' on-blue' : ''), text: 'Closed (' + closedPos.length + ')', onclick: function () { practiceNavFilter('closed'); } }),
            el('button', { type: 'button', class: 'pc-seg-btn' + (activeFilter === 'all' ? ' on-blue' : ''), text: 'All (' + totalTrades + ')', onclick: function () { practiceNavFilter('all'); } }))));
      }
      mobCtrl.firstChild.parentNode.insertBefore(el('div', { class: 'pc-chat-slot', id: 'pcChatSlotSim' }), null);
      if (window.AQPracticeDock) setTimeout(window.AQPracticeDock.sync, 0);

      // 4. Trade Cards Grid (move real #simPositions & #simHistory inside .pc-grid-wrap or render cleanly)
      var gridWrap = $('pcGridWrap');
      if (gridWrap) gridWrap.setAttribute('data-pc-view', curD);
      var simPosBox = $('simPositions');
      var simHistBox = $('simHistory');
      var pcClosedGrid = $('pcClosedGrid');
      if (pcClosedGrid) pcClosedGrid.remove();
      var pcEmpty = $('pcEmptyBox');
      if (pcEmpty) pcEmpty.remove();

      if (simPosBox) {
        if (simPosBox.parentNode !== gridWrap) gridWrap.appendChild(simPosBox);
        var posGrid = simPosBox.querySelector('.sim-posgrid') || simPosBox;
        posGrid.classList.add('pc-cards-grid');
        posGrid.setAttribute('data-pc-view', curD);
        simPosBox.classList.toggle('hidden', activeFilter === 'closed');

        var posCards = Array.prototype.slice.call(simPosBox.querySelectorAll('.sim-pos'));
        // Feature the open trade with the highest current dollar P/L, as in the approved design.
        var bestCard = null, bestPL = -Infinity;
        posCards.forEach(function (cardEl) {
          var pid = (cardEl.id || '').replace(/^simpos-/, '');
          var p = openPos.filter(function (x) { return x.id === pid; })[0];
          if (!p) return;
          var m = mk[p.id];
          var pl = m && fin(m.value) ? m.value - posBasis(p) : -Infinity;
          if (!bestCard || pl > bestPL) { bestCard = cardEl; bestPL = pl; }
        });
        if (bestCard) {
          var firstCard = posCards.filter(function (c) { return c.parentNode === bestCard.parentNode; })[0];
          if (firstCard && firstCard !== bestCard) bestCard.parentNode.insertBefore(bestCard, firstCard);
          posCards = Array.prototype.slice.call(simPosBox.querySelectorAll('.sim-pos'));
        }
        posCards.forEach(function (cardEl, idx) {
          var pid = (cardEl.id || '').replace(/^simpos-/, '');
          var p = openPos.filter(function (x) { return x.id === pid; })[0];
          if (!p) return;
          var m = mk[p.id] || { value: posBasis(p) };
          var isFeat = (curD === 'standard' && cardEl === bestCard);
          cardEl.classList.add('pc-card', 'cm-card');
          cardEl.classList.toggle('pc-featured', isFeat);
          Array.prototype.slice.call(cardEl.querySelectorAll(':scope > .cm-nums')).forEach(function (n) { n.classList.remove('cm-nums'); });
          var oldSurf = cardEl.querySelector('.pc-surface');
          if (oldSurf) oldSurf.remove();
          cardEl.appendChild(buildOptionCCardSurface(p, m, cardEl, curD, isFeat, userInfo, rank, chalDone, chalTotal, dispBadges));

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
      }

      if (simHistBox) simHistBox.classList.add('hidden');

      if ((activeFilter === 'closed' || activeFilter === 'all') && closedPos.length) {
        var cg = el('div', { class: 'pc-cards-grid' + (activeFilter === 'all' && openPos.length ? ' pc-closed-gap' : ''), id: 'pcClosedGrid', 'data-pc-view': curD });
        var closedList = closedPos.slice().reverse();
        var featuredClosed = null;
        if (curD === 'standard' && activeFilter === 'closed') {
          closedList.forEach(function (r) {
            if (!featuredClosed || (Number(r.pnl) || 0) > (Number(featuredClosed.pnl) || 0)) featuredClosed = r;
          });
          if (featuredClosed) {
            closedList.splice(closedList.indexOf(featuredClosed), 1);
            closedList.unshift(featuredClosed);
          }
        }
        closedList.forEach(function (r) {
          cg.appendChild(buildClosedCard(r, userInfo, rank, chalDone, chalTotal, curD, dispBadges, r === featuredClosed));
        });
        gridWrap.appendChild(cg);
      }

      // First-Visit Guide & High-Intent Sign-Up Nudge
      var oldGuide = $('p2FirstGuide'); if (oldGuide) oldGuide.remove();
      var oldNudge = $('p2SignupNudge'); if (oldNudge) oldNudge.remove();
      if (gridWrap && gridWrap.parentNode && !isCommMode && !isCompareMode) {
        var guideNode = buildFirstVisitGuide();
        if (guideNode) gridWrap.parentNode.insertBefore(guideNode, gridWrap);
        var nudgeNode = buildSignupNudgeBanner();
        if (nudgeNode) gridWrap.parentNode.insertBefore(nudgeNode, gridWrap);
      }

      // Beginner-First Inline Trade Builder (when 0 open trades) or Closed Empty State
      var showingCount = activeFilter === 'open' ? openPos.length : activeFilter === 'closed' ? closedPos.length : (openPos.length + closedPos.length);
      if (showingCount === 0 && !isCommMode && !isCompareMode) {
        if (activeFilter === 'closed') {
          var empClosed = el('div', { class: 'pc-empty', id: 'pcEmptyBox' },
            el('h3', { text: 'No closed practice trades yet' }),
            el('p', { text: 'Open a fake-money trade and close it to record realized P/L and unlock your performance stats.' }),
            el('div', { class: 'pc-empty-acts' },
              el('button', { type: 'button', class: 'p2-btn-pri', text: '+ New Fake-Money Trade', onclick: openNewPaperTrade })));
          gridWrap.appendChild(empClosed);
        } else {
          var empBuilder = el('div', { class: 'pc-empty pc-empty-builder', id: 'pcEmptyBox' },
            buildTradeBuilderNode(false));
          gridWrap.appendChild(empBuilder);
        }
      }

      // Keep #cmSpot-sim and #simCompare as direct children of #view-sim so AQSim.render() never wipes them.
      syncSharedPracticeNav(view, isCommMode || isCompareMode);
      if (isCommMode && !isCompareMode) {
        paintCommunityFilter();
        var communityRows = getRealCommunityList();
        var commOpen = communityRows.filter(function (t) { return t.status === 'open'; }).length;
        var counts = { open: commOpen, closed: communityRows.length - commOpen, all: communityRows.length };
        [bar, mobCtrl].forEach(function (nav) {
          var group = nav.querySelector('[aria-label="Trade status filter"]') || nav.querySelector('.pc-mob-filter');
          if (!group) return;
          ['open', 'closed', 'all'].forEach(function (f, i) {
            var b = group.children[i];
            if (!b) return;
            b.textContent = f.charAt(0).toUpperCase() + f.slice(1) + ' (' + counts[f] + ')';
            b.classList.toggle('on-blue', pcCommunityFilter === f);
            b.setAttribute('aria-pressed', pcCommunityFilter === f ? 'true' : 'false');
          });
        });
      }
    } catch (_) {
      // Never break Practice Tab if an optional global is unavailable
    } finally {
      try { syncCommunityCards(); } catch (e) { if (window.console) console.error(e); }
      try { syncCommunityBadges(); } catch (_) {}
      if (simObs) simObs.takeRecords();
      enhancing = false;
    }
  }

  var simObs = null;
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
      simObs = new MutationObserver(function () {
        if (enhancing) return;
        var need = !$('pcShell') || !!simRoot.querySelector('#simPositions .sim-pos:not(.pc-card)');
        if (!need) return;
        clearTimeout(timer);
        timer = setTimeout(enhancePractice, 30);
      });
      simObs.observe(simRoot, { childList: true, subtree: true });
    }
    if (window.MutationObserver) {
      new MutationObserver(function () {
        var _tb = document.body.getAttribute('data-tab');
        if (_tb === 'sim') setTimeout(enhancePractice, 30);
        if (_tb === 'profile') setTimeout(syncProfileBadges, 40);
      }).observe(document.body, { attributes: true, attributeFilter: ['data-tab'] });
    }
    var viewSim = $('view-sim');
    if (viewSim && window.MutationObserver) {
      new MutationObserver(function () {
        if (document.body.getAttribute('data-tab') === 'sim') setTimeout(enhancePractice, 30);
      }).observe(viewSim, { attributes: true, attributeFilter: ['data-simview'] });
    }
    if (window.AQTier && typeof window.AQTier.setTier === 'function' && !window.AQTier._p2Wrapped) {
      var origSetTier = window.AQTier.setTier;
      window.AQTier.setTier = function () {
        var res = origSetTier.apply(this, arguments);
        if (document.body.getAttribute('data-tab') === 'sim') setTimeout(enhancePractice, 25);
        return res;
      };
      window.AQTier._p2Wrapped = true;
    }
    window.addEventListener('aq:growthready', function () {
      if (document.body.getAttribute('data-tab') === 'sim') setTimeout(enhancePractice, 20);
    });
    var cmSpotObs = document.getElementById('cmSpot-sim');
    if (cmSpotObs && !cmSpotObs._pcBadgeObs) {
      cmSpotObs._pcBadgeObs = true;
      new MutationObserver(function () { setTimeout(syncCommunityBadges, 20); }).observe(cmSpotObs, { childList: true, subtree: true });
    }
        if (window.AQCommunity && typeof window.AQCommunity.authChanged === 'function' && !window.AQCommunity._p2AuthWrapped) {
      var origCommAuth = window.AQCommunity.authChanged;
      window.AQCommunity.authChanged = function () {
        var out = origCommAuth.apply(this, arguments);
        if (document.body.getAttribute('data-tab') === 'sim') setTimeout(enhancePractice, 50);
        return out;
      };
      window.AQCommunity._p2AuthWrapped = true;
    }
    var pcCommLastKey = '';
    setInterval(function () {
      if (document.hidden || document.body.getAttribute('data-tab') !== 'sim') return;
      try {
        var cm = window.AQCommunity && window.AQCommunity._cm;
        if (!cm) return;
        var signed = !!(cm.signedIn && cm.signedIn());
        var who = signed ? ((cm.uid && cm.uid()) || '') : '';
        var list = cm.list ? cm.list() : [];
        var key = who + '|' + (list ? list.length : 0);
        if (key !== pcCommLastKey) {
          var initial = pcCommLastKey === '';
          pcCommLastKey = key;
          if (!initial || (signed && !pcCommRequested)) {
            var active = document.activeElement;
            if (!(active && active.closest && active.closest('#pcShell input, #pcShell textarea, #pcShell select, .pc-mob-tools[open]'))) enhancePractice();
          }
        }
      } catch (_) {}
    }, 2000);

    window.AQPractice2 = {
      enhance: enhancePractice,
      setDensity: setDensity,
      getDensity: getDensity
    };
    if (document.body.getAttribute('data-tab') === 'sim') enhancePractice();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

/* RISK: Options War Room badge sync & Apex Warlord Vault trophy (preserved from dec1e18) */
(function () {
  'use strict';
  var KEY = 'apolloqlabs.practiceBadges.v1';
  var RISK_BADGES = {
    risk_dominator: { name: 'Global Dominator', icon: '🌍', how: 'Win your first RISK: Options War Room match.' },
    risk_blitz: { name: 'Blitz General', icon: '⚡', how: 'Win RISK: Options War Room in 15 turns or fewer.' },
    risk_hard: { name: 'Hard-Mode Whale', icon: '🐋', how: 'Win RISK: Options War Room against Hard AI.' },
    risk_capital: { name: 'Capital Conqueror', icon: '👑', how: 'Win a Capital Conquest match in RISK: Options War Room.' },
    starter_challenger: { name: 'Starter Challenger', icon: '🎯', how: 'Complete all 3 steps of the Free Starter Practice Challenge.' },
    ambassador: { name: 'Ambassador', icon: '🏅', how: 'Invite a new member who joins ApolloQLabs with your referral link.' }
  };
  var RISK_ORDER = ['risk_dominator', 'risk_blitz', 'risk_hard', 'risk_capital'];
  var syncTimer = null;
  var lastSynced = '';

  function readStore() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { return {}; } }
  function uid() { try { return window.AQAuth && window.AQAuth.uid ? window.AQAuth.uid() : ''; } catch (_) { return ''; } }
  function scope() { return uid() || 'guest'; }
  function fmtDay(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  var syncBusy = false;
  var pendingSig = '';
  function isMap(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function signature(u, mine) {
    return u + '|' + JSON.stringify((mine && mine.earned) || {}) + '|' + ((mine && mine.masterAt) || '');
  }
  function scheduleSync(mine) {
    var u = uid();
    var fs = window.AQAuth && window.AQAuth.fs;
    // Never write remotely unless the existing remote badge data can be read first.
    if (!u || !fs || typeof fs.set !== 'function' || typeof fs.get !== 'function') return;
    var sig = signature(u, mine);
    if (sig === lastSynced || syncBusy) return;
    if (syncTimer && pendingSig === sig) return;
    clearTimeout(syncTimer);
    pendingSig = sig;
    syncTimer = setTimeout(function () {
      syncTimer = null;
      pendingSig = '';
      if (uid() !== u) return;
      syncBusy = true;
      var processed = sig;
      var path = 'users/' + u;
      Promise.resolve().then(function () {
        if (uid() !== u) throw new Error('Account changed');
        return fs.get(path);
      }).then(function (doc) {
        if (uid() !== u) return;
        if (doc !== null && !isMap(doc)) return;
        var remote = {};
        if (doc && Object.prototype.hasOwnProperty.call(doc, 'practiceBadges')) {
          remote = doc.practiceBadges;
          if (!isMap(remote)) return;
        }
        if (remote.earned !== undefined && !isMap(remote.earned)) return;
        var store = readStore();
        if (!isMap(store) || !isMap(store[u]) || !isMap(store[u].earned)) return;
        var local = store[u];
        var remoteEarned = remote.earned || {};
        var additions = {};
        var invalid = false;
        var changed = false;

        Object.keys(remoteEarned).forEach(function (k) {
          if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
          if (remoteEarned[k] && !local.earned[k]) {
            local.earned[k] = remoteEarned[k];
            changed = true;
          }
        });
        Object.keys(local.earned).forEach(function (k) {
          if (!local.earned[k]) return;
          if (Object.prototype.hasOwnProperty.call(remoteEarned, k) && remoteEarned[k]) return;
          if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k) || k === '__proto__' || k === 'constructor' || k === 'prototype') {
            invalid = true;
            return;
          }
          additions[k] = local.earned[k];
        });
        if (!local.masterAt && remote.masterAt) {
          local.masterAt = remote.masterAt;
          changed = true;
        }
        if (changed) {
          try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (_) {}
        }
        processed = signature(u, local);
        if (invalid) return;

        // Update only missing nested fields, preserving every existing remote badge.
        var payload = { practiceBadges: { earned: additions } };
        var mask = Object.keys(additions).map(function (k) { return 'practiceBadges.earned.' + k; });
        if (!remote.masterAt && local.masterAt) {
          payload.practiceBadges.masterAt = local.masterAt;
          mask.push('practiceBadges.masterAt');
        }
        if (!mask.length || uid() !== u) return;
        payload.practiceBadges.updatedAt = new Date().toISOString();
        mask.push('practiceBadges.updatedAt');
        return fs.set(path, payload, mask);
      }).catch(function () {
        // Read or write failed: keep local badges and do not overwrite remote data.
      }).then(function () {
        syncBusy = false;
        lastSynced = processed;
        schedule();
      });
    }, 800);
  }
  function state() {
    var store = readStore();
    var mine = store[scope()] || { earned: {} };
    var riskItems = RISK_ORDER.map(function (id) {
      var at = mine.earned ? mine.earned[id] : null;
      return { id: id, done: !!at, at: at, meta: RISK_BADGES[id] };
    });
    var riskCount = riskItems.filter(function (x) { return x.done; }).length;
    var warlord = !!(mine.earned && mine.earned.risk_dominator);
    var anyEarned = mine.earned && Object.keys(mine.earned).some(function (k) { return !!mine.earned[k]; });
    if (anyEarned) scheduleSync(mine);
    return { items: [], count: 0, master: false, masterAt: null, riskItems: riskItems, riskCount: riskCount, warlord: warlord, warlordAt: (mine.earned && mine.earned.risk_dominator) || null };
  }
  var RISK_RANKS = window.AQRiskRanks || (window.AQRiskRanks = [
    { id: 'clerk',      name: 'Floor Clerk',       minXp: 0,    icon: '📋' },
    { id: 'maker',      name: 'Market Maker',      minXp: 300,  icon: '📊' },
    { id: 'chief',      name: 'Desk Chief',        minXp: 750,  icon: '🎖️' },
    { id: 'strategist', name: 'Vol Strategist',    minXp: 1400, icon: '⚡' },
    { id: 'director',   name: 'Managing Director', minXp: 2400, icon: '🏛️' },
    { id: 'warlord',    name: 'Apex Warlord',      minXp: 4000, icon: '👑' }
  ]);
  function riskRankName(xp) {
    var n = Math.max(0, Number(xp) || 0);
    var cur = RISK_RANKS[0];
    for (var i = 0; i < RISK_RANKS.length; i++) {
      if (n >= RISK_RANKS[i].minXp) cur = RISK_RANKS[i];
    }
    return cur ? cur.name : 'Floor Clerk';
  }
  function decorateVault(st) {
    var store = document.getElementById('view-store');
    if (!store) return;
    var wt = document.getElementById('aqApexWarlord');
    if (!wt) {
      wt = document.createElement('section');
      wt.id = 'aqApexWarlord';
      // Place Apex Warlord Trophy & War Room Badges below the Store plans
      store.appendChild(wt);
    }
    var rXp = 0, rWins = 0;
    try {
      var rp = JSON.parse(localStorage.getItem('apolloqlabs.riskProgress.v1') || '{}') || {};
      rXp = Math.max(0, Number(rp.xp) || 0);
      rWins = Math.max(0, Number(rp.wins) || 0);
    } catch (_) {}
    var wsig = scope() + '|' + (st.warlord ? 1 : 0) + '|' + rXp + ':' + rWins + '|' + st.riskItems.map(function (x) { return x.id + ':' + (x.done ? 1 : 0); }).join(',');
    if (wt.getAttribute('data-sig') !== wsig) {
      wt.setAttribute('data-sig', wsig);
      wt.className = 'aq-pm-tile ' + (st.warlord ? 'is-unlocked' : 'is-locked');
      wt.innerHTML = '';
      var wm = document.createElement('div'); wm.className = 'aq-pm-medal'; wm.setAttribute('aria-hidden', 'true'); wm.textContent = st.warlord ? '🏆' : '🔒';
      var wtx = document.createElement('div'); wtx.className = 'aq-pm-tx';
      var wb = document.createElement('b'); wb.textContent = 'Apex Warlord Trophy (RISK: Options War Room)';
      var wsp = document.createElement('span');
      var rpTxt = (rXp > 0 || rWins > 0)
        ? (' · Rank: ' + riskRankName(rXp) + ' (' + rXp + ' XP, ' + rWins + (rWins === 1 ? ' Win' : ' Wins') + ')')
        : '';
      wsp.textContent = st.warlord
        ? ('Unlocked' + (st.warlordAt ? ' on ' + fmtDay(st.warlordAt) : '') + ' · ' + (st.riskCount || 1) + '/4 War Room badges earned' + rpTxt)
        : ('Win your first RISK: Options War Room match to unlock Apex Warlord in Vault.' + rpTxt);
      wtx.appendChild(wb); wtx.appendChild(wsp);
      wt.appendChild(wm); wt.appendChild(wtx);
      var list = document.createElement('ul');
      list.className = 'aq-risk-vault-badges';
      list.setAttribute('aria-label', 'RISK War Room badges');
      st.riskItems.forEach(function (item) {
        var li = document.createElement('li');
        li.className = 'aq-risk-vault-badge ' + (item.done ? 'is-earned' : 'is-locked');
        li.setAttribute('data-risk-badge', item.id);
        var title = document.createElement('b');
        title.textContent = item.meta.icon + ' ' + item.meta.name;
        var status = document.createElement('span');
        status.className = 'aq-risk-vault-status';
        status.textContent = item.done ? ('✓ Earned' + (item.at ? ' · ' + fmtDay(item.at) : '')) : '🔒 Locked';
        var how = document.createElement('small');
        how.textContent = item.meta.how;
        li.appendChild(title); li.appendChild(status); li.appendChild(how);
        list.appendChild(li);
      });
      wt.appendChild(list);
    }
  }
  var queued = false;
  function refresh() {
    queued = false;
    try { decorateVault(state()); } catch (_) {}
  }
  function schedule() { if (queued) return; queued = true; setTimeout(refresh, 120); }
  function boot() {
    schedule();
    if (window.MutationObserver) new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('aq:tabshow', schedule);
    window.addEventListener('aq:riskprogress', schedule);
    window.addEventListener('storage', schedule);
  }
  window.AQPracticeBadges = { state: state, refresh: refresh };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* Keep the community chat button in its own space on phone Practice and My Stats. */
(function () {
  'use strict';
  var chat = null, home = null, marker = null, queued = false;
  var mq = window.matchMedia('(max-width: 960px)');
  function release() {
    if (!chat) return;
    if (marker && marker.parentNode) marker.parentNode.insertBefore(chat, marker);
    else if (home) home.appendChild(chat);
    chat.classList.remove('pc-chat-docked');
  }
  function sync() {
    queued = false;
    if (!chat) {
      chat = document.getElementById('chTab');
      if (!chat || !chat.parentNode) { chat = null; return; }
      home = chat.parentNode;
      marker = document.createComment('community chat home');
      home.insertBefore(marker, chat);
    }
    var tab = document.body.getAttribute('data-tab');
    var slot = null;
    if (mq.matches && tab === 'sim') {
      var view = document.getElementById('view-sim');
      if (view && !view.classList.contains('pc-mode-comm') && view.getAttribute('data-simview') !== 'compare') {
        slot = document.getElementById('pcChatSlotSim');
      }
    } else if (mq.matches && tab === 'mystats') {
      var row = document.querySelector('#view-mystats #msRoot .ms-bar-row');
      if (row) {
        slot = document.getElementById('pcChatSlotStats');
        if (!slot || slot.parentNode !== row) {
          slot = document.createElement('div');
          slot.className = 'pc-chat-slot';
          slot.id = 'pcChatSlotStats';
          row.appendChild(slot);
        }
      }
    }
    if (slot) {
      if (chat.parentNode !== slot) slot.appendChild(chat);
      chat.classList.add('pc-chat-docked');
    } else if (chat.classList.contains('pc-chat-docked') || chat.parentNode !== home) {
      release();
    }
  }
  function queue() {
    if (queued) return;
    queued = true;
    Promise.resolve().then(sync);
  }
  window.AQPracticeDock = { release: release, sync: sync };
  function start() {
    var obs = new MutationObserver(function (records) {
      var tab = document.body.getAttribute('data-tab');
      if (tab !== 'sim' && tab !== 'mystats' && !(chat && chat.classList.contains('pc-chat-docked'))) return;
      for (var i = 0; i < records.length; i++) {
        var r = records[i];
        if (r.type === 'attributes') { queue(); return; }
        if (!chat || !chat.isConnected) { queue(); return; }
        var t = r.target;
        if (t.id === 'view-mystats' || t.id === 'msRoot' || t.id === 'pcMobCtrl' || t.id === 'sim' || t.id === 'view-sim' || (t.classList && t.classList.contains('ms-bar-row'))) { queue(); return; }
        if ((tab === 'mystats' && !document.getElementById('pcChatSlotStats')) || (tab === 'sim' && chat.parentNode === home && document.getElementById('pcChatSlotSim'))) { queue(); return; }
      }
    });
    obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-tab'] });
    if (mq.addEventListener) mq.addEventListener('change', queue); else if (mq.addListener) mq.addListener(queue);
    document.addEventListener('aq:tabshow', queue);
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* Fit the My Stats equity curve to its panel without stretching labels. */
(function () {
  'use strict';
  var observed = null, ro = null, queued = false;
  var number = /-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi;

  function fit() {
    var s = document.querySelector('#msEquity svg.ms-svg');
    if (!s) return;
    var w = s.clientWidth, h = s.clientHeight;
    if (!w || !h) return;
    var st = s.__aqFit;
    if (!st) {
      var vb = (s.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
      if (vb.length !== 4 || !vb[2] || !vb[3]) return;
      st = { W: vb[2], H: vb[3], items: [], key: '' };
      Array.prototype.forEach.call(s.children, function (e) {
        var tag = e.tagName.toLowerCase(), attrs = {};
        ['x','x1','x2','cx','y','y1','y2','cy','d'].forEach(function (a) {
          if (e.hasAttribute(a)) attrs[a] = e.getAttribute(a);
        });
        st.items.push({ e: e, tag: tag, attrs: attrs });
      });
      s.__aqFit = st;
    }
    var desktop = window.innerWidth >= 1025;
    var W = st.W, H = st.H;
    if (desktop) {
      // Keep the chart's coordinate system proportional to the available panel.
      var ratio = w / h;
      if (ratio >= W / H) W = Math.round(H * ratio);
      else H = Math.round(W / ratio);
    }
    var key = W + 'x' + H;
    if (key === st.key) return;
    st.key = key;
    var phone = st.W === 420;
    var left = phone ? 58 : 62, right = 16, top = 14, bottom = 28;
    function X(v) {
      v = Number(v);
      if (v <= left) return v;
      if (v >= st.W - right) return W - (st.W - v);
      return +(left + (v - left) * (W - left - right) / (st.W - left - right)).toFixed(2);
    }
    function Y(v) {
      v = Number(v);
      if (v <= top) return v;
      if (v >= st.H - bottom) return H - (st.H - v);
      return +(top + (v - top) * (H - top - bottom) / (st.H - top - bottom)).toFixed(2);
    }
    st.items.forEach(function (it) {
      Object.keys(it.attrs).forEach(function (a) {
        var v = it.attrs[a], out;
        if (a === 'd') {
          var i = 0;
          out = v.replace(number, function (n) { return String((i++ % 2 === 0) ? X(n) : Y(n)); });
        } else if (a === 'x' || a === 'x1' || a === 'x2' || a === 'cx') out = X(v);
        else out = Y(v);
        it.e.setAttribute(a, String(out));
      });
    });
    s.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  }

  function sync() {
    queued = false;
    var s = document.querySelector('#msEquity svg.ms-svg');
    if (s !== observed) {
      if (ro) ro.disconnect();
      observed = s;
      if (s && window.ResizeObserver) {
        ro = ro || new ResizeObserver(function () { fit(); });
        ro.observe(s);
      }
    }
    fit();
  }
  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(sync);
  }
  function start() {
    var root = document.getElementById('view-mystats');
    if (root) new MutationObserver(function (records) {
      var s = document.querySelector('#msEquity svg.ms-svg');
      if (s !== observed) queue();
    }).observe(root, { childList: true, subtree: true });
    window.addEventListener('resize', queue);
    document.addEventListener('aq:tabshow', queue);
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  // The lower phone link uses the same navigation as the main My Stats button.
  document.addEventListener('click', function (e) {
    var old = e.target && e.target.closest ? e.target.closest('#msLinkPracticeM') : null;
    if (!old) return;
    // Set the destination first, then let the original handler load My Stats and its styles.
    if (location.hash !== '#mystats') location.hash = 'mystats';
  }, true);
})();

/* Phone Practice notifications reserve space inside the sticky header. */
(function () {
  'use strict';
  var mq = window.matchMedia('(max-width: 1099px)');
  function sync() {
    var t = document.getElementById('toast');
    var header = document.querySelector('header.top');
    if (!t || !header) return;
    var tab = document.body.getAttribute('data-tab');
    var on = mq.matches && (tab === 'sim' || tab === 'mystats') && t.classList.contains('show') && !!t.textContent.trim();
    document.body.classList.toggle('pc-toast-space', on);
    if (on) {
      var height = Math.ceil(t.getBoundingClientRect().height);
      document.body.style.setProperty('--pc-toast-h', (height + 8) + 'px');
      var bottom = header.getBoundingClientRect().bottom;
      t.style.setProperty('--pc-toast-top', Math.max(0, bottom - height - 4) + 'px');
    } else {
      document.body.style.removeProperty('--pc-toast-h');
      t.style.removeProperty('--pc-toast-top');
    }
  }
  function start() {
    var t = document.getElementById('toast');
    if (t) new MutationObserver(sync).observe(t, { attributes: true, attributeFilter: ['class'], childList: true, characterData: true, subtree: true });
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-tab'] });
    window.addEventListener('resize', sync);
    if (mq.addEventListener) mq.addEventListener('change', sync); else if (mq.addListener) mq.addListener(sync);
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* My Stats: show stored entry probabilities, or remove an entirely empty POP column. */
(function () {
  'use strict';
  function sync() {
    var table = document.getElementById('msTable');
    if (!table) return;
    var cells = Array.prototype.slice.call(table.querySelectorAll('tbody td.c-pop'));
    var has = cells.some(function (c) { return /\d/.test(c.textContent); });
    if (!has) {
      // A later page of the ledger may contain the only stored probability.
      try {
        var acct = window.AQSim && window.AQSim.account ? window.AQSim.account() : null;
        var more = table.querySelector('#msMore');
        if (more && acct) {
          has = (acct.history || []).some(function (h) {
            return (typeof h.pop0 === 'number' && isFinite(h.pop0)) || (typeof h.pop === 'number' && isFinite(h.pop));
          });
        }
      } catch (_) {}
    }
    table.classList.toggle('pc-no-pop', !has);
  }
  function start() {
    var root = document.getElementById('view-mystats');
    if (root) new MutationObserver(sync).observe(root, { childList: true, subtree: true });
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();


/* Size My Practice cards to the desktop viewport and keep card dates readable. */
(function () {
  'use strict';
  var mq = window.matchMedia('(min-width: 1600px) and (min-height: 900px)');
  var queued = false, observed = null, ro = null;
  function setVar(e, k, v) {
    if (e.style.getPropertyValue(k) !== v) e.style.setProperty(k, v);
  }
  function fitDates() {
    if (window.innerWidth < 961) return;
    var dates = document.querySelectorAll('#view-sim .pc-card .pc-ch-dates');
    var list = [];
    Array.prototype.forEach.call(dates, function (d) {
      var full = d.querySelector('.pc-date-full');
      if (!full) return;
      var left = d.parentElement;
      if (!left || !left.getBoundingClientRect().width) return;
      list.push(d);
      if (d.classList.contains('pc-use-short-date')) d.classList.remove('pc-use-short-date');
      if (d.classList.contains('pc-use-tiny-date')) d.classList.remove('pc-use-tiny-date');
    });
    var over = function (d) {
      var left = d.parentElement;
      return d.scrollWidth > d.clientWidth + 1 || left.scrollWidth > left.clientWidth + 1;
    };
    var short = list.filter(over);
    short.forEach(function (d) { d.classList.add('pc-use-short-date'); });
    var tiny = short.filter(function (d) { return d.closest('#pcGridWrap.pc-fit-desktop') && over(d); });
    tiny.forEach(function (d) {
      var sh = d.querySelector('.pc-date-short');
      if (!sh) return;
      var text = sh.textContent.replace(/^Opened\s+/, '').replace(/\s*·\s*expires\s+/i, ' → Exp ').replace(/\s*·\s*Closed\s+/i, ' → ');
      var t = d.querySelector('.pc-date-tiny');
      if (!t) {
        t = document.createElement('span');
        t.className = 'pc-date-tiny';
        d.appendChild(t);
      }
      if (t.textContent !== text) t.textContent = text;
      d.classList.add('pc-use-tiny-date');
    });
  }
  function fit() {
    queued = false;
    var wrap = document.getElementById('pcGridWrap');
    if (wrap !== observed && window.ResizeObserver) {
      if (ro) ro.disconnect();
      ro = ro || new ResizeObserver(queue);
      observed = wrap;
      if (wrap) ro.observe(wrap);
    }
    if (wrap) {
      var r = wrap.getBoundingClientRect();
      if (!mq.matches) {
        if (wrap.classList.contains('pc-fit-desktop')) wrap.classList.remove('pc-fit-desktop');
      } else if (r.height > 0 && r.width > 0) {
        var d = wrap.getAttribute('data-pc-view') || 'standard';
        var rows = d === 'ultra' ? 4 : 3;
        var gap = d === 'ultra' ? 7 : d === 'compact' ? 8 : 9;
        var cs = getComputedStyle(wrap);
        var top = r.top + (parseFloat(cs.borderTopWidth) || 0);
        var bottom = Math.min(window.innerHeight, r.bottom - (parseFloat(cs.borderBottomWidth) || 0));
        var h = Math.floor(((bottom - top - gap * (rows - 1)) / rows) * 100) / 100;
        if (h > 0) {
          setVar(wrap, '--pc-fit-h', h + 'px');
          setVar(wrap, '--pc-fit-gap', gap + 'px');
          if (!wrap.classList.contains('pc-fit-desktop')) wrap.classList.add('pc-fit-desktop');
        }
      }
    }
    fitDates();
  }
  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(fit);
  }
  function start() {
    var root = document.getElementById('view-sim') || document.body;
    new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var t = records[i].target;
        if (records[i].type === 'childList' && t.nodeType === 1 && t.classList && t.classList.contains('pc-ch-dates')) continue;
        if (records[i].type === 'attributes' && t.nodeType === 1) {
          if (t.classList && t.classList.contains('pc-ch-dates')) continue;
          if (t.id === 'pcGridWrap' && records[i].attributeName === 'style') continue;
        }
        queue();
        return;
      }
    }).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-pc-view', 'data-simview', 'class'] });
    window.addEventListener('resize', queue);
    if (mq.addEventListener) mq.addEventListener('change', queue); else if (mq.addListener) mq.addListener(queue);
    document.addEventListener('aq:tabshow', queue);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(queue);
    fit();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
