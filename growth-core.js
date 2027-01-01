/* ApolloQLabs Growth Core — Live Daily Brief, Firestore-Synced Daily Alert, Deep Links,
   One-Tap Pro Preview, Per-Source Market Panel Timestamps, and Modal Shell.
   Follows ApolloQLabs copy standards. */
(function () {
  'use strict';

  var REF_KEY = 'apolloqlabs.ref.v1';
  var BRIEF_ALERT_KEY = 'apolloqlabs.briefAlertDate.v1';
  var DATA_STAMPS = {};
  var STAMPS_PROMISE = null;
  var SECTORS_WANTED = false;
  var MODAL_EL = null;

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function btn(cls, text, onClick) {
    var b = el('button', cls, text);
    b.type = 'button';
    if (onClick) b.addEventListener('click', onClick);
    return b;
  }

  function tier() {
    try {
      if (window.AQAuth && typeof window.AQAuth.tier === 'function') return String(window.AQAuth.tier() || 'free').toLowerCase();
      if (window.AQAuth && window.AQAuth.state && window.AQAuth.state.tier) return String(window.AQAuth.state.tier).toLowerCase();
      var b = document.body.getAttribute('data-tier');
      if (b) return b.toLowerCase();
    } catch (_) {}
    return 'free';
  }
  function isPro() { var t = tier(); return t === 'pro' || t === 'ultra' || t === 'admin'; }
  function isUltra() { var t = tier(); return t === 'ultra' || t === 'admin'; }
  function uid() {
    try { return (window.AQAuth && typeof window.AQAuth.uid === 'function' && window.AQAuth.uid()) || ''; }
    catch (_) { return ''; }
  }

  function ctToday() {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    } catch (_) { return new Date().toISOString().slice(0, 10); }
  }

  function fmtCtStamp(raw) {
    if (!raw) return '';
    try {
      var d = new Date(raw);
      if (isNaN(d.getTime())) return String(raw);
      return new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
      }).format(d) + ' CT';
    } catch (_) { return String(raw); }
  }


  function fmtShortDate(raw) {
    if (!raw) return '';
    var s = String(raw).slice(0, 10);
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return String(raw);
    try {
      var d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0));
      return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(d);
    } catch (_) { return s; }
  }

  function fetchJson(url) {
    if (url === 'markets-strip.json' && window.__aqGetMarketsStrip) return window.__aqGetMarketsStrip();
    var sep = url.indexOf('?') >= 0 ? '&' : '?';
    return fetch(url + sep + 't=' + Math.floor(Date.now() / 180000)).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }
  function fetchText(url) {
    return fetch(url + (url.indexOf('?') >= 0 ? '&' : '?') + 'v=' + Date.now()).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    });
  }

  /* ---------- Modal Shell ---------- */
  function ensureModal() {
    if (MODAL_EL) return MODAL_EL;
    var ov = el('div', 'aqg-ov hidden');
    ov.id = 'aqgModal';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    var dlg = el('div', 'aqg-dlg');
    var head = el('div', 'aqg-dlg-head');
    var ttl = el('h3', '', '');
    ttl.id = 'aqgModalTitle';
    var x = btn('aqg-dlg-x', '×', closeModal);
    x.setAttribute('aria-label', 'Close');
    head.appendChild(ttl);
    head.appendChild(x);
    var body = el('div', 'aqg-dlg-body');
    body.id = 'aqgModalBody';
    dlg.appendChild(head);
    dlg.appendChild(body);
    ov.appendChild(dlg);
    ov.addEventListener('click', function (ev) { if (ev.target === ov) closeModal(); });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !ov.classList.contains('hidden')) closeModal(); });
    document.body.appendChild(ov);
    MODAL_EL = ov;
    return ov;
  }

  function openModal(title, renderFn) {
    var ov = ensureModal();
    $('aqgModalTitle').textContent = title;
    var body = $('aqgModalBody');
    body.innerHTML = '';
    if (typeof renderFn === 'function') renderFn(body);
    ov.classList.remove('hidden');
  }
  function closeModal() {
    if (MODAL_EL) MODAL_EL.classList.add('hidden');
  }

  /* ---------- Item 16: One-Tap PRO Preview ---------- */
  function openProPreview(featureLabel) {
    openModal('Preview ApolloQLabs Pro ($29/mo)', function (body) {
      var pillRow = el('div', 'aqg-chips');
      pillRow.appendChild(el('span', 'aqg-pill aqg-pill-pro', 'PRO PLAN · $29/MO'));
      pillRow.appendChild(el('span', 'aqg-pill aqg-pill-muted', 'PREVIEW CHECKOUT'));
      body.appendChild(pillRow);
      var introPrefix = (featureLabel && !/^ApolloQLabs Pro$/i.test(String(featureLabel).trim())) ? (featureLabel + ' is included with ApolloQLabs Pro. ') : '';
      body.appendChild(el('p', 'aqg-card-sub', introPrefix + 'Upgrade to ApolloQLabs Pro to unlock unlimited Trade Reviews, the AI Learning Coach, Watch, Charts, Risk Index, Seasonality, Market-Moving Reports, and full Daily Briefs.'));
      var ul = el('ul', 'aqg-list');
      [
        'Unlimited Practice Trade Reviews & Costliest Habit audit',
        'Unlimited AI Learning Coach & Job-Skill Certificate tracks',
        'Fuller Daily Market Brief with sector performance & personalized Practice alerts',
        'Watch, Charts, Risk Index, Seasonality, Market-Moving Reports, and monthly Black & Gold Game Cosmetics'
      ].forEach(function (t) { ul.appendChild(el('li', '', t)); });
      body.appendChild(ul);
      var act = el('div', 'aqg-bar-actions');
      act.style.marginTop = '12px';
      act.appendChild(btn('aqg-btn aqg-btn-teal', 'View Pro Plan in Store', function () {
        closeModal();
        if (window.AQApp && window.AQApp.showTab) window.AQApp.showTab('store');
        setTimeout(function () {
          var card = document.querySelector('[data-plan="plan-pro"], #plan-pro');
          if (card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 180);
      }));
      act.appendChild(btn('aqg-btn aqg-btn-ghost', 'Keep Using Free', closeModal));
      body.appendChild(act);
    });
  }

  function showProPreviewPrompt(featureLabel) { openProPreview(featureLabel); }

  /* ---------- Ticker, Lesson & Simulator Deep-Link Helpers ---------- */
  function applyTicker(sym) {
    if (!sym) return;
    var s = String(sym).toUpperCase().replace(/[^A-Z0-9.-]/g, '');
    if (!s) return;
    try {
      if (window.AQTickerState && typeof window.AQTickerState.set === 'function') window.AQTickerState.set(s);
    } catch (_) {}
    ['mSym', 'sym', 'dashSym', 'simSym'].forEach(function (id) {
      var inp = $(id);
      if (inp && 'value' in inp) {
        inp.value = s;
        inp.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
  }

  var LESSON_MAP = {
    'l1m1': 'learn-basics',
    'basics': 'learn-basics',
    'learn-basics': 'learn-basics',
    'strategies': 'learn-strategies',
    'learn-strategies': 'learn-strategies',
    'covered-calls': 'learn-strategies',
    'greeks': 'learn-greeks',
    'learn-greeks': 'learn-greeks',
    'vix': 'learn-greeks',
    'risk': 'learn-risk',
    'learn-risk': 'learn-risk',
    'wheel': 'learn-wheel',
    'learn-wheel': 'learn-wheel',
    'course': 'course',
    'path': 'path',
    'daily': 'daily',
    'finmath': 'finmath',
    'sim4': 'sim4'
  };

  function openLearnLesson(lessonKey) {
    if (window.AQApp && window.AQApp.showTab) window.AQApp.showTab('learn');
    var target = LESSON_MAP[String(lessonKey || '').toLowerCase()] || lessonKey || 'learn-basics';
    var tries = 0;
    function attempt() {
      tries++;
      if (window.AQLearn2 && typeof window.AQLearn2.open === 'function') {
        var mods = typeof window.AQLearn2.modules === 'function' ? window.AQLearn2.modules() : [];
        var has = mods.some(function (m) { return m.id === target; });
        var chosen = has ? target : (mods[0] ? mods[0].id : target);
        try { window.AQLearn2.open(chosen); return; } catch (_) {}
      }
      if (tries < 12) setTimeout(attempt, 180);
    }
    setTimeout(attempt, 180);
  }

  var VALID_QUICK = { core: true, chal: true, review: true };

  function openSimWithPrefill(ticker, strategy, quickKey) {
    if (window.AQApp && window.AQApp.showTab) window.AQApp.showTab('sim');
    if (quickKey && VALID_QUICK[quickKey]) {
      setTimeout(function () {
        if (window.AQSimQuick && typeof window.AQSimQuick.open === 'function') {
          try { window.AQSimQuick.open(String(quickKey)); } catch (_) {}
        }
      }, 260);
      return;
    }
    if (ticker) applyTicker(ticker);
    if (strategy) {
      setTimeout(function () {
        var sel = document.querySelector('#preset, #simPreset, select[name="preset"]');
        if (sel) {
          sel.value = strategy;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
        try {
          if (window.AQApp && typeof window.AQApp.toast === 'function') {
            window.AQApp.toast('Practice loaded: ' + (ticker ? String(ticker).toUpperCase() + ' · ' : '') + String(strategy).replace(/_/g, ' '));
          }
        } catch (_) {}
      }, 260);
    }
  }

  function parseParams() {
    var out = {};
    try {
      var sp = new URLSearchParams(window.location.search || '');
      sp.forEach(function (v, k) { out[k.toLowerCase()] = v; });
    } catch (_) {}
    var h = (window.location.hash || '').replace(/^#/, '');
    if (h) out._hash = h.toLowerCase();
    return out;
  }

  function handleDeepLinks() {
    var p = parseParams();
    if (p.ref) {
      try {
        var prev = JSON.parse(localStorage.getItem(REF_KEY) || 'null');
        if (!prev || prev.code !== p.ref) {
          localStorage.setItem(REF_KEY, JSON.stringify({ code: p.ref, at: new Date().toISOString(), claimed: false }));
        }
      } catch (_) {}
    }
    var targetTab = p.tab || p.view || '';
    if (targetTab) {
      setTimeout(function () {
        if (window.AQApp && window.AQApp.showTab) {
          var dt = String(targetTab).toLowerCase();
          if (dt === 'practice' || dt === 'simulator' || dt === 'journal') dt = 'sim';
          else if (dt === 'dashboard') dt = 'dash';
          window.AQApp.showTab(dt);
        }
        if (p.ticker) setTimeout(function () { applyTicker(p.ticker); }, 200);
      }, 150);
    } else if (p.ticker && !p.strategy) {
      setTimeout(function () {
        if (window.AQApp && window.AQApp.showTab) window.AQApp.showTab('markets');
        setTimeout(function () { applyTicker(p.ticker); }, 200);
      }, 180);
    }
    if (p.lesson) {
      setTimeout(function () { openLearnLesson(p.lesson); }, 220);
    }
    if (p.quick && VALID_QUICK[p.quick]) {
      setTimeout(function () { openSimWithPrefill('', '', p.quick); }, 240);
    } else if (p.strategy || (targetTab === 'sim' && p.ticker)) {
      setTimeout(function () { openSimWithPrefill(p.ticker || 'SPY', p.strategy || '', ''); }, 260);
    }
    if (p.brief || p._hash === 'brief') setTimeout(openDailyBrief, 360);
    var checkerLink = window.AQ_LIVE_FAKE_NEWS_CHECKER === true && (p.factcheck || p._hash === 'factcheck' || p._hash === 'bs-checker');
    if (p.challenge || p.course || p.guide || checkerLink || p.cosmetics || p.tool ||
        p._hash === 'starter-challenge' || p._hash === 'daily-challenge' || p._hash === 'courses' || p._hash === 'job-skills') {
      setTimeout(function () { document.dispatchEvent(new CustomEvent('aq:deeplink', { detail: p })); }, 380);
    }
  }

  /* ---------- Item 21: Per-Source Last-Updated Timestamps (NO fallback to markets-strip for unrelated panels) ---------- */
  var DATA_SOURCES = [
    { key: 'markets-strip', url: 'markets-strip.json', field: ['built', 'asOf'] },
    { key: 'daily-report', url: 'daily-report.json', field: ['generated_at', 'session'] },
    { key: 'vix', url: 'vix.json', field: ['generated_at', 'as_of'] },
    { key: 'sectors', url: 'sectors.json', field: ['built', 'asOf'] },
    { key: 'news', url: 'news.json', field: ['built'] },
    { key: 'flow', url: 'flow.json', field: ['fetchedAt', 'asOf'] },
    { key: 'earnings', url: 'earnings-calendar.json', field: ['fetchedAt'] },
    { key: 'calendar', url: 'calendar.json', field: ['built'] },
    { key: 'dividends', url: 'dividends.json', field: ['built'] },
    { key: 'expected-moves', url: 'expected-moves.json', field: ['built'] },
    { key: 'short-volume', url: 'short-volume.json', field: ['fetchedAt'] },
    { key: 'sec-filings', url: 'sec-filings.json', field: ['asOf'] }
  ];

  var PHONE_EAGER_KEYS = { 'markets-strip': 1, 'vix': 1, 'daily-report': 1 };
  function fetchOneStamp(src) {
    if (DATA_STAMPS[src.key] && DATA_STAMPS[src.key]._loaded) return Promise.resolve();
    return fetchJson(src.url).then(function (j) {
      var raw = '';
      for (var i = 0; i < src.field.length; i++) {
        if (j && j[src.field[i]]) { raw = j[src.field[i]]; break; }
      }
      DATA_STAMPS[src.key] = { raw: raw, fmt: fmtCtStamp(raw), data: j, _loaded: true };
    }).catch(function () {
      DATA_STAMPS[src.key] = { raw: '', fmt: '', data: null, _loaded: true };
    });
  }
  function loadDataStamps(includeDeferred) {
    var phone = window.matchMedia && window.matchMedia('(max-width: 768px)').matches;
    if (includeDeferred) {
      return Promise.all(DATA_SOURCES.map(function (src) {
        if (src.key === 'sec-filings') return Promise.resolve();
        if (phone && src.key === 'sectors' && !SECTORS_WANTED) return Promise.resolve();
        return fetchOneStamp(src);
      }));
    }
    if (STAMPS_PROMISE) return STAMPS_PROMISE;
    STAMPS_PROMISE = Promise.all(DATA_SOURCES.map(function (src) {
      if (src.key === 'sec-filings') return Promise.resolve();
      if (phone && !PHONE_EAGER_KEYS[src.key]) return Promise.resolve();
      return fetchOneStamp(src);
    }));
    return STAMPS_PROMISE;
  }

  function matchPanelKey(card, headingText) {
    var id = ((card && card.id) || '').toLowerCase();
    var s = String(headingText || '').toLowerCase();
    if (id.indexOf('vix') >= 0 || s.indexOf('vix') >= 0 || s.indexOf('volatility') >= 0) return 'vix';
    if (id.indexOf('sector') >= 0 || s.indexOf('sector') >= 0) return 'sectors';
    if (id.indexOf('news') >= 0 || id.indexOf('head') >= 0 || s.indexOf('news') >= 0 || s.indexOf('headline') >= 0) return 'news';
    if (id.indexOf('flow') >= 0 || s.indexOf('options flow') >= 0 || s.indexOf('unusual') >= 0) return 'flow';
    if (id.indexOf('earn') >= 0 || s.indexOf('earning') >= 0) return 'earnings';
    if (id.indexOf('cal') >= 0 || id.indexOf('week') >= 0 || s.indexOf('calendar') >= 0 || s.indexOf('week ahead') >= 0 || s.indexOf('economic') >= 0) return 'calendar';
    if (id.indexOf('div') >= 0 || s.indexOf('dividend') >= 0) return 'dividends';
    if (id.indexOf('expmove') >= 0 || s.indexOf('expected move') >= 0) return 'expected-moves';
    if (id.indexOf('short') >= 0 || s.indexOf('short volume') >= 0) return 'short-volume';
    if (id.indexOf('edgar') >= 0 || id.indexOf('sec') >= 0 || s.indexOf('sec filing') >= 0 || s.indexOf('edgar') >= 0) return 'sec-filings';
    if (id.indexOf('daily') >= 0 || id.indexOf('mood') >= 0 || s.indexOf('market mood') >= 0 || s.indexOf('put/call') >= 0 || s.indexOf('cboe') >= 0) return 'daily-report';
    if (id === 'ftape' || id.indexOf('strip') >= 0 || s.indexOf('us markets') >= 0 || s.indexOf('market summary') >= 0 || s.indexOf('markets strip') >= 0) return 'markets-strip';
    return null; // Never fall back to markets-strip for unrelated panels
  }

  function stampMarketPanels() {
    var mv = $('view-markets');
    if (!mv) return;
    var heads = mv.querySelectorAll('.card-head, .m-head, .mkt-head, .panel-head, h2, h3');
    for (var i = 0; i < heads.length; i++) {
      var h = heads[i];
      if (!h || h.closest('.aqg-bar') || h.closest('.aqg-card')) continue;
      var card = h.closest('.card, section, article, .m-card, .mkt-card');
      if (!card || card.querySelector('.aqg-updated-pill')) continue;
      var key = matchPanelKey(card, h.textContent);
      if (!key) continue;
      var st = DATA_STAMPS[key];
      if (!st || !st.fmt) continue;
      var pill = el('span', 'aqg-updated-pill', 'Updated ' + st.fmt);
      pill.setAttribute('data-aqg-source', key);
      pill.title = 'Source: ' + key + '.json';
      if (h.tagName === 'H2' || h.tagName === 'H3') {
        h.style.display = h.style.display || 'flex';
        h.style.alignItems = 'center';
        h.style.gap = '8px';
        h.style.flexWrap = 'wrap';
      }
      h.appendChild(pill);
    }
  }

  /* ---------- Items 11+12+13: Live Daily Market Brief (Generated from Latest Site Data Every Load) ---------- */
  function getOpenPracticeTickers() {
    try {
      var raw = localStorage.getItem('apolloqlabs.sim.v1');
      if (!raw) return [];
      var j = JSON.parse(raw);
      var pos = (j && Array.isArray(j.positions)) ? j.positions : [];
      var seen = {};
      return pos.filter(function (p) { return p && p.ticker; }).map(function (p) { return String(p.ticker).toUpperCase(); }).filter(function (t) {
        if (seen[t]) return false;
        seen[t] = true;
        return true;
      }).slice(0, 6);
    } catch (_) { return []; }
  }

  function buildLiveBrief(proEditorial) {
    var vix = DATA_STAMPS['vix'] && DATA_STAMPS['vix'].data;
    var strip = DATA_STAMPS['markets-strip'] && DATA_STAMPS['markets-strip'].data;
    var dr = DATA_STAMPS['daily-report'] && DATA_STAMPS['daily-report'].data;
    var sectors = DATA_STAMPS['sectors'] && DATA_STAMPS['sectors'].data;
    var earn = DATA_STAMPS['earnings'] && DATA_STAMPS['earnings'].data;
    var cal = DATA_STAMPS['calendar'] && DATA_STAMPS['calendar'].data;

    var SYMBOL_NAMES = {
      'ES=F': 'S&P Futures', 'YM=F': 'Dow Futures', 'NQ=F': 'Nasdaq Futures',
      'CL=F': 'Crude Oil', 'GC=F': 'Gold', 'SI=F': 'Silver',
      'BTC-USD': 'Bitcoin', 'ETH-USD': 'Ethereum'
    };
    // Extract REAL tickers + prices + % changes from markets-strip.json groups[].items[]
    var movers = [];
    var seenSym = {};
    if (strip && Array.isArray(strip.groups)) {
      strip.groups.forEach(function (grp) {
        (grp.items || []).forEach(function (it) {
          var rawSym = String(it.sym || it.ticker || '').toUpperCase();
          var sym = String(it.ticker || it.sym || '').replace(/^\^/, '').toUpperCase();
          if (!sym || seenSym[sym] || movers.length >= 8) return;
          seenSym[sym] = true;
          var isIdx = it.kind === 'idx' || it.kind === 'fut' || rawSym.charAt(0) === '^';
          var isNamed = isIdx || it.kind === 'px' || it.kind === 'cry' || /=F$|-USD$/.test(sym) || !!SYMBOL_NAMES[sym];
          var readable = isNamed ? (it.name || SYMBOL_NAMES[sym] || sym) : sym;
          movers.push({
            symbol: sym,
            label: readable,
            price: it.price != null ? (isIdx ? '' : '$') + Number(it.price).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '',
            chg: it.pct != null ? ((Number(it.pct) >= 0 ? '+' : '') + Number(it.pct).toFixed(2) + '%') : ''
          });
        });
      });
    }

    var vixVal = vix && vix.value != null ? Number(vix.value) : null;
    var vixStr = vixVal != null ? vixVal.toFixed(2) : 'N/A';
    var vixChg = vix && vix.change != null ? ((Number(vix.change) >= 0 ? '+' : '') + Number(vix.change).toFixed(2)) : '';
    var vixRegime = vixVal == null
      ? 'Check the VIX panel for the latest volatility level.'
      : vixVal < 16
        ? 'Low volatility means cheaper option premiums.'
        : vixVal < 22
          ? 'Normal volatility — option premiums are near typical levels.'
          : 'Elevated volatility — option premiums are pricier and swings are wider.';

    // Live sector rotation from sectors.json
    var sectorLine = '';
    if (sectors && Array.isArray(sectors.items) && sectors.items.length >= 2) {
      var sorted1d = sectors.items.filter(function (x) { return x.perf && x.perf['1D'] != null; })
        .slice().sort(function (a, b) { return Number(b.perf['1D']) - Number(a.perf['1D']); });
      if (sorted1d.length >= 2) {
        var topS = sorted1d[0], botS = sorted1d[sorted1d.length - 1];
        sectorLine = 'Sector Rotation (1D): Leading ' + topS.name + ' (' + topS.sym + ' ' +
          (topS.perf['1D'] >= 0 ? '+' : '') + Number(topS.perf['1D']).toFixed(2) + '%) vs Lagging ' +
          botS.name + ' (' + botS.sym + ' ' + (botS.perf['1D'] >= 0 ? '+' : '') + Number(botS.perf['1D']).toFixed(2) + '%).';
      }
    }

    // Live upcoming earnings from earnings-calendar.json (rows[].s / d / t)
    var earnLine = '';
    if (earn && Array.isArray(earn.rows) && earn.rows.length) {
      var topEarn = earn.rows.slice(0, 4).map(function (r) { return r.s + ' (' + fmtShortDate(r.d) + ')'; });
      earnLine = 'Upcoming Earnings Watch: ' + topEarn.join(', ') + '.';
    }

    // Live economic events from calendar.json (events[])
    var calLine = '';
    if (cal && Array.isArray(cal.events) && cal.events.length) {
      var nextEv = cal.events[0];
      calLine = 'Next Economic Release: ' + (nextEv.officialName || nextEv.plainName || nextEv.key) +
        (nextEv.date ? ' on ' + fmtShortDate(nextEv.date) : '') + '.';
    }

    function fmtSessionDate(iso) {
      if (!iso) return '';
      var m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (!m) return String(iso);
      var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
      return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(d) + ' session';
    }
    var sessionRaw = (vix && (vix.session || vix.as_of)) || (dr && dr.session) || '';
    if (!sessionRaw && strip && Array.isArray(strip.groups)) {
      for (var gi = 0; gi < strip.groups.length && !sessionRaw; gi++) {
        var items = strip.groups[gi].items || [];
        for (var ii = 0; ii < items.length && !sessionRaw; ii++) {
          if (items[ii] && items[ii].asOf) sessionRaw = String(items[ii].asOf).slice(0, 10);
        }
      }
    }
    var latestStamp = (strip && strip.built) || (vix && vix.generated_at) || (dr && dr.generated_at) || '';
    var briefDate = sessionRaw ? fmtSessionDate(sessionRaw) : 'Latest session';

    var proBullets = [
      'Volatility Snapshot: Cboe VIX at ' + vixStr + (vixChg ? ' (' + vixChg + ')' : '') + (vix && vix.year_low && vix.year_high ? ' (52-week range ' + Number(vix.year_low).toFixed(2) + '–' + Number(vix.year_high).toFixed(2) + ').' : '.')
    ];
    if (sectorLine) proBullets.push(sectorLine);
    if (earnLine) proBullets.push(earnLine);
    if (calLine) proBullets.push(calLine);

    if (proEditorial && Array.isArray(proEditorial.sections)) {
      proEditorial.sections.forEach(function (sec) {
        if (sec && sec.title && sec.body) proBullets.push(sec.title + ': ' + sec.body);
      });
    } else if (proEditorial && Array.isArray(proEditorial.pro_bullets)) {
      proEditorial.pro_bullets.forEach(function (line) { if (line) proBullets.push(String(line)); });
    }

    var eqPcts = [];
    movers.slice(0, 4).forEach(function (m) {
      var n = parseFloat(String(m.chg || '').replace(/[^0-9.\-+]/g, ''));
      if (isFinite(n)) eqPcts.push({ label: m.label || m.symbol, pct: n });
    });
    var upCnt = eqPcts.filter(function (x) { return x.pct > 0.05; }).length;
    var dnCnt = eqPcts.filter(function (x) { return x.pct < -0.05; }).length;
    var avgPct = eqPcts.length ? eqPcts.reduce(function (a, b) { return a + b.pct; }, 0) / eqPcts.length : 0;
    var toneLine = !eqPcts.length
      ? 'Check the market pills below for the latest index and commodity moves.'
      : (upCnt === eqPcts.length
        ? (avgPct >= 1 ? 'Strong risk-on rally across major U.S. stock indexes.' : 'Broadly constructive risk-on session with major U.S. stock indexes advancing together.')
        : (dnCnt === eqPcts.length
          ? (avgPct <= -1 ? 'Broad risk-off selloff across major U.S. stock indexes.' : 'Defensive pullback with major U.S. stock indexes finishing lower.')
          : 'Mixed equity session with rotation across major U.S. stock indexes.'));
    var vixMeaning = vixVal == null
      ? 'Check VIX for current option pricing conditions.'
      : vixVal < 16
        ? 'With Cboe VIX at ' + vixStr + ', implied volatility is low — option premiums are relatively inexpensive, which tends to favor defined-risk debit spreads over selling thin credit.'
        : vixVal < 22
          ? 'With Cboe VIX at ' + vixStr + ', volatility is in a normal range — both defined-risk credit and debit spreads offer balanced pricing.'
          : 'With Cboe VIX at ' + vixStr + ', volatility is elevated — expected moves are wider and option premiums are richer, so smaller position sizes and defined risk matter most.';
    return {
      date: briefDate,
      asOfRaw: latestStamp,
      headline: 'Daily 60-Second Market Brief',
      barSummary: (movers.slice(0, 2).map(function (m) { return (m.label || m.symbol) + ' ' + m.price + (m.chg ? ' (' + m.chg + ')' : ''); }).join(' · ') + (movers.length ? ' · ' : '') + 'VIX ' + vixStr),
      summary: toneLine + ' ' + vixMeaning,
      tickers: movers,
      lesson: { id: 'learn-basics', title: 'Options Basics & Probability of Profit' },
      proFuller: proBullets
    };
  }

  function loadBrief() {
    return loadDataStamps().then(function () { return buildLiveBrief(null); });
  }

  function openDailyBrief() {
    var phone = window.matchMedia && window.matchMedia('(max-width: 768px)').matches;
    if (phone && !SECTORS_WANTED) {
      SECTORS_WANTED = true;
      loadDataStamps(true).then(function () { loadBrief().then(showDailyBrief); });
      return;
    }
    loadBrief().then(showDailyBrief);
  }
  function showDailyBrief(b) {
      openModal('Daily Market Brief — ' + b.date, function (body) {
        body.appendChild(el('p', 'aqg-card-sub', b.summary + ' Educational information only, not financial advice.'));
        var chips = el('div', 'aqg-chips');
        (b.tickers || []).forEach(function (t) {
          var lbl = (t.label || t.symbol) + (t.price ? ' ' + t.price : '') + (t.chg ? ' (' + t.chg + ')' : '');
          chips.appendChild(btn('aqg-chip', lbl, function () {
            closeModal();
            if (window.AQApp && window.AQApp.showTab) window.AQApp.showTab('markets');
            applyTicker(t.symbol);
          }));
        });
        body.appendChild(chips);

        var lessonBox = el('div', 'aqg-subcard');
        lessonBox.style.margin = '10px 0';
        lessonBox.appendChild(el('h4', '', 'Today’s Linked Learn Lesson'));
        lessonBox.appendChild(el('p', '', b.lesson.title));
        lessonBox.appendChild(btn('aqg-btn aqg-btn-teal', 'Open Lesson in Learn Hub', function () {
          closeModal();
          openLearnLesson(b.lesson.id);
        }));
        body.appendChild(lessonBox);

        var proBox = el('div', 'aqg-subcard');
        var proHead = el('div', 'aqg-card-head');
        proHead.appendChild(el('h4', '', 'Fuller Pro Brief & Personalized Context'));
        proHead.appendChild(el('span', 'aqg-pill aqg-pill-pro', isPro() ? 'UNLOCKED' : 'PRO'));
        proBox.appendChild(proHead);
        if (isPro()) {
          var ul = el('ul', 'aqg-list');
          (b.proFuller || []).forEach(function (line) { ul.appendChild(el('li', '', line)); });
          var openT = getOpenPracticeTickers();
          if (openT.length) {
            ul.appendChild(el('li', '', 'Your Open Practice Tickers: ' + openT.join(', ') + ' — check upcoming earnings and IV before adjusting.'));
          }
          proBox.appendChild(ul);
        } else {
          proBox.appendChild(el('p', '', 'Unlock live sector rotation, upcoming earnings & economic calendar context, and daily alerts personalized to your open Practice tickers with Pro ($29/mo).'));
          proBox.appendChild(btn('aqg-btn', 'Preview Pro Brief', function () { closeModal(); openProPreview('Full Daily Market Brief'); }));
        }
        body.appendChild(proBox);
      });
  }

  /* Mount #aqgBriefBar cleanly BELOW sticky #fTape (never clipped at the top of Markets) */
  function mountBriefBar(forceRefresh) {
    var mv = $('view-markets');
    if (!mv) return;
    if ($('aqgBriefBar') && !forceRefresh) return;
    loadBrief().then(function (b) {
      var existing = $('aqgBriefBar');
      if (existing) {
        if (!forceRefresh) return;
        var tEl = existing.querySelector('.aqg-bar-title');
        var cEl = existing.querySelector('.aqg-bar-copy');
        if (tEl) tEl.textContent = 'Daily Brief (' + b.date + ')';
        if (cEl) cEl.textContent = b.barSummary || b.summary;
        return;
      }
      var bar = el('div', 'aqg-bar');
      bar.id = 'aqgBriefBar';
      bar.appendChild(el('span', 'aqg-bar-title', 'Daily Brief (' + b.date + ')'));
      bar.appendChild(el('span', 'aqg-bar-copy', b.barSummary || b.summary));
      var act = el('div', 'aqg-bar-actions');
      act.appendChild(btn('aqg-btn aqg-btn-teal', 'Read Brief', openDailyBrief));
      act.appendChild(btn('aqg-btn', 'Daily Challenge', function () {
        document.dispatchEvent(new CustomEvent('aq:open-daily-challenge'));
      }));
      var trLink = el('a', 'aqg-btn aqg-btn-ghost', 'Track Record');
      trLink.href = 'track-record/index.html';
      act.appendChild(trLink);
      var fcLink = el('a', 'aqg-btn aqg-btn-ghost', 'Fact-Checks');
      fcLink.href = 'fact-check/index.html';
      act.appendChild(fcLink);
      bar.appendChild(act);
      var tape = $('fTape');
      if (tape && tape.parentNode === mv) {
        mv.insertBefore(bar, tape.nextSibling);
      } else {
        mv.insertBefore(bar, mv.firstChild);
      }
    });
  }

  /* ---------- Item 13: Daily Brief Alert via window.AQAlerts.push (Firestore-synced on desktop & phone) ---------- */
  function syncDailyBriefAlert() {
    var today = ctToday();
    try { if (localStorage.getItem(BRIEF_ALERT_KEY) === today) return; } catch (_) {}
    loadBrief().then(function (b) {
      var openT = isPro() ? getOpenPracticeTickers() : [];
      var title = isPro() ? 'Pro Daily Brief + Lesson' : 'Daily 60-Second Market Brief';
      var body = (b.summary || 'Today’s market recap and Learn lesson are ready.') +
        (openT.length ? ' Open Practice tickers: ' + openT.join(', ') + '.' : '');
      try {
        if (window.AQAlerts && typeof window.AQAlerts.push === 'function') {
          window.AQAlerts.push({
            id: 'daily-brief:' + today,
            ruleId: 'daily-brief',
            source: 'brief',
            title: title,
            body: body,
            at: Date.now(),
            read: false,
            toast: false,
            target: { tab: 'markets', hash: '#brief' }
          });
          localStorage.setItem(BRIEF_ALERT_KEY, today);
        }
      } catch (_) {}
    });
  }

  function boot() {
    loadDataStamps().then(function () {
      mountBriefBar(true);
      stampMarketPanels();
      syncDailyBriefAlert();
      setTimeout(stampMarketPanels, 800);
      setTimeout(stampMarketPanels, 2000);
    });
    if (window.MutationObserver) {
      var mvObs = $('view-markets');
      if (mvObs) {
        var stTimer = null;
        new MutationObserver(function () {
          clearTimeout(stTimer);
          stTimer = setTimeout(stampMarketPanels, 200);
        }).observe(mvObs, { childList: true, subtree: true });
      }
    }
    document.addEventListener('aq:tabshow', function (ev) {
      var tab = ev && ev.detail && (ev.detail.tab || ev.detail);
      if (tab === 'markets' || !tab) {
        mountBriefBar();
        setTimeout(stampMarketPanels, 180);
      }
    });
    handleDeepLinks();
  }

  // Share one API with aq-growth.js, regardless of script load order.
  window.AQGrowth = Object.assign(window.AQGrowth || {}, {
    $: $, el: el, btn: btn, tier: tier, isPro: isPro, isUltra: isUltra, uid: uid,
    ctToday: ctToday, fmtCtStamp: fmtCtStamp, fmtShortDate: fmtShortDate, fetchJson: fetchJson, fetchText: fetchText,
    openModal: openModal, closeModal: closeModal, openProPreview: openProPreview,
    showProPreviewPrompt: showProPreviewPrompt, openDailyBrief: openDailyBrief,
    openLearnLesson: openLearnLesson, openSimWithPrefill: openSimWithPrefill,
    applyTicker: applyTicker, dataStamps: function () { return DATA_STAMPS; },
    refKey: REF_KEY
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
