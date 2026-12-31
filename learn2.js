/* ApolloQLabs Learn Hub 2.0 — Black & Gold progressive-disclosure Learning Hub.
   UI layer only: every original Learn node stays in the DOM and is moved into the focused Lesson Drawer on demand,
   then moved back to its exact original place on close. Progress: localStorage + the member's private Journal doc
   (journals/{uid} json.learn.learnHub) through the existing AQLearnStore cloud path, no new Firestore reads. */
(function () {
  'use strict';
  var KEY = 'apolloqlabs.learn2.v1';
  var view = null, hub = null, drawer = null, badgesEl = null, host = null;
  var mods = [], byId = {}, track = 'all', query = '', current = null, moved = null, built = false;
  var SVGNS = 'http://www.w3.org/2000/svg';

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text, label) { var b = el('button', cls, text); b.type = 'button'; if (label) b.setAttribute('aria-label', label); return b; }
  function norm(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); }

  /* ---------- module catalog (selectors point at ORIGINAL Learn nodes) ---------- */
  var FIXED = [
    { id: 'daily', sel: '#aqLearnHub', title: 'Daily 2-Minute Lesson', tracks: ['beginner'], level: 'Beginner', icon: '\uD83D\uDD25' },
    { id: 'path', sel: '#lnbPath', title: 'Your Path: Every Lesson, One Card at a Time', short: 'Your Path', tracks: ['beginner'], level: 'Beginner', icon: '\uD83D\uDDFA\uFE0F' },
    { id: 'course', sel: '#course', title: 'Course: Options, From Zero to a Written Trading Plan', short: 'Course', tracks: ['beginner', 'core'], level: 'All levels', icon: '\uD83C\uDF93' },
    { id: 'finmath', sel: '#aqFinMath', title: '8 Areas of Financial Mathematics', tracks: ['greeks'], level: 'Core', icon: '\uD83E\uDDEE' },
    { id: 'stratlab', sel: '#aqStratLab', title: 'Strategy Validation Lab', tracks: ['strategies', 'pro'], level: 'Advanced', icon: '\uD83E\uDDEA', pro: true },
    { id: 'sim4', sel: '#aqSim4Row', title: 'Practice What Really Happens: Quizzes & Simulators', short: 'Quizzes & Simulators', tracks: ['core', 'tools'], level: 'Core', icon: '\uD83C\uDFAF' },
    { id: 'i5', sel: '#i5LearnCard', title: 'Daily Chart Quiz & Assignment Simulator', tracks: ['core', 'tools'], level: 'Core', icon: '\uD83D\uDCC8', keepHidden: true, srcOnly: true },
    { id: 'hl', sel: '#hlLearnCard', title: 'Learn from Real History', tracks: ['core', 'tools'], level: 'Core', icon: '\uD83D\uDD58', keepHidden: true, srcOnly: true },
    { id: 'games', sel: '#aqArcadeLearn', title: 'ApolloQLabs Games', tracks: ['beginner'], level: 'Beginner', icon: '\uD83C\uDFAE' }
  ];
  var SECTIONS = {
    'learn-basics': { tracks: ['beginner'], level: 'Beginner', icon: '\uD83D\uDCD8' },
    'learn-dashboard': { tracks: ['beginner', 'core'], level: 'Beginner', icon: '\uD83E\uDDED' },
    'learn-greeks': { tracks: ['greeks'], level: 'Core', icon: '\u0394' },
    'learn-strategies': { tracks: ['strategies'], level: 'Core', icon: '\u265F\uFE0F' },
    'learn-risk': { tracks: ['core'], level: 'Core', icon: '\u26A0\uFE0F' },
    'learn-partners': { tracks: ['more'], level: 'Reference', icon: '\uD83E\uDD1D' },
    'learn-glossary': { tracks: ['glossary'], level: 'Reference', icon: '\uD83D\uDD24' },
    'learn-calculators': { tracks: ['greeks', 'tools'], level: 'Core', icon: '\uD83E\uDDEE' },
    'learn-calendar': { tracks: ['tools'], level: 'Core', icon: '\uD83D\uDCC5' },
    'learn-planner': { tracks: ['tools', 'pro'], level: 'Advanced', icon: '\uD83D\uDCCB', pro: true },
    'learn-trackrecord': { tracks: ['tools', 'pro'], level: 'Advanced', icon: '\uD83C\uDFC1', pro: true },
    'learn-fearguide': { tracks: ['markets'], level: 'Core', icon: '\uD83D\uDCCA' },
    'learn-practice': { tracks: ['beginner', 'core'], level: 'Beginner', icon: '\uD83D\uDCB5' },
    'learn-invwho': { tracks: ['invests'], level: 'Reference', icon: '\uD83D\uDC65' },
    'learn-invwealth': { tracks: ['invests'], level: 'Reference', icon: '\uD83C\uDFD8\uFE0F' },
    'learn-invretire': { tracks: ['invests'], level: 'Reference', icon: '\uD83C\uDFE6' },
    'learn-invmap': { tracks: ['invests'], level: 'Reference', icon: '\uD83D\uDDFA\uFE0F' },
    'learn-invoptions': { tracks: ['invests'], level: 'Reference', icon: '\u2696\uFE0F' },
    'learn-wheel': { tracks: ['strategies', 'pro'], level: 'Advanced', icon: '\uD83D\uDD01', pro: true },
    'learn-legal': { tracks: ['more'], level: 'Reference', icon: '\u2696\uFE0F' }
  };
  var TRACKS = [
    ['all', 'All'], ['beginner', 'Beginner'], ['core', 'Core Options'], ['greeks', 'Greeks & Math'], ['strategies', 'Strategies'],
    ['pro', 'Pro Playbooks'], ['glossary', 'Glossary'], ['invests', 'Who Invests'], ['tools', 'Tools'], ['markets', 'Markets & Money'], ['more', 'More']
  ];
  var BADGES = [
    { id: 'first', icon: '\uD83C\uDF1F', name: 'First Lesson', rule: 'Complete your first module.', test: function (s) { return count(s.done) >= 1; } },
    { id: 'quizace', icon: '\uD83C\uDFAF', name: 'Quiz Ace', rule: 'Score 100% on 3 module knowledge checks.', test: function (s) { return Object.keys(s.quiz).filter(function (k) { var q = s.quiz[k]; return q && q.total && q.score === q.total; }).length >= 3; } },
    { id: 'greeks', icon: '\u0394', name: 'Greeks Master', rule: 'Complete The Greeks and 8 Areas of Financial Mathematics.', test: function (s) { return !!(s.done['learn-greeks'] && s.done.finmath); } },
    { id: 'strategy', icon: '\u265F\uFE0F', name: 'Strategy Builder', rule: 'Complete Strategies and The Wheel.', test: function (s) { return !!(s.done['learn-strategies'] && s.done['learn-wheel']); } },
    { id: 'track', icon: '\uD83C\uDFC6', name: 'Track Finisher', rule: 'Complete every module in any track.', test: function (s) { return TRACKS.some(function (t) { if (t[0] === 'all') return false; var list = mods.filter(function (m) { return m.tracks.indexOf(t[0]) >= 0; }); return list.length > 0 && list.every(function (m) { return !!s.done[m.id]; }); }); } },
    { id: 'scholar', icon: '\uD83D\uDC51', name: 'Learn Scholar', rule: 'Complete every module in the Learning Hub.', test: function (s) { return mods.length > 0 && mods.every(function (m) { return !!s.done[m.id]; }); } }
  ];
  function count(o) { return Object.keys(o || {}).length; }

  /* ---------- state ---------- */
  var S = load();
  function empty() { return { v: 1, done: {}, quiz: {}, badges: {}, last: '', updatedAt: 0 }; }
  function clean(x) {
    var o = empty(); if (!x || typeof x !== 'object') return o;
    ['done', 'badges'].forEach(function (k) { if (x[k] && typeof x[k] === 'object') Object.keys(x[k]).slice(0, 200).forEach(function (id) { if (/^[a-z0-9-]{1,60}$/.test(id) && +x[k][id] > 0) o[k][id] = +x[k][id]; }); });
    if (x.quiz && typeof x.quiz === 'object') Object.keys(x.quiz).slice(0, 200).forEach(function (id) { var q = x.quiz[id]; if (/^[a-z0-9-]{1,60}$/.test(id) && q && isFinite(q.score) && isFinite(q.total)) o.quiz[id] = { score: Math.max(0, +q.score), total: Math.max(0, +q.total), at: +q.at || 0 }; });
    if (typeof x.last === 'string' && /^[a-z0-9-]{1,60}$/.test(x.last)) o.last = x.last;
    o.updatedAt = +x.updatedAt || 0;
    return o;
  }
  function load() { try { return clean(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (_) { return empty(); } }
  function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) {} }
  function merge(a, b) {
    a = clean(a); b = clean(b); var o = empty();
    ['done', 'badges'].forEach(function (k) { [a, b].forEach(function (s) { Object.keys(s[k]).forEach(function (id) { o[k][id] = Math.max(o[k][id] || 0, s[k][id]); }); }); });
    [a, b].forEach(function (s) { Object.keys(s.quiz).forEach(function (id) { var q = s.quiz[id], p = o.quiz[id]; if (!p || (q.total && q.score / q.total > p.score / p.total) || (q.total && q.score / q.total === p.score / p.total && q.at > p.at)) o.quiz[id] = q; }); });
    var newer = b.updatedAt > a.updatedAt ? b : a; o.last = newer.last || a.last || b.last; o.updatedAt = Math.max(a.updatedAt, b.updatedAt);
    return o;
  }
  var cloudAdopted = false;
  function commit(touch) {
    if (touch !== false) S.updatedAt = Date.now();
    var fresh = evalBadges();
    saveLocal();
    try { if (window.AQAuth && window.AQAuth.learnChanged) window.AQAuth.learnChanged(); } catch (_) {}
    render();
    if (fresh.length) toast('Badge unlocked: ' + fresh.map(function (b) { return b.icon + ' ' + b.name; }).join(', '));
  }
  function evalBadges() {
    var fresh = [];
    BADGES.forEach(function (b) { if (!S.badges[b.id] && b.test(S)) { S.badges[b.id] = Date.now(); fresh.push(b); } });
    return fresh;
  }

  /* ride along in journals/{uid} json.learn.learnHub via the existing AQLearnStore cloud hooks */
  function wrapStore() {
    var LS = window.AQLearnStore; if (!LS || LS.__l2Wrapped) return !!LS;
    LS.__l2Wrapped = true;
    var fc = LS.forCloud, ad = LS.adopt;
    if (typeof fc === 'function') LS.forCloud = function () {
      var v = null; try { v = fc.apply(this, arguments); } catch (_) { v = null; }
      var has = count(S.done) || count(S.quiz) || S.last;
      if (!has) return v;
      var out = {}; if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { out[k] = v[k]; }); else out.v = 1;
      out.learnHub = JSON.parse(JSON.stringify(S));
      return out;
    };
    if (typeof ad === 'function') LS.adopt = function (cloud) {
      var r = ad.apply(this, arguments);
      try {
        if (cloud && cloud.learnHub) { var m = merge(S, cloud.learnHub); if (JSON.stringify(m) !== JSON.stringify(S)) { S = m; evalBadges(); saveLocal(); render(); } }
        cloudAdopted = true;
      } catch (_) {}
      return r;
    };
    var saved = window.AQLearnCloud;
    if (saved && saved.learn && saved.learn.learnHub && window.AQAuth && window.AQAuth.uid && window.AQAuth.uid() === saved.uid) {
      try {
        var initial = merge(S, saved.learn.learnHub);
        if (JSON.stringify(initial) !== JSON.stringify(S)) { S = initial; evalBadges(); saveLocal(); render(); }
        cloudAdopted = true;
      } catch (_) {}
    }
    return true;
  }

  /* ---------- discover modules ---------- */
  function titleOf(node, fallback) {
    var h = node.querySelector('h2, h3, .lh, b');
    var t = h ? (h.childNodes.length ? Array.prototype.map.call(h.childNodes, function (n) { return n.nodeType === 1 && /pill|sp$/.test(n.className || '') ? '' : n.textContent; }).join(' ') : h.textContent) : '';
    t = String(t || '').replace(/\s+/g, ' ').replace(/\s*Sponsored\s*$/i, '').trim();
    return t || fallback;
  }
  function discover() {
    var list = [];
    FIXED.forEach(function (f) { var n = view.querySelector(f.sel); if (!n) return; if (f.srcOnly && !n.querySelector('.hl-tile, button, a') && !(current && current.id === f.id)) return; list.push(make(f.id, n, f)); });
    Array.prototype.forEach.call(view.querySelectorAll('#learnBody > *'), function (n) {
      if (n.id === 'aqArcadeLearn') return;
      var id = n.id || '';
      if (!id) { id = 'x' + list.length; }
      if (byId[id] && byId[id].node === n) { list.push(byId[id]); return; }
      var meta = SECTIONS[id] || { tracks: ['more'], level: 'Reference', icon: '\uD83D\uDCD6' };
      list.push(make(id, n, { title: titleOf(n, id), tracks: meta.tracks, level: meta.level, icon: meta.icon, pro: meta.pro }));
    });
    /* keep catalog order stable: fixed first (in FIXED order), then learnBody order */
    mods = list; byId = {}; mods.forEach(function (m) { byId[m.id] = m; });
    mods.forEach(function (m) {
      if (!m.text) m.text = norm(m.title + ' ' + (m.node.textContent || ''));
      if (!m.words) { var w = (m.node.textContent || '').trim().split(/\s+/).length; m.mins = Math.max(2, Math.round(w / 180)); }
      m.words = true;
    });
  }
  function make(id, node, f) {
    var prev = byId[id];
    if (prev && prev.node === node) return prev;
    return { id: id, node: node, title: f.title, short: f.short || f.title, tracks: f.tracks.slice(), level: f.level, icon: f.icon, pro: !!f.pro, keepHidden: !!f.keepHidden };
  }

  /* ---------- hub DOM ---------- */
  var ui = {};
  function buildHub() {
    hub = el('section', 'l2'); hub.id = 'l2Hub'; hub.setAttribute('aria-label', 'Learning Hub');
    var top = el('div', 'l2-top');
    var prog = el('div', 'l2-prog');
    var ring = el('div', 'l2-ring');
    var svg = document.createElementNS(SVGNS, 'svg'); svg.setAttribute('viewBox', '0 0 54 54'); svg.setAttribute('aria-hidden', 'true');
    var c1 = document.createElementNS(SVGNS, 'circle'); c1.setAttribute('cx', '27'); c1.setAttribute('cy', '27'); c1.setAttribute('r', '23'); c1.setAttribute('class', 'l2-ring-bg');
    var c2 = document.createElementNS(SVGNS, 'circle'); c2.setAttribute('cx', '27'); c2.setAttribute('cy', '27'); c2.setAttribute('r', '23'); c2.setAttribute('class', 'l2-ring-fg');
    var C = 2 * Math.PI * 23; c2.setAttribute('stroke-dasharray', C.toFixed(2)); c2.setAttribute('stroke-dashoffset', C.toFixed(2));
    svg.appendChild(c1); svg.appendChild(c2); ring.appendChild(svg);
    ui.ringFg = c2; ui.ringC = C;
    ui.ringPct = el('b', '', '0%'); ring.appendChild(ui.ringPct);
    var pt = el('div', 'l2-prog-t'); pt.appendChild(el('span', 'l2-kicker', 'Your Progress'));
    ui.progCount = el('b', '', ''); ui.progQuiz = el('small', '', ''); pt.appendChild(ui.progCount); pt.appendChild(ui.progQuiz);
    prog.appendChild(ring); prog.appendChild(pt);

    var bd = el('div', 'l2-badges');
    ui.badgeLbl = el('span', 'l2-badges-lbl', 'Badges');
    ui.badgeStrip = el('div', 'l2-badge-strip'); ui.badgeStrip.setAttribute('aria-hidden', 'true');
    BADGES.forEach(function (b) { var d = el('span', 'l2-badge-dot', b.icon); d.setAttribute('data-badge', b.id); d.title = b.name; ui.badgeStrip.appendChild(d); });
    ui.badgeBtn = btn('l2-badges-btn', 'View badges', 'View Learn badges');
    ui.badgeBtn.addEventListener('click', openBadges);
    bd.appendChild(ui.badgeLbl); bd.appendChild(ui.badgeStrip); bd.appendChild(ui.badgeBtn);

    var sw = el('div', 'l2-search');
    sw.appendChild(el('span', 'l2-search-ic', '\u2315'));
    ui.search = el('input'); ui.search.type = 'search'; ui.search.id = 'l2Search'; ui.search.placeholder = 'Search lessons, strategies, glossary\u2026';
    ui.search.setAttribute('aria-label', 'Search the Learning Hub'); ui.search.autocomplete = 'off';
    ui.search.addEventListener('input', function () { query = ui.search.value; renderGrid(); });
    sw.appendChild(ui.search);
    top.appendChild(prog); top.appendChild(bd); top.appendChild(sw);

    var cont = el('div', 'l2-cont');
    var ct = el('div', 'l2-cont-t'); ct.appendChild(el('span', 'l2-kicker', 'Continue where you left off'));
    ui.contTitle = el('b', '', ''); ui.contMeta = el('small', '', ''); ct.appendChild(ui.contTitle); ct.appendChild(ui.contMeta);
    ui.contBtn = btn('l2-gold', 'Continue \u203A');
    ui.contBtn.addEventListener('click', function () { if (ui.contId) openModule(ui.contId); });
    cont.appendChild(ct); cont.appendChild(ui.contBtn);

    ui.tracks = el('div', 'l2-tracks'); ui.tracks.setAttribute('role', 'group'); ui.tracks.setAttribute('aria-label', 'Learning tracks');
    ui.pills = {};
    TRACKS.forEach(function (t) {
      var p = btn('l2-pill'); p.setAttribute('data-track', t[0]); p.setAttribute('aria-pressed', t[0] === 'all' ? 'true' : 'false');
      p.appendChild(document.createTextNode(t[1])); var n = el('span', 'l2-n', ''); p.appendChild(n); p._n = n;
      p.addEventListener('click', function () { track = t[0]; renderGrid(); });
      ui.tracks.appendChild(p); ui.pills[t[0]] = p;
    });

    ui.grid = el('div', 'l2-grid'); ui.grid.id = 'l2Grid';
    var foot = el('div', 'l2-foot');
    ui.footCount = el('span', '', '');
    var yt = el('a', '', 'Subscribe on YouTube'); yt.href = 'https://www.youtube.com/@ApolloQLabs?sub_confirmation=1'; yt.target = '_blank'; yt.rel = 'noopener';
    foot.appendChild(ui.footCount); foot.appendChild(yt);

    hub.appendChild(top); hub.appendChild(cont); hub.appendChild(ui.tracks); hub.appendChild(ui.grid); hub.appendChild(foot);
    var head = view.querySelector('.learnhead');
    if (head && head.nextSibling) view.insertBefore(hub, head.nextSibling); else view.appendChild(hub);
  }

  function buildDrawer() {
    drawer = el('div'); drawer.id = 'l2Drawer'; drawer.setAttribute('aria-hidden', 'true');
    var back = el('div', 'l2-back'); back.addEventListener('click', closeDrawer);
    var panel = el('div', 'l2-panel'); panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-labelledby', 'l2DTitle');
    var grip = el('div', 'l2-grip'); grip.setAttribute('aria-hidden', 'true');
    var y0 = null;
    grip.addEventListener('touchstart', function (e) { y0 = e.touches[0].clientY; }, { passive: true });
    grip.addEventListener('touchend', function (e) { if (y0 != null && e.changedTouches[0].clientY - y0 > 60) closeDrawer(); y0 = null; }, { passive: true });
    var dh = el('div', 'l2-dhead');
    var dt = el('div', 'l2-dhead-t'); ui.dKicker = el('span', 'l2-kicker', ''); ui.dTitle = el('h2', '', ''); ui.dTitle.id = 'l2DTitle';
    dt.appendChild(ui.dKicker); dt.appendChild(ui.dTitle);
    var nav = el('div', 'l2-dnav');
    ui.prev = btn('l2-ib', '\u2039', 'Previous module'); ui.next = btn('l2-ib', '\u203A', 'Next module'); ui.close = btn('l2-ib', '\u2715', 'Close lesson');
    ui.prev.addEventListener('click', function () { step(-1); }); ui.next.addEventListener('click', function () { step(1); }); ui.close.addEventListener('click', closeDrawer);
    nav.appendChild(ui.prev); nav.appendChild(ui.next); nav.appendChild(ui.close);
    dh.appendChild(dt); dh.appendChild(nav);
    ui.dbody = el('div', 'l2-dbody');
    ui.probox = el('div', 'l2-probox');
    host = el('div', 'l2-host'); host.id = 'l2Host';
    ui.quiz = el('section', 'l2-quiz'); ui.quiz.setAttribute('aria-label', 'Knowledge check');
    ui.dbody.appendChild(ui.probox); ui.dbody.appendChild(host); ui.dbody.appendChild(ui.quiz);
    var df = el('div', 'l2-dfoot');
    ui.doneBtn = btn('l2-ghost l2-done-btn', 'Mark complete');
    ui.doneBtn.addEventListener('click', function () { if (!current) return; if (S.done[current.id]) delete S.done[current.id]; else S.done[current.id] = Date.now(); commit(); syncDone(); });
    ui.practice = btn('l2-ghost', 'Try in Practice');
    ui.practice.addEventListener('click', function () { closeDrawer(); goPractice(); });
    ui.ask = btn('l2-ghost', 'Ask AI');
    ui.ask.addEventListener('click', function () { var m = current; closeDrawer(); askAI(m); });
    df.appendChild(ui.doneBtn); df.appendChild(el('span', 'l2-sp')); df.appendChild(ui.practice); df.appendChild(ui.ask);
    panel.appendChild(grip); panel.appendChild(dh); panel.appendChild(ui.dbody); panel.appendChild(df);
    drawer.appendChild(back); drawer.appendChild(panel);
    document.body.appendChild(drawer);

    badgesEl = el('div'); badgesEl.id = 'l2Badges';
    var bb = el('div', 'l2-back'); bb.addEventListener('click', closeBadges);
    var bp = el('div', 'l2-bpanel'); bp.setAttribute('role', 'dialog'); bp.setAttribute('aria-modal', 'true'); bp.setAttribute('aria-label', 'Learn badges');
    var bh = el('div', 'l2-bhead'); bh.appendChild(el('h2', '', 'Learn Badges'));
    var bc = btn('l2-ib', '\u2715', 'Close badges'); bc.addEventListener('click', closeBadges); bh.appendChild(bc);
    ui.blist = el('div', 'l2-blist');
    bp.appendChild(bh); bp.appendChild(ui.blist); badgesEl.appendChild(bb); badgesEl.appendChild(bp);
    document.body.appendChild(badgesEl);

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (badgesEl.classList.contains('open')) closeBadges();
      else if (drawer.classList.contains('open')) closeDrawer();
    });
  }

  /* ---------- render ---------- */
  function progress() { var d = mods.filter(function (m) { return !!S.done[m.id]; }).length; return { done: d, total: mods.length, pct: mods.length ? Math.round(d * 100 / mods.length) : 0 }; }
  function render() {
    if (!built) return;
    var p = progress();
    ui.ringPct.textContent = p.pct + '%';
    ui.ringFg.setAttribute('stroke-dashoffset', (ui.ringC * (1 - p.pct / 100)).toFixed(2));
    ui.progCount.textContent = p.done + ' of ' + p.total + ' modules';
    var qn = count(S.quiz), perfect = Object.keys(S.quiz).filter(function (k) { return S.quiz[k].total && S.quiz[k].score === S.quiz[k].total; }).length;
    ui.progQuiz.textContent = qn ? qn + ' knowledge checks \u00B7 ' + perfect + ' perfect' : 'Take a knowledge check to start';
    var ub = BADGES.filter(function (b) { return !!S.badges[b.id]; }).length;
    ui.badgeLbl.textContent = 'Badges ' + ub + '/' + BADGES.length;
    Array.prototype.forEach.call(ui.badgeStrip.children, function (d) { d.classList.toggle('on', !!S.badges[d.getAttribute('data-badge')]); });
    renderContinue();
    renderGrid();
    if (badgesEl && badgesEl.classList.contains('open')) renderBadges();
  }
  function continueTarget() {
    if (S.last && byId[S.last] && !S.done[S.last]) return { m: byId[S.last], resume: true };
    var start = S.last && byId[S.last] ? mods.indexOf(byId[S.last]) + 1 : 0;
    for (var i = 0; i < mods.length; i++) { var m = mods[(start + i) % mods.length]; if (!S.done[m.id]) return { m: m, resume: S.last === m.id }; }
    return { m: byId[S.last] || mods[0], resume: true, allDone: true };
  }
  function renderContinue() {
    var c = continueTarget(); if (!c.m) return;
    ui.contId = c.m.id;
    ui.contTitle.textContent = c.m.short;
    ui.contMeta.textContent = c.allDone ? 'All modules complete \u2014 review any time' : c.m.level + ' \u00B7 ' + c.m.mins + ' min' + (S.quiz[c.m.id] ? ' \u00B7 check ' + S.quiz[c.m.id].score + '/' + S.quiz[c.m.id].total : '');
    ui.contBtn.textContent = c.allDone ? 'Review \u203A' : (S.last ? 'Continue \u203A' : 'Start \u203A');
  }
  function matches(m, q) {
    if (!q) return true;
    var words = norm(q).split(' ').filter(Boolean);
    var hay = m.text + ' ' + norm(m.short);
    return words.every(function (w) { return hay.indexOf(w) >= 0; });
  }
  function inTrack(m, t) { return t === 'all' || m.tracks.indexOf(t) >= 0; }
  function renderGrid() {
    TRACKS.forEach(function (t) {
      var p = ui.pills[t[0]]; p.setAttribute('aria-pressed', track === t[0] ? 'true' : 'false');
      p._n.textContent = String(mods.filter(function (m) { return inTrack(m, t[0]); }).length);
    });
    while (ui.grid.firstChild) ui.grid.removeChild(ui.grid.firstChild);
    var shown = mods.filter(function (m) { return inTrack(m, track) && matches(m, query); });
    shown.forEach(function (m) {
      var c = btn('l2-card' + (S.done[m.id] ? ' done' : '')); c.setAttribute('data-mod', m.id);
      c.appendChild(el('span', 'l2-ic', m.icon));
      var t = el('span', 'l2-card-t'); t.appendChild(el('b', '', m.short));
      var meta = el('span', 'l2-meta');
      meta.appendChild(el('span', 'l2-lvl', m.level));
      meta.appendChild(el('span', '', m.mins + ' min'));
      if (m.pro) meta.appendChild(el('span', 'l2-pro', 'PRO'));
      if (S.quiz[m.id]) meta.appendChild(el('span', '', 'Check ' + S.quiz[m.id].score + '/' + S.quiz[m.id].total));
      t.appendChild(meta); c.appendChild(t);
      var ck = el('span', 'l2-check', '\u2713'); ck.setAttribute('aria-label', S.done[m.id] ? 'Completed' : 'Not completed'); c.appendChild(ck);
      c.addEventListener('click', function () { openModule(m.id); });
      ui.grid.appendChild(c);
    });
    if (!shown.length) ui.grid.appendChild(el('div', 'l2-empty', 'No modules match. Try another word or track.'));
    ui.footCount.textContent = shown.length + ' of ' + mods.length + ' modules \u00B7 every lesson, guide, strategy, glossary term and tool is kept';
  }

  /* ---------- drawer: move original node in, move it back on close ---------- */
  function openModule(id) {
    discover();
    var m = byId[id]; if (!m) return;
    if (!drawer) buildDrawer();
    if (current && current !== m) putBack();
    current = m;
    if (!moved || moved.node !== m.node) {
      moved = { node: m.node, parent: m.node.parentNode, next: m.node.nextSibling, hiddenCls: m.node.classList.contains('hidden') };
      host.appendChild(m.node);
      if (m.keepHidden) m.node.classList.remove('hidden');
      if (m.id === 'sim4') parkAnchors(true);
    }
    S.last = m.id; saveLocal();
    ui.dTitle.textContent = m.short;
    ui.dKicker.textContent = m.level + ' \u00B7 ' + m.mins + ' min' + (m.pro ? ' \u00B7 PRO Playbook' : '');
    var i = mods.indexOf(m); ui.prev.disabled = i <= 0; ui.next.disabled = i >= mods.length - 1;
    renderPro(m);
    renderQuiz(m);
    syncDone();
    drawer.classList.add('open'); drawer.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('l2-lock');
    ui.dbody.scrollTop = 0;
    try { ui.close.focus({ preventScroll: true }); } catch (_) {}
    render();
  }
  /* The simulators row is re-anchored before #i5LearnCard by its own arranger whenever that card sits in #view-learn.
     While the row is open in the drawer, park the (hidden) source cards in a holder so the arranger leaves the row alone. */
  var park = null, parked = [];
  function parkAnchors(on) {
    if (on) {
      if (!park) { park = el('div'); park.id = 'l2Park'; park.hidden = true; park.setAttribute('aria-hidden', 'true'); document.body.appendChild(park); }
      ['i5LearnCard', 'hlLearnCard'].forEach(function (id) { var c = $(id); if (c && c.parentNode && c.parentNode !== park) { parked.push({ node: c, parent: c.parentNode, next: c.nextSibling }); park.appendChild(c); } });
    } else {
      parked.forEach(function (x) { if (x.next && x.next.parentNode === x.parent) x.parent.insertBefore(x.node, x.next); else x.parent.appendChild(x.node); });
      parked = [];
    }
  }
  function putBack() {
    if (!moved) return;
    var n = moved.node;
    if (moved.parent) {
      if (moved.next && moved.next.parentNode === moved.parent) moved.parent.insertBefore(n, moved.next); else moved.parent.appendChild(n);
    }
    if (moved.hiddenCls) n.classList.add('hidden');
    if (moved.node.id === 'aqSim4Row') parkAnchors(false);
    moved = null;
  }
  function closeDrawer() {
    if (!drawer || !drawer.classList.contains('open')) return;
    putBack(); current = null;
    drawer.classList.remove('open'); drawer.setAttribute('aria-hidden', 'true');
    if (!badgesEl.classList.contains('open')) document.documentElement.classList.remove('l2-lock');
    render();
  }
  function step(d) { if (!current) return; var i = mods.indexOf(current) + d; if (mods[i]) openModule(mods[i].id); }
  function syncDone() { if (!current) return; var on = !!S.done[current.id]; ui.doneBtn.textContent = on ? '\u2713 Completed' : 'Mark complete'; ui.doneBtn.classList.toggle('on', on); }

  function tier() { try { return window.AQTier && window.AQTier.getTier ? String(window.AQTier.getTier() || 'free').toLowerCase() : 'free'; } catch (_) { return 'free'; } }
  function renderPro(m) {
    while (ui.probox.firstChild) ui.probox.removeChild(ui.probox.firstChild);
    var free = tier() === 'free';
    if (!m.pro) { ui.probox.hidden = true; return; }
    ui.probox.hidden = false;
    var t = el('div'); t.appendChild(el('span', 'l2-kicker', 'PRO+ Playbook'));
    var p = el('p', '', free ? 'Read the full lesson below. Pro adds the Strategy Playbook and automated exit-plan rules, plus the Strategy Playbook Pro Pack in the Store.' : 'Included with your plan: Strategy Playbook and automated exit-plan rules. The Strategy Playbook Pro Pack lives in the Store.');
    t.appendChild(p);
    var b = btn('l2-gold', free ? 'See Pro in Store' : 'Open Store');
    b.addEventListener('click', function () {
      closeDrawer();
      try { if (window.AQTier && window.AQTier.jumpToStore) { window.AQTier.jumpToStore('plan-pro'); return; } } catch (_) {}
      if (window.AQApp && window.AQApp.showTab) window.AQApp.showTab('store'); else location.hash = '#store';
    });
    ui.probox.appendChild(t); ui.probox.appendChild(b);
  }

  function goPractice() {
    try { if (window.AQApp && window.AQApp.showTab) { window.AQApp.showTab('sim'); } else location.hash = '#sim'; } catch (_) { location.hash = '#sim'; }
    try { window.scrollTo({ top: 0, behavior: 'auto' }); } catch (_) {}
  }
  function askAI(m) {
    var q = 'Explain the Learn module "' + (m ? m.short : 'Learn') + '" and give one practice example I can try in the simulator.';
    try {
      if (window.AQAssist && window.AQAssist.open) window.AQAssist.open(); else { var b0 = $('aqaBtn'); if (b0) b0.click(); }
      var inp = document.querySelector('.aqa-panel input[type=text], .aqa-panel input:not([type]), .aqa-panel textarea, .aqa-panel input[type=search]');
      if (inp) {
        inp.value = q;
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        try { inp.focus({ preventScroll: true }); } catch (_) {}
        return;
      }
      if (window.AQAssist && window.AQAssist.ask) { window.AQAssist.ask(q); return; }
    } catch (_) {}
    var b = $('aqaBtn'); if (b) b.click();
  }

  /* ---------- knowledge check (built from existing Course / Daily lesson quizzes, else from the Glossary) ---------- */
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function seeded(seed) { var x = seed || 1; return function () { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) / 4294967296); }; }
  function shuffle(arr, rnd) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function clip(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '\u2026' : s; }
  function bankFor(m) {
    var out = [];
    var C = window.AQ_COURSE;
    if (C && C.levels) C.levels.forEach(function (L) { (L.modules || []).forEach(function (cm) {
      var keys = (cm.links || []).map(function (l) { return Array.isArray(l) ? String(l[0]) : typeof l === 'string' ? l : (l && (l.id || l.sec || l.href || l.target)) || ''; }).map(function (k) { return k.replace(/^#/, '').replace(/^learn-/, ''); });
      var mk = m.id.replace(/^learn-/, '');
      var hit = m.id === 'course' || keys.indexOf(mk) >= 0 || (m.id === 'learn-wheel' && /wheel/i.test(cm.title)) || (m.id === 'stratlab' && /strateg/i.test(cm.title));
      if (!hit) return;
      (cm.quiz || []).forEach(function (q) { if (q && q.q && Array.isArray(q.c) && typeof q.a === 'number') out.push({ q: q.q, opts: q.c.slice(), a: q.a, why: q.e || '' }); });
    }); });
    if (out.length >= 3) return out;
    if (m.id === 'daily' && window.AQDailyLessons) window.AQDailyLessons.forEach(function (d) { (d.quiz || []).forEach(function (q) { if (q && q.q && q.c) out.push({ q: q.q, opts: [q.c].concat(q.w || []), a: 0, why: q.why || '' }); }); });
    if (out.length >= 3) return out;
    /* glossary cloze: terms this module actually uses */
    var gl = Array.prototype.map.call(document.querySelectorAll('#learn-glossary .gitem'), function (g) { var dt = g.querySelector('dt'), dd = g.querySelector('dd'); return dt && dd ? { t: dt.textContent.trim(), d: dd.textContent.trim() } : null; }).filter(function (g) { return g && g.t.length > 2 && g.d.length > 8; });
    var body = ' ' + norm(m.node.textContent) + ' ';
    var used = m.id === 'learn-glossary' ? gl : gl.filter(function (g) { return body.indexOf(' ' + norm(g.t) + ' ') >= 0 || body.indexOf(' ' + norm(g.t) + 's ') >= 0; });
    if (used.length < 3) used = gl;
    used.slice(0, 12).forEach(function (g) {
      var wrong = gl.filter(function (x) { return x.t !== g.t; }).slice(0, 40);
      var rnd = seeded(hash(m.id + g.t));
      var picks = shuffle(wrong, rnd).slice(0, 2).map(function (x) { return clip(x.d, 120) + ' (' + x.t + ')'; });
      out.push({ q: 'In the glossary, which definition matches \u201C' + g.t + '\u201D?', opts: [clip(g.d, 120) + ' (' + g.t + ')'].concat(picks), a: 0, why: g.t + ': ' + clip(g.d, 220) });
    });
    return out;
  }
  var quizState = null;
  function renderQuiz(m) {
    var bank = bankFor(m);
    var rnd = seeded(hash(m.id + ':' + (S.quiz[m.id] ? S.quiz[m.id].at % 7 : 0)));
    var qs = shuffle(bank, seeded(hash(m.id))).slice(0, 3).map(function (q) {
      var order = shuffle(q.opts.map(function (_, i) { return i; }), seeded(hash(m.id + q.q)));
      return { q: q.q, opts: order.map(function (i) { return q.opts[i]; }), a: order.indexOf(q.a), why: q.why };
    });
    quizState = { m: m, qs: qs, i: 0, score: 0, answered: false };
    drawQuiz();
  }
  function drawQuiz() {
    var Q = ui.quiz; while (Q.firstChild) Q.removeChild(Q.firstChild);
    var st = quizState; if (!st) return;
    Q.appendChild(el('span', 'l2-kicker', 'Knowledge Check'));
    Q.appendChild(el('h3', '', 'Quick check: ' + st.m.short));
    if (!st.qs.length) { Q.appendChild(el('p', 'l2-why', 'No check for this module yet. Use Mark complete when you finish reading.')); return; }
    if (st.i >= st.qs.length) {
      var prev = S.quiz[st.m.id];
      Q.appendChild(el('p', 'l2-qq', 'Score: ' + st.score + ' / ' + st.qs.length + (prev ? ' \u00B7 best ' + prev.score + ' / ' + prev.total : '')));
      var again = btn('l2-ghost', 'Try again'); again.addEventListener('click', function () { renderQuiz(st.m); });
      Q.appendChild(again);
      return;
    }
    var q = st.qs[st.i];
    Q.appendChild(el('p', 'l2-why', 'Question ' + (st.i + 1) + ' of ' + st.qs.length));
    Q.appendChild(el('p', 'l2-qq', q.q));
    var opts = el('div', 'l2-opts');
    q.opts.forEach(function (o, i) {
      var b = btn('l2-opt', o); b.setAttribute('data-i', String(i));
      b.addEventListener('click', function () {
        if (st.answered) return; st.answered = true;
        Array.prototype.forEach.call(opts.children, function (c, j) { c.disabled = true; if (j === q.a) c.classList.add('right'); });
        if (i === q.a) st.score++; else b.classList.add('wrong');
        if (q.why) Q.appendChild(el('p', 'l2-why', q.why));
        var foot = el('div', 'l2-qfoot');
        var nx = btn('l2-gold', st.i + 1 < st.qs.length ? 'Next question' : 'See score');
        nx.addEventListener('click', function () {
          st.i++; st.answered = false;
          if (st.i >= st.qs.length) {
            var p = S.quiz[st.m.id];
            if (!p || st.score / st.qs.length >= (p.total ? p.score / p.total : 0)) S.quiz[st.m.id] = { score: st.score, total: st.qs.length, at: Date.now() };
            if (st.score * 3 >= st.qs.length * 2) S.done[st.m.id] = S.done[st.m.id] || Date.now();
            commit(); syncDone();
          }
          drawQuiz();
        });
        foot.appendChild(nx); Q.appendChild(foot);
      });
      opts.appendChild(b);
    });
    Q.appendChild(opts);
  }

  /* ---------- badges ---------- */
  function renderBadges() {
    var L = ui.blist; while (L.firstChild) L.removeChild(L.firstChild);
    BADGES.forEach(function (b) {
      var on = !!S.badges[b.id];
      var r = el('div', 'l2-brow' + (on ? ' on' : '')); r.setAttribute('data-badge', b.id);
      r.appendChild(el('span', 'l2-badge-dot' + (on ? ' on' : ''), b.icon));
      var t = el('div'); t.appendChild(el('b', '', b.name)); t.appendChild(el('small', '', b.rule)); r.appendChild(t);
      r.appendChild(el('span', 'l2-bstate', on ? 'Unlocked' : 'Locked'));
      L.appendChild(r);
    });
  }
  function openBadges() { if (!badgesEl) buildDrawer(); renderBadges(); badgesEl.classList.add('open'); document.documentElement.classList.add('l2-lock'); }
  function closeBadges() { badgesEl.classList.remove('open'); if (!drawer.classList.contains('open')) document.documentElement.classList.remove('l2-lock'); }

  var toastEl = null, toastT = 0;
  function toast(msg) {
    if (!toastEl) { toastEl = el('div', 'l2-toast'); toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { toastEl.hidden = true; }, 4200);
  }

  /* ---------- deep links & legacy nav: open the matching module in the drawer ---------- */
  function idFromHash() {
    var h = (location.hash || '').replace(/^#/, '');
    if (!h || h === 'learn') return '';
    if (h === 'course') return 'course';
    if (h.indexOf('learn-') === 0 && byId[h]) return h;
    return '';
  }
  function hookNav() {
    document.addEventListener('click', function (e) {
      if (!built || !view.classList.contains('l2-on')) return;
      var t = e.target && e.target.closest ? e.target.closest('#learnNav button, #lnav2 button, #lnav2 a, #view-learn a[href^="#learn-"], .lnb-open, [data-learn-open]') : null;
      if (!t || hub.contains(t) || (drawer && drawer.contains(t) && !host.contains(t))) return;
      if (t.id === 'lnavAll' || t.classList.contains('lnav2-segbtn')) return;
      var label = norm(t.textContent).replace(/[^a-z0-9$ &]/g, '').trim();
      var href = (t.getAttribute('href') || '').replace(/^#/, '');
      var m = null;
      if (href && byId[href]) m = byId[href];
      else if (label === 'course') m = byId.course;
      else m = mods.filter(function (x) { return norm(x.title).replace(/[^a-z0-9$ &]/g, '').trim() === label || norm(x.short) === label; })[0];
      if (!m) return;
      e.preventDefault(); e.stopPropagation();
      openModule(m.id);
    }, true);
    window.addEventListener('hashchange', function () { setTimeout(function () {
      var id = idFromHash();
      if (id && byId[id] && document.body.getAttribute('data-tab') === 'learn') { openModule(id); return; }
      var h = location.hash || '';
      var learnHash = h === '' || h === '#' || h === '#learn' || /^#learn-/.test(h) || h === '#course';
      if (!learnHash || document.body.getAttribute('data-tab') !== 'learn') {
        if (drawer && drawer.classList.contains('open')) closeDrawer();
        if (badgesEl && badgesEl.classList.contains('open')) closeBadges();
      }
    }, 150); });
    document.addEventListener('aq:tabshow', function () { setTimeout(function () {
      if (document.body.getAttribute('data-tab') === 'learn') return;
      if (drawer && drawer.classList.contains('open')) closeDrawer();
      if (badgesEl && badgesEl.classList.contains('open')) closeBadges();
    }, 0); });
  }

  /* ---------- boot ---------- */
  function boot() {
    view = $('view-learn'); if (!view || built) return;
    buildHub(); buildDrawer(); built = true;
    view.classList.add('l2-on');
    discover();
    wrapStore();
    var tries = 0, iv = setInterval(function () { tries++; if (wrapStore() || tries > 40) clearInterval(iv); }, 250);
    hookNav();
    render();
    var pending = false;
    if (window.MutationObserver) new MutationObserver(function () {
      if (pending) return; pending = true;
      setTimeout(function () {
        pending = false;
        var before = mods.length;
        discover();
        if (mods.length !== before) render();
        if (current && moved && moved.node.parentNode !== host && drawer.classList.contains('open')) {
          // The Learn hub repaints by replacing #aqLearnHub; follow the replacement instead of putting the detached old copy back.
          var repl = moved.node.id ? document.getElementById(moved.node.id) : null;
          if (!moved.node.isConnected && repl && repl !== moved.node) { moved.node = repl; current.node = repl; var mm = mods.filter(function (x) { return x.id === current.id; })[0]; if (mm) mm.node = repl; }
          if (moved.node.parentNode !== host) host.appendChild(moved.node);
        }
      }, 60);
    }).observe(view, { childList: true, subtree: true });
    window.addEventListener('storage', function (e) { if (e.key === KEY) { S = load(); render(); } });
    document.addEventListener('aq:tabshow', function () { discover(); render(); });
    setTimeout(function () { discover(); render(); var id = idFromHash(); if (id && byId[id] && document.body.getAttribute('data-tab') === 'learn') openModule(id); }, 1500);
    window.AQLearn2 = {
      open: openModule, close: closeDrawer, state: function () { return JSON.parse(JSON.stringify(S)); },
      modules: function () { return mods.map(function (m) { return { id: m.id, title: m.short, tracks: m.tracks, pro: m.pro }; }); },
      setTrack: function (t) { track = t; renderGrid(); }
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 0); });
  else setTimeout(boot, 0);
  window.addEventListener('load', function () { setTimeout(boot, 300); });
})();
