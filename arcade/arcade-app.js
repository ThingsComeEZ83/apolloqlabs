/* ApolloQLabs 2.0 In-App Arcade — World Corporations, Question-Powered Battleships, Apollo Family TCG
   60 FPS Delta-Time Canvas FX + Web Audio SFX + Firestore Streaks/Milestones/Verified Pro Days */
(function () {
  'use strict';
  if (window.AQArcadeApp) return;

  // ===== STRICT COPY & DATE HELPERS (America/Chicago) =====
  function ctDateParts(d) {
    var parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short'
    }).formatToParts(d || new Date());
    var map = {};
    parts.forEach(function (p) { map[p.type] = p.value; });
    return map;
  }
  function ctDayKey(d) {
    var m = ctDateParts(d);
    return m.year + '-' + m.month + '-' + m.day;
  }
  function ctWeekKey() {
    var now = new Date();
    var m = ctDateParts(now);
    var wd = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 }[m.weekday] || 0;
    var mon = new Date(now.getTime() - wd * 86400000);
    return ctDayKey(mon);
  }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ===== STYLIZED VECTOR CRESTS FOR JOE & JEN (NO REALISTIC FACES) =====
  function crestSvg(who, size) {
    var s = size || 64;
    if (who === 'joe') {
      return '<svg viewBox="0 0 80 80" width="' + s + '" height="' + s + '" aria-label="Joe Commander Crest">' +
        '<defs><linearGradient id="joeG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f5c65c"/><stop offset="100%" stop-color="#c48a14"/></linearGradient></defs>' +
        '<rect width="80" height="80" rx="16" fill="#081126"/>' +
        '<polygon points="40,8 68,24 68,56 40,72 12,56 12,24" fill="#0d1b3a" stroke="url(#joeG)" stroke-width="2.6"/>' +
        '<circle cx="40" cy="40" r="20" fill="none" stroke="#38bdf8" stroke-opacity=".45" stroke-width="1.5"/>' +
        '<path d="M26 52 L35 28 L45 28 L54 52 M31 43 L49 43" fill="none" stroke="url(#joeG)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<circle cx="40" cy="18" r="2.8" fill="#f5c65c"/>' +
        '</svg>';
    }
    return '<svg viewBox="0 0 80 80" width="' + s + '" height="' + s + '" aria-label="Jen Strategist Crest">' +
      '<defs><linearGradient id="jenG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fda4af"/><stop offset="100%" stop-color="#f0b93a"/></linearGradient></defs>' +
      '<rect width="80" height="80" rx="16" fill="#0b1126"/>' +
      '<polygon points="40,8 70,40 40,72 10,40" fill="#141a38" stroke="url(#jenG)" stroke-width="2.6"/>' +
      '<circle cx="40" cy="40" r="18" fill="none" stroke="#fda4af" stroke-opacity=".55" stroke-width="1.5"/>' +
      '<path d="M30 28 L50 28 M42 28 L42 46 C42 52 34 54 30 49" fill="none" stroke="url(#jenG)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="40" cy="16" r="2.8" fill="#fda4af"/>' +
      '</svg>';
  }

  function avatarMarkup(who, alt) {
    if (who === 'joey') return '<img src="arcade/assets/joey.webp" alt="' + esc(alt || 'Joey') + '" decoding="async">';
    if (who === 'jupiter') return '<img src="arcade/assets/jupiter.webp" alt="' + esc(alt || 'Jupiter') + '" decoding="async">';
    if (who === 'jupiter-alt') return '<img src="arcade/assets/jupiter-alt.webp" alt="' + esc(alt || 'Jupiter') + '" decoding="async">';
    if (who === 'duo') return '<img src="arcade/assets/joey-jupiter.webp" alt="' + esc(alt || 'Joey and Jupiter') + '" decoding="async">';
    return crestSvg(who, 72);
  }

  // ===== WEB AUDIO SYNTHESIZED SFX (TOGGLEABLE MUTE) =====
  var SFX = (function () {
    var ctx = null, muted = false;
    try { muted = localStorage.getItem('aq.arcade.muted') === '1'; } catch (_) {}
    function ensure() {
      if (muted) return null;
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) try { ctx = new AC(); } catch (_) {}
      }
      if (ctx && ctx.state === 'suspended') try { ctx.resume(); } catch (_) {}
      return ctx;
    }
    function tone(freq, dur, type, gain, freq2) {
      var c = ensure(); if (!c) return;
      try {
        var now = c.currentTime;
        var o = c.createOscillator();
        var g = c.createGain();
        o.type = type || 'triangle';
        o.frequency.setValueAtTime(freq, now);
        if (freq2) o.frequency.exponentialRampToValueAtTime(freq2, now + dur);
        g.gain.setValueAtTime(gain || 0.08, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        o.connect(g); g.connect(c.destination);
        o.start(now); o.stop(now + dur + 0.01);
      } catch (_) {}
    }
    return {
      isMuted: function () { return muted; },
      toggle: function () {
        muted = !muted;
        try { localStorage.setItem('aq.arcade.muted', muted ? '1' : '0'); } catch (_) {}
        return muted;
      },
      play: function (kind) {
        if (muted) return;
        if (kind === 'click') tone(520, 0.05, 'sine', 0.04, 680);
        else if (kind === 'takeover') { tone(320, 0.14, 'sawtooth', 0.07, 640); setTimeout(function () { tone(660, 0.18, 'triangle', 0.08, 880); }, 70); }
        else if (kind === 'radar') tone(920, 0.24, 'sine', 0.06, 1320);
        else if (kind === 'fire') tone(380, 0.12, 'sawtooth', 0.06, 140);
        else if (kind === 'hit') { tone(180, 0.20, 'square', 0.09, 55); tone(540, 0.12, 'triangle', 0.05, 220); }
        else if (kind === 'miss') tone(260, 0.14, 'sine', 0.05, 160);
        else if (kind === 'sunk') { tone(150, 0.34, 'sawtooth', 0.11, 42); setTimeout(function () { tone(440, 0.22, 'triangle', 0.07, 660); }, 110); }
        else if (kind === 'slam') tone(210, 0.15, 'square', 0.08, 78);
        else if (kind === 'crit') { tone(587, 0.12, 'triangle', 0.09, 880); setTimeout(function () { tone(1174, 0.18, 'sine', 0.08, 1318); }, 80); }
        else if (kind === 'pack') { tone(440, 0.12, 'triangle', 0.08, 660); setTimeout(function () { tone(660, 0.14, 'triangle', 0.08, 880); }, 90); setTimeout(function () { tone(880, 0.26, 'sine', 0.09, 1320); }, 180); }
        else if (kind === 'dice') { tone(360, 0.05, 'triangle', 0.06, 540); setTimeout(function () { tone(480, 0.06, 'triangle', 0.06, 680); }, 45); }
        else if (kind === 'prize') { [587, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, 0.16, 'triangle', 0.08); }, i * 65); }); }
        else if (kind === 'win') { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, 0.20, 'triangle', 0.08); }, i * 90); }); }
      }
    };
  })();

  // ===== 60 FPS DELTA-TIME CANVAS FX ENGINE =====
  function createFXEngine() {
    var canvas = null, ctx = null, rafId = 0, lastTs = 0, running = false;
    var particles = [], rings = [], arcs = [], floats = [], radarAngle = 0, showRadar = false;
    var w = 1, h = 1;

    function resize() {
      if (!canvas) return;
      var r = canvas.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height;
      var tw = Math.round(w * dpr), th = Math.round(h * dpr);
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw; canvas.height = th;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function tick(ts) {
      if (!running) { rafId = 0; return; }
      if (document.hidden) { lastTs = ts; rafId = requestAnimationFrame(tick); return; }
      var dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
      lastTs = ts;
      if (ctx) {
        ctx.clearRect(0, 0, w, h);
        // Optional 60 FPS Radar Sweep Beam (Battleships)
        if (showRadar && w > 20 && h > 20) {
          radarAngle = (radarAngle + dt * 1.45) % (Math.PI * 2);
          var cx = w * 0.5, cy = h * 0.5, rad = Math.hypot(cx, cy);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(radarAngle);
          var grad = ctx.createLinearGradient(0, 0, rad, 0);
          grad.addColorStop(0, 'rgba(56,189,248,0.16)');
          grad.addColorStop(1, 'rgba(56,189,248,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, rad, -0.26, 0.04);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(240,185,58,0.30)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(rad, 0);
          ctx.stroke();
          ctx.restore();
        }
        // Pulse / Missile Arcs
        for (var i = arcs.length - 1; i >= 0; i--) {
          var a = arcs[i];
          a.t += dt / a.dur;
          if (a.t >= 1) { arcs.splice(i, 1); continue; }
          var p = a.t;
          var mx = (a.x1 + a.x2) * 0.5;
          var my = Math.min(a.y1, a.y2) - a.lift;
          var cxp = (1 - p) * (1 - p) * a.x1 + 2 * (1 - p) * p * mx + p * p * a.x2;
          var cyp = (1 - p) * (1 - p) * a.y1 + 2 * (1 - p) * p * my + p * p * a.y2;
          ctx.save();
          ctx.strokeStyle = a.color;
          ctx.globalAlpha = 1 - p * 0.5;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(a.x1, a.y1);
          ctx.quadraticCurveTo(mx, my, cxp, cyp);
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(cxp, cyp, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        // Shockwave / Sonar / Water Rings
        for (var j = rings.length - 1; j >= 0; j--) {
          var rg = rings[j];
          rg.t += dt / rg.dur;
          if (rg.t >= 1) { rings.splice(j, 1); continue; }
          var rNow = rg.r0 + (rg.r1 - rg.r0) * rg.t;
          ctx.save();
          ctx.strokeStyle = rg.color;
          ctx.globalAlpha = (1 - rg.t) * 0.9;
          ctx.lineWidth = rg.lw * (1 - rg.t * 0.5);
          ctx.beginPath();
          ctx.arc(rg.x, rg.y, rNow, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        // Particles
        for (var k = particles.length - 1; k >= 0; k--) {
          var pt = particles[k];
          pt.t += dt / pt.dur;
          if (pt.t >= 1) { particles.splice(k, 1); continue; }
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vy += pt.g * dt;
          ctx.save();
          ctx.globalAlpha = 1 - pt.t;
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.sz * (1 - pt.t * 0.4), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        // Floating Combat Numbers
        for (var f = floats.length - 1; f >= 0; f--) {
          var fl = floats[f];
          fl.t += dt / fl.dur;
          if (fl.t >= 1) { floats.splice(f, 1); continue; }
          fl.y -= 36 * dt;
          ctx.save();
          ctx.globalAlpha = 1 - fl.t;
          ctx.font = '800 18px Roboto, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = fl.color;
          ctx.fillText(fl.text, fl.x, fl.y);
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(tick);
    }

    return {
      attach: function (el, opts) {
        this.stop();
        canvas = el;
        ctx = canvas ? canvas.getContext('2d') : null;
        showRadar = !!(opts && opts.radar);
        particles.length = 0; rings.length = 0; arcs.length = 0; floats.length = 0;
        if (!canvas || !ctx) return;
        resize();
        running = true;
        lastTs = 0;
        if (!rafId) rafId = requestAnimationFrame(tick);
      },
      resize: resize,
      stop: function () {
        running = false;
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
        canvas = null; ctx = null;
      },
      burst: function (nx, ny, color, count, speed) {
        var x = nx * w, y = ny * h, n = count || 18, sp = speed || 140;
        for (var i = 0; i < n; i++) {
          var ang = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.4;
          var v = sp * (0.4 + Math.random() * 0.8);
          particles.push({
            x: x, y: y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v,
            g: 95, sz: 2.2 + Math.random() * 2.6, color: color || '#f5c65c', t: 0, dur: 0.45 + Math.random() * 0.35
          });
        }
      },
      ring: function (nx, ny, color, r1, dur) {
        rings.push({ x: nx * w, y: ny * h, r0: 6, r1: r1 || 56, color: color || '#f5c65c', lw: 3, t: 0, dur: dur || 0.48 });
      },
      arc: function (nx1, ny1, nx2, ny2, color, dur) {
        arcs.push({ x1: nx1 * w, y1: ny1 * h, x2: nx2 * w, y2: ny2 * h, lift: 42, color: color || '#f5c65c', t: 0, dur: dur || 0.36 });
      },
      floatText: function (nx, ny, text, color) {
        floats.push({ x: nx * w, y: ny * h, text: text, color: color || '#f5c65c', t: 0, dur: 0.85 });
      }
    };
  }

  function triggerShake(el) {
    if (!el) return;
    el.classList.remove('aqa-shake');
    void el.offsetWidth;
    el.classList.add('aqa-shake');
  }

  // ===== FIRESTORE SESSION SYNC + REWARDS + VERIFIED PRO DAYS =====
  var LOCAL_KEY = 'apolloqlabs.arcade.v2';
  var STARTER_CARDS = ['joe-1', 'jen-1', 'joey-1', 'jupiter-1'];

  function defaultState() {
    return {
      coins: 250,
      xp: 0,
      level: 1,
      collection: STARTER_CARDS.slice(),
      deck: ['joe-1', 'joey-1', 'jupiter-1'],
      stats: { corpWins: 0, shipWins: 0, shipCorrect: 0, shipTotal: 0, tcgWins: 0, packsOpened: 0 },
      streakDays: 0,
      streakDay: '',
      weekKey: ctWeekKey(),
      weekStats: { shipCorrect: 0, shipTotal: 0, wins: 0 },
      practiceTrades: 0,
      proDaysEarned: 0,
      proUntil: 0,
      milestones: { shipMastery: false, champWin: false, streakPractice: false },
      updatedAt: Date.now()
    };
  }

  var Store = (function () {
    var state = defaultState();
    var listeners = [];
    var fbCfg = null;
    var cachedToken = { token: '', exp: 0, uid: '' };

    try {
      var raw = localStorage.getItem(LOCAL_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          state = Object.assign(defaultState(), parsed);
          state.stats = Object.assign(defaultState().stats, parsed.stats || {});
          state.weekStats = Object.assign(defaultState().weekStats, parsed.weekStats || {});
          state.milestones = Object.assign(defaultState().milestones, parsed.milestones || {});
          if (!Array.isArray(state.collection) || state.collection.length < 3) state.collection = STARTER_CARDS.slice();
          if (!Array.isArray(state.deck) || state.deck.length !== 3) state.deck = ['joe-1', 'joey-1', 'jupiter-1'];
        }
      }
    } catch (_) {}

    function resetWeekIfNeeded() {
      var wk = ctWeekKey();
      if (state.weekKey !== wk) {
        state.weekKey = wk;
        state.weekStats = { shipCorrect: 0, shipTotal: 0, wins: 0 };
        state.proDaysEarned = 0;
        state.milestones = { shipMastery: false, champWin: false, streakPractice: false };
      }
    }
    resetWeekIfNeeded();

    function emit() {
      try { localStorage.setItem(LOCAL_KEY, JSON.stringify(state)); } catch (_) {}
      listeners.forEach(function (fn) { try { fn(state); } catch (_) {} });
      if (window.AQArcadeBridge && window.AQArcadeBridge.refreshCards) {
        try { window.AQArcadeBridge.refreshCards(); } catch (_) {}
      }
    }

    function detectFirebaseConfig() {
      if (fbCfg) return fbCfg;
      try {
        if (window.firebase && window.firebase.apps && window.firebase.apps.length) {
          var o = window.firebase.apps[0].options || {};
          if (o.apiKey && o.projectId) { fbCfg = { apiKey: o.apiKey, projectId: o.projectId }; return fbCfg; }
        }
      } catch (_) {}
      try {
        var scripts = document.querySelectorAll('script');
        for (var i = 0; i < scripts.length; i++) {
          var tx = scripts[i].textContent || '';
          var mApi = /apiKey["']?s*:s*["']([^"']+)["']/.exec(tx);
          var mProj = /projectId["']?s*:s*["']([a-z0-9-]+)["']/.exec(tx);
          if (mApi && mProj) { fbCfg = { apiKey: mApi[1], projectId: mProj[1] }; return fbCfg; }
        }
      } catch (_) {}
      return null;
    }

    function readAuthSession() {
      try {
        var raw = localStorage.getItem('apolloqlabs.auth.v1');
        if (!raw) return null;
        var s = JSON.parse(raw);
        if (s && s.r && s.u) return s;
      } catch (_) {}
      return null;
    }

    function getIdToken() {
      var auth = readAuthSession();
      var cfg = detectFirebaseConfig();
      if (!auth || !cfg) return Promise.resolve(null);
      if (cachedToken.token && cachedToken.uid === auth.u && Date.now() < cachedToken.exp - 60000) {
        return Promise.resolve({ idToken: cachedToken.token, uid: auth.u, cfg: cfg });
      }
      return fetch('https://securetoken.googleapis.com/v1/token?key=' + encodeURIComponent(cfg.apiKey), {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(auth.r)
      }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j || !j.id_token) return null;
        cachedToken = { token: j.id_token, uid: auth.u, exp: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
        return { idToken: j.id_token, uid: auth.u, cfg: cfg };
      }).catch(function () { return null; });
    }

    function fsBase(cfg) {
      return 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(cfg.projectId) + '/databases/(default)/documents';
    }

    function evaluateVerifiedProDays() {
      resetWeekIfNeeded();
      var earned = 0;
      var acc = state.weekStats.shipTotal >= 10 ? (state.weekStats.shipCorrect / state.weekStats.shipTotal) : 0;
      if (state.weekStats.shipTotal >= 10 && acc >= 0.8) state.milestones.shipMastery = true;
      if (state.weekStats.wins >= 1) state.milestones.champWin = true;
      if (state.streakDays >= 3 && state.practiceTrades >= 1) state.milestones.streakPractice = true;

      if (state.milestones.shipMastery) earned++;
      if (state.milestones.champWin) earned++;
      if (state.milestones.streakPractice) earned++;
      earned = Math.min(3, earned);

      if (earned > state.proDaysEarned) {
        var delta = earned - state.proDaysEarned;
        state.proDaysEarned = earned;
        var base = Math.max(Date.now(), state.proUntil || 0);
        state.proUntil = base + delta * 86400000;
      }
    }

    function syncPull() {
      return getIdToken().then(function (auth) {
        if (!auth) return;
        var headers = { Authorization: 'Bearer ' + auth.idToken };
        // Read journals/{uid} (merge) + read-only check of simAccounts/{uid} for verified practice trades
        var jUrl = fsBase(auth.cfg) + '/journals/' + encodeURIComponent(auth.uid);
        var sUrl = fsBase(auth.cfg) + '/simAccounts/' + encodeURIComponent(auth.uid);
        return Promise.all([
          fetch(jUrl, { headers: headers }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
          fetch(sUrl, { headers: headers }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
        ]).then(function (res) {
          var jDoc = res[0], sDoc = res[1];
          // Read-only count of verified practice trades
          var pCount = 0;
          try {
            var sJson = sDoc && sDoc.fields && sDoc.fields.json && sDoc.fields.json.stringValue;
            if (sJson) {
              var so = JSON.parse(sJson);
              if (Array.isArray(so.trades)) pCount += so.trades.length;
              if (Array.isArray(so.positions)) pCount += so.positions.length;
            }
          } catch (_) {}
          try {
            var jJson = jDoc && jDoc.fields && jDoc.fields.json && jDoc.fields.json.stringValue;
            if (jJson) {
              var jo = JSON.parse(jJson);
              if (Array.isArray(jo.trades)) pCount = Math.max(pCount, jo.trades.length);
              if (jo.arcade && typeof jo.arcade === 'object' && (jo.arcade.updatedAt || 0) > (state.updatedAt || 0)) {
                state = Object.assign(defaultState(), jo.arcade);
              }
            }
          } catch (_) {}
          if (pCount > state.practiceTrades) state.practiceTrades = pCount;
          evaluateVerifiedProDays();
          emit();
        });
      });
    }

    function syncPush() {
      state.updatedAt = Date.now();
      state.level = 1 + Math.floor((state.xp || 0) / 180);
      evaluateVerifiedProDays();
      emit();
      return getIdToken().then(function (auth) {
        if (!auth) return;
        var headers = { Authorization: 'Bearer ' + auth.idToken, 'Content-Type': 'application/json' };
        var jUrl = fsBase(auth.cfg) + '/journals/' + encodeURIComponent(auth.uid);
        // Fetch existing journals/{uid}.json first so we PRESERVE all existing keys
        return fetch(jUrl, { headers: { Authorization: 'Bearer ' + auth.idToken } })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (doc) {
            var existing = {};
            try {
              var str = doc && doc.fields && doc.fields.json && doc.fields.json.stringValue;
              if (str) existing = JSON.parse(str);
            } catch (_) {}
            existing.arcade = state;
            existing.streak = state.streakDays;
            existing.streakDay = state.streakDay;
            return fetch(jUrl + '?updateMask.fieldPaths=json', {
              method: 'PATCH',
              headers: headers,
              body: JSON.stringify({ fields: { json: { stringValue: JSON.stringify(existing) } } })
            });
          })
          .then(function () {
            if (!state.streakDay) return;
            var pUrl = fsBase(auth.cfg) + '/publicProfiles/' + encodeURIComponent(auth.uid) + '?updateMask.fieldPaths=streak&updateMask.fieldPaths=streakDay';
            return fetch(pUrl, {
              method: 'PATCH',
              headers: headers,
              body: JSON.stringify({
                fields: {
                  streak: { integerValue: String(state.streakDays || 0) },
                  streakDay: { stringValue: state.streakDay }
                }
              })
            });
          })
          .catch(function () {});
      });
    }

    function creditDailyStreak() {
      var today = ctDayKey();
      if (state.streakDay === today) return;
      var yest = ctDayKey(new Date(Date.now() - 86400000));
      state.streakDays = (state.streakDay === yest) ? (state.streakDays + 1) : 1;
      state.streakDay = today;
    }

    return {
      get: function () { resetWeekIfNeeded(); return state; },
      subscribe: function (fn) { listeners.push(fn); },
      syncPull: syncPull,
      getIdToken: getIdToken,
      fsBase: fsBase,
      award: function (coins, xp, opts) {
        resetWeekIfNeeded();
        state.coins = Math.max(0, (state.coins || 0) + (coins || 0));
        state.xp = (state.xp || 0) + (xp || 0);
        if (opts && opts.streak) creditDailyStreak();
        if (opts && opts.corpWin) { state.stats.corpWins++; state.weekStats.wins++; }
        if (opts && opts.shipWin) { state.stats.shipWins++; state.weekStats.wins++; }
        if (opts && opts.tcgWin) { state.stats.tcgWins++; state.weekStats.wins++; }
        if (opts && opts.shipQ) {
          state.stats.shipTotal++; state.weekStats.shipTotal++;
          if (opts.shipCorrect) { state.stats.shipCorrect++; state.weekStats.shipCorrect++; }
        }
        syncPush();
      },
      spendCoins: function (n) {
        if (state.coins < n) return false;
        state.coins -= n;
        syncPush();
        return true;
      },
      addCard: function (cardId) {
        var dup = state.collection.indexOf(cardId) >= 0;
        if (!dup) state.collection.push(cardId);
        else state.coins += 35;
        state.stats.packsOpened = state.stats.packsOpened || 0;
        syncPush();
        return dup;
      },
      setDeck: function (deckIds) {
        if (Array.isArray(deckIds) && deckIds.length === 3) {
          state.deck = deckIds.slice();
          syncPush();
        }
      }
    };
  })();

  // ===== FIRESTORE MULTIPLAYER ROOM HELPER (WITH GRACEFUL OFFLINE FALLBACK) =====
  var Rooms = {
    create: function (gameKey, payload) {
      var code = '';
      var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      for (var i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
      return Store.getIdToken().then(function (auth) {
        if (!auth) return { ok: false, code: code, mode: 'local', msg: 'Room ' + code + ' created (Offline/AI fallback — sign in for live Firestore sync).' };
        var url = Store.fsBase(auth.cfg) + '/arcadeRooms/' + encodeURIComponent(gameKey + '_' + code);
        return fetch(url, {
          method: 'PATCH',
          headers: { Authorization: 'Bearer ' + auth.idToken, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fields: {
              game: { stringValue: gameKey },
              code: { stringValue: code },
              host: { stringValue: auth.uid },
              state: { stringValue: JSON.stringify(payload || {}) },
              updatedAt: { integerValue: String(Date.now()) }
            }
          })
        }).then(function (r) {
          if (!r.ok) return { ok: false, code: code, mode: 'local', msg: 'Room ' + code + ' active in local mode (Firestore rules guard arcadeRooms).' };
          return { ok: true, code: code, mode: 'firestore', msg: 'Live Room ' + code + ' synced via Firestore!' };
        }).catch(function () {
          return { ok: false, code: code, mode: 'local', msg: 'Room ' + code + ' active in local mode.' };
        });
      });
    },
    join: function (gameKey, code) {
      var clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      if (clean.length < 3) return Promise.resolve({ ok: false, msg: 'Enter a valid 4-letter room code.' });
      return Store.getIdToken().then(function (auth) {
        if (!auth) return { ok: false, mode: 'local', msg: 'Joined ' + clean + ' in local practice mode (sign in for live sync).' };
        var url = Store.fsBase(auth.cfg) + '/arcadeRooms/' + encodeURIComponent(gameKey + '_' + clean);
        return fetch(url, { headers: { Authorization: 'Bearer ' + auth.idToken } })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (doc) {
            if (!doc || !doc.fields) return { ok: false, mode: 'local', msg: 'Room ' + clean + ' not found — switched to AI rival match.' };
            return { ok: true, mode: 'firestore', code: clean, state: doc.fields.state ? doc.fields.state.stringValue : '{}', msg: 'Connected to Firestore Room ' + clean + '!' };
          }).catch(function () {
            return { ok: false, mode: 'local', msg: 'Offline fallback active for Room ' + clean + '.' };
          });
      });
    }
  };

  // =========================================================================
  // GAME 1: WORLD CORPORATIONS (Faithful Classic RISK + Corporate/Family Twist)
  // =========================================================================
  var WC_COMMANDERS = [
    { id: 'joe', name: 'Joe', title: 'Quant Founder', color: '#f0b93a', bg: 'rgba(240,185,58,.24)', perk: '+1 Reinforce on 8+ hubs' },
    { id: 'jen', name: 'Jen', title: 'Chief Strategist', color: '#fb7185', bg: 'rgba(251,113,133,.24)', perk: 'Strong Fortify Control' },
    { id: 'joey', name: 'Joey', title: 'Venkman Striker', color: '#38bdf8', bg: 'rgba(56,189,248,.24)', perk: 'Bold Blitz Momentum' },
    { id: 'jupiter', name: 'Jupiter', title: 'Alpha Hound', color: '#4ade80', bg: 'rgba(74,222,128,.24)', perk: 'Relentless Pack Defense' }
  ];

  var WC_CONTINENTS = {
    na: { name: 'North America', short: 'NA', bonus: 5, tint: '#38bdf8', ids: ['alaska','wna','ena','greenland'] },
    sa: { name: 'South America', short: 'SA', bonus: 2, tint: '#fb923c', ids: ['venezuela','brazil','argentina'] },
    eu: { name: 'Europe', short: 'EU', bonus: 5, tint: '#818cf8', ids: ['uk','neu','weu','eeu'] },
    af: { name: 'Africa', short: 'AF', bonus: 3, tint: '#f59e0b', ids: ['naf','egypt','caf','saf'] },
    as: { name: 'Asia', short: 'AS', bonus: 7, tint: '#34d399', ids: ['ural','siberia','kamchatka','mideast','india','china'] },
    au: { name: 'Australia', short: 'AU', bonus: 2, tint: '#f472b6', ids: ['indonesia','wau','eau'] }
  };

  var WC_REGIONS = [
    // North America (+5)
    { id:'alaska', name:'Alaska', corp:'Arctic Energy', cont:'na', lx:112, ly:100, pts:'55,75 145,62 175,112 130,140 62,126', adj:['wna','kamchatka'] },
    { id:'wna', name:'W. North America', short:'W. NA', corp:'Silicon Cloud', cont:'na', lx:172, ly:178, pts:'130,140 175,112 225,126 225,216 175,256 146,232 118,175', adj:['alaska','ena','venezuela'] },
    { id:'ena', name:'E. North America', short:'E. NA', corp:'Wall St. HQ', cont:'na', lx:280, ly:174, pts:'225,126 305,112 342,145 318,214 252,248 225,216', adj:['wna','greenland','venezuela'] },
    { id:'greenland', name:'Greenland', short:'Greenland', corp:'Nordic Vault', cont:'na', lx:380, ly:72, pts:'322,38 418,32 436,78 386,112 332,96', adj:['ena','uk'] },
    // South America (+2)
    { id:'venezuela', name:'Venezuela', short:'Venezuela', corp:'Caribe Trade', cont:'sa', lx:258, ly:296, pts:'212,268 286,262 316,296 294,332 232,326 205,296', adj:['wna','ena','brazil','argentina'] },
    { id:'brazil', name:'Brazil', short:'Brazil', corp:'Sao Paulo Hub', cont:'sa', lx:346, ly:362, pts:'294,332 316,296 376,326 392,382 342,424', adj:['venezuela','argentina','naf'] },
    { id:'argentina', name:'Argentina', short:'Argentina', corp:'Andes Mining', cont:'sa', lx:294, ly:444, pts:'254,328 294,332 342,424 298,496 266,488 258,412', adj:['venezuela','brazil'] },
    // Europe (+5)
    { id:'uk', name:'UK & Iceland', short:'UK/Iceland', corp:'London Clearing', cont:'eu', lx:474, ly:112, pts:'442,84 504,78 514,132 456,144 438,118', adj:['greenland','neu','weu'] },
    { id:'neu', name:'N. Europe', short:'N. Europe', corp:'Frankfurt Quant', cont:'eu', lx:572, ly:94, pts:'524,62 606,56 616,124 548,136 520,114', adj:['uk','weu','eeu'] },
    { id:'weu', name:'W. Europe', short:'W. Europe', corp:'Zurich Reserve', cont:'eu', lx:506, ly:184, pts:'462,152 548,136 566,192 522,226 458,214 452,180', adj:['uk','neu','eeu','naf'] },
    { id:'eeu', name:'E. Europe', short:'E. Europe', corp:'Baltic Rail', cont:'eu', lx:614, ly:174, pts:'548,136 616,124 662,134 656,214 584,224 566,192', adj:['neu','weu','ural','mideast'] },
    // Africa (+3)
    { id:'naf', name:'N. Africa', short:'N. Africa', corp:'Atlas Freight', cont:'af', lx:506, ly:292, pts:'456,246 564,242 574,316 514,344 452,318 442,276', adj:['brazil','weu','egypt','caf'] },
    { id:'egypt', name:'Egypt', short:'Egypt', corp:'Suez Logistics', cont:'af', lx:604, ly:288, pts:'564,242 632,248 646,306 574,316', adj:['naf','caf','mideast'] },
    { id:'caf', name:'Central Africa', short:'C. Africa', corp:'Lagos Fintech', cont:'af', lx:592, ly:360, pts:'514,344 574,316 646,306 664,376 602,404 532,392', adj:['naf','egypt','saf'] },
    { id:'saf', name:'S. Africa', short:'S. Africa', corp:'Cape Metals', cont:'af', lx:592, ly:446, pts:'532,392 602,404 656,408 626,488 564,492 536,442', adj:['caf'] },
    // Asia (+7)
    { id:'ural', name:'Ural', short:'Ural', corp:'Eurasia Grid', cont:'as', lx:716, ly:152, pts:'662,134 736,76 774,142 746,204 656,214', adj:['eeu','siberia','mideast','india','china'] },
    { id:'siberia', name:'Siberia', short:'Siberia', corp:'Steppe Power', cont:'as', lx:818, ly:106, pts:'736,76 868,54 892,126 838,158 774,142', adj:['ural','kamchatka','china'] },
    { id:'kamchatka', name:'Japan & Kamchatka', short:'Kamchatka', corp:'Tokyo Exchange', cont:'as', lx:954, ly:128, pts:'868,54 992,66 1024,132 978,196 912,188 892,126', adj:['siberia','china','alaska'] },
    { id:'mideast', name:'Middle East', short:'Mid East', corp:'Dubai Capital', cont:'as', lx:696, ly:260, pts:'632,248 656,214 746,204 756,276 704,316 646,306', adj:['eeu','egypt','ural','india'] },
    { id:'india', name:'India', short:'India', corp:'Mumbai Desk', cont:'as', lx:794, ly:272, pts:'746,204 824,208 836,278 794,346 756,276', adj:['mideast','ural','china','indonesia'] },
    { id:'china', name:'China', short:'China', corp:'Shanghai Fab', cont:'as', lx:876, ly:220, pts:'774,142 838,158 892,126 912,188 946,246 892,296 836,278 824,208 746,204', adj:['ural','siberia','kamchatka','india','indonesia'] },
    // Australia (+2)
    { id:'indonesia', name:'Indonesia', short:'Indonesia', corp:'Singapore Port', cont:'au', lx:892, ly:358, pts:'836,332 918,324 946,368 896,392 842,374', adj:['india','china','wau','eau'] },
    { id:'wau', name:'W. Australia', short:'W. Aus', corp:'Perth Minerals', cont:'au', lx:894, ly:454, pts:'864,414 934,408 938,492 872,494 848,454', adj:['indonesia','eau'] },
    { id:'eau', name:'E. Australia', short:'E. Aus', corp:'Sydney Clearing', cont:'au', lx:988, ly:458, pts:'934,408 1018,412 1036,474 996,512 938,492', adj:['indonesia','wau'] }
  ];

  // Classic RISK dashed sea lanes across oceans
  var WC_SEA_LANES = [
    { d: 'M 62,102 Q 20,100 10,102 M 1090,115 Q 1052,118 1016,120', label: 'Alaska <-> Kamchatka' },
    { d: 'M 304,122 Q 326,104 344,96' },
    { d: 'M 426,76 Q 442,80 452,90' },
    { d: 'M 378,342 Q 416,320 452,302' },
    { d: 'M 488,220 Q 486,236 488,248' },
    { d: 'M 192,248 Q 206,260 218,270' },
    { d: 'M 862,286 Q 876,308 882,330' },
    { d: 'M 812,324 Q 832,338 846,348' },
    { d: 'M 892,388 Q 894,402 894,412' },
    { d: 'M 936,380 Q 958,396 972,412' }
  ];

  var WC_CARD_TYPES = [
    { key: 'infantry', label: 'Analyst', icon: '♟' },
    { key: 'cavalry', label: 'Director', icon: '♞' },
    { key: 'artillery', label: 'VP', icon: '♜' }
  ];

  function createWorldCorp(root, fx) {
    var G = {
      screen: 'setup',
      playerCmd: 0,
      turn: 1,
      activeCmd: 0,
      phase: 'reinforce', // reinforce | attack | fortify
      reinforceLeft: 0,
      selectedId: null,
      targetId: null,
      conqueredThisTurn: false,
      cards: [], // { region, type }
      setsTraded: 0,
      clash: null, // { fromId, toId, atkCmd, defCmd, atkDice, defDice, atkLoss, defLoss, captured, rolling, summary }
      owners: {},
      units: {},
      log: [],
      winner: null,
      roomMsg: '',
      roomCode: ''
    };

    function regionById(id) {
      return WC_REGIONS.find(function (r) { return r.id === id; });
    }

    function rollDice(count) {
      var arr = [];
      for (var i = 0; i < count; i++) arr.push(1 + Math.floor(Math.random() * 6));
      arr.sort(function (a, b) { return b - a; });
      return arr;
    }

    function calcReinforce(ownerIdx) {
      var owned = WC_REGIONS.filter(function (r) { return G.owners[r.id] === ownerIdx; });
      var base = Math.max(3, Math.floor(owned.length / 3));
      var contBonus = 0;
      Object.keys(WC_CONTINENTS).forEach(function (k) {
        var c = WC_CONTINENTS[k];
        if (c.ids.every(function (id) { return G.owners[id] === ownerIdx; })) contBonus += c.bonus;
      });
      var perk = (ownerIdx === 0 && owned.length >= 8) ? 1 : 0;
      return { base: base, contBonus: contBonus, perk: perk, total: base + contBonus + perk };
    }

    function findTradeableSet() {
      if (G.cards.length < 3) return null;
      var byType = { infantry: [], cavalry: [], artillery: [] };
      G.cards.forEach(function (c, i) { byType[c.type].push(i); });
      if (byType.infantry.length >= 3) return byType.infantry.slice(0, 3);
      if (byType.cavalry.length >= 3) return byType.cavalry.slice(0, 3);
      if (byType.artillery.length >= 3) return byType.artillery.slice(0, 3);
      if (byType.infantry.length >= 1 && byType.cavalry.length >= 1 && byType.artillery.length >= 1) {
        return [byType.infantry[0], byType.cavalry[0], byType.artillery[0]];
      }
      return null;
    }

    function nextSetBonus() {
      var table = [4, 6, 8, 10, 12, 15];
      return table[Math.min(G.setsTraded, table.length - 1)];
    }

    function tradeCardSet() {
      var idxs = findTradeableSet();
      if (!idxs || G.phase !== 'reinforce') return;
      idxs.sort(function (a, b) { return b - a; }).forEach(function (idx) { G.cards.splice(idx, 1); });
      var bonus = nextSetBonus();
      G.setsTraded++;
      G.reinforceLeft += bonus;
      SFX.play('prize');
      fx.burst(0.5, 0.35, '#f5c65c', 26, 175);
      fx.floatText(0.5, 0.30, '+' + bonus + ' SET BONUS!', '#f5c65c');
      addLog('Traded Territory Card Set for +' + bonus + ' armies!');
      render();
    }

    function isConnectedOwned(startId, endId, ownerIdx) {
      if (startId === endId) return false;
      var q = [startId], seen = {};
      seen[startId] = true;
      while (q.length) {
        var cur = q.shift();
        var reg = regionById(cur);
        if (!reg) continue;
        for (var i = 0; i < reg.adj.length; i++) {
          var nb = reg.adj[i];
          if (nb === endId && G.owners[nb] === ownerIdx) return true;
          if (!seen[nb] && G.owners[nb] === ownerIdx) {
            seen[nb] = true;
            q.push(nb);
          }
        }
      }
      return false;
    }

    function startMatch(cmdIdx) {
      G.playerCmd = cmdIdx;
      G.screen = 'play';
      G.turn = 1;
      G.activeCmd = cmdIdx;
      G.phase = 'reinforce';
      G.selectedId = null;
      G.targetId = null;
      G.conqueredThisTurn = false;
      G.cards = [];
      G.setsTraded = 0;
      G.clash = null;
      G.winner = null;
      G.log = [];

      // Balanced shuffled RISK distribution (6 territories per commander = 24 total)
      var shuffled = WC_REGIONS.map(function (r) { return r.id; }).sort(function () { return Math.random() - 0.5; });
      shuffled.forEach(function (id, idx) {
        var owner = idx % 4;
        G.owners[id] = owner;
        G.units[id] = 3 + (owner === cmdIdx && idx < 8 ? 1 : 0);
      });
      G.reinforceLeft = calcReinforce(cmdIdx).total;
      addLog(WC_COMMANDERS[cmdIdx].name + ' enters Classic RISK World Map. Deploy +' + G.reinforceLeft + ' armies.');
      SFX.play('takeover');
      render();
    }

    function addLog(msg) {
      G.log.unshift('T' + G.turn + ' · ' + msg);
      if (G.log.length > 7) G.log.pop();
    }

    function checkWinner() {
      var counts = [0, 0, 0, 0];
      WC_REGIONS.forEach(function (r) { counts[G.owners[r.id]]++; });
      var playerTerr = counts[G.playerCmd];
      if (playerTerr === WC_REGIONS.length || counts.every(function (c, i) { return i === G.playerCmd || c === 0; })) {
        G.winner = G.playerCmd;
        SFX.play('win');
        Store.award(95, 160, { corpWin: true, streak: true });
        addLog('GLOBAL DOMINATION! +95 Coins & +160 XP.');
        return true;
      }
      if (playerTerr === 0) {
        G.winner = -1;
        Store.award(20, 40, { streak: true });
        addLog('Eliminated by rival corporations. +20 Coins for tactical practice.');
        return true;
      }
      return false;
    }

    function awardTerritoryCardIfEarned() {
      if (!G.conqueredThisTurn) return;
      G.conqueredThisTurn = false;
      var t = WC_CARD_TYPES[Math.floor(Math.random() * WC_CARD_TYPES.length)];
      var r = WC_REGIONS[Math.floor(Math.random() * WC_REGIONS.length)];
      G.cards.push({ region: r.short || r.name, type: t.key, icon: t.icon, label: t.label });
      addLog('Earned Territory Card: ' + t.icon + ' ' + (r.short || r.name) + ' (' + G.cards.length + ' held).');
    }

    // Classic RISK 3 RED Attacker Dice vs 2 WHITE Defender Dice
    function resolveRiskRoll(fromId, toId, blitz) {
      var atk = G.units[fromId], def = G.units[toId];
      if (atk < 2) return;
      var atkCmd = G.owners[fromId], defCmd = G.owners[toId];
      var fromReg = regionById(fromId), toReg = regionById(toId);
      var totalAtkLoss = 0, totalDefLoss = 0;
      var lastAtkDice = [], lastDefDice = [];
      var rounds = blitz ? 16 : 1;

      for (var r = 0; r < rounds && atk > 1 && def > 0; r++) {
        var aCount = Math.min(3, atk - 1);
        var dCount = Math.min(2, def);
        var aDice = rollDice(aCount);
        var dDice = rollDice(dCount);
        lastAtkDice = aDice;
        lastDefDice = dDice;
        var pairs = Math.min(aDice.length, dDice.length);
        for (var p = 0; p < pairs; p++) {
          if (aDice[p] > dDice[p]) { def--; totalDefLoss++; }
          else { atk--; totalAtkLoss++; }
        }
      }

      G.units[fromId] = atk;
      G.units[toId] = def;

      var nx1 = fromReg.lx / 1100, ny1 = fromReg.ly / 560;
      var nx2 = toReg.lx / 1100, ny2 = toReg.ly / 560;
      fx.arc(nx1, ny1, nx2, ny2, WC_COMMANDERS[atkCmd].color, 0.34);

      var captured = false;
      if (def <= 0) {
        captured = true;
        var moveIn = Math.min(Math.max(1, lastAtkDice.length), atk - 1);
        if (atk > 3) moveIn = Math.max(moveIn, Math.floor((atk - 1) * 0.65));
        G.owners[toId] = atkCmd;
        G.units[toId] = moveIn;
        G.units[fromId] = atk - moveIn;
        if (atkCmd === G.playerCmd) {
          G.conqueredThisTurn = true;
          G.selectedId = toId;
          G.targetId = null;
          Store.award(14, 24, { streak: true });
        }
        SFX.play('takeover');
        fx.burst(nx2, ny2, WC_COMMANDERS[atkCmd].color, 30, 185);
        fx.ring(nx2, ny2, '#f5c65c', 64, 0.56);
        fx.floatText(nx2, ny2 - 0.04, 'CAPTURED!', '#f5c65c');
        triggerShake(root.querySelector('.aqa-map-wrap'));
        addLog(WC_COMMANDERS[atkCmd].name + ' captured ' + toReg.name + '!');
      } else {
        SFX.play('dice');
        fx.burst(nx2, ny2, '#fb7185', 14, 120);
        fx.floatText(nx2, ny2 - 0.03, '-' + totalDefLoss + ' DEF', '#fb7185');
        addLog('Clash at ' + toReg.name + ': Attacker -' + totalAtkLoss + ', Defender -' + totalDefLoss + '.');
      }

      if (atkCmd === G.playerCmd || defCmd === G.playerCmd) {
        G.clash = {
          fromId: fromId, toId: toId,
          fromName: fromReg.name, toName: toReg.name,
          atkCmd: atkCmd, defCmd: defCmd,
          atkDice: lastAtkDice, defDice: lastDefDice,
          atkLoss: totalAtkLoss, defLoss: totalDefLoss,
          captured: captured,
          canContinue: !captured && G.owners[fromId] === G.playerCmd && G.units[fromId] >= 2 && G.owners[toId] !== G.playerCmd
        };
      }
      checkWinner();
      render();
    }

    function runAITurns() {
      awardTerritoryCardIfEarned();
      G.clash = null;
      for (var c = 0; c < 4; c++) {
        if (c === G.playerCmd || G.winner !== null) continue;
        var owned = WC_REGIONS.filter(function (r) { return G.owners[r.id] === c; });
        if (!owned.length) continue;
        G.activeCmd = c;
        var reinf = calcReinforce(c).total;
        // Place reinforcements on border territories
        var borders = owned.filter(function (r) {
          return r.adj.some(function (nb) { return G.owners[nb] !== c; });
        });
        var pool = borders.length ? borders : owned;
        for (var i = 0; i < reinf; i++) {
          var pick = pool[Math.floor(Math.random() * pool.length)];
          G.units[pick.id]++;
        }
        // Up to 2 tactical RISK attacks per AI commander
        for (var step = 0; step < 2 && G.winner === null; step++) {
          var bestFrom = null, bestTo = null, bestEdge = 0;
          owned = WC_REGIONS.filter(function (r) { return G.owners[r.id] === c; });
          owned.forEach(function (r) {
            if (G.units[r.id] < 3) return;
            r.adj.forEach(function (nb) {
              if (G.owners[nb] !== c) {
                var edge = G.units[r.id] - G.units[nb];
                if (edge > bestEdge) { bestEdge = edge; bestFrom = r.id; bestTo = nb; }
              }
            });
          });
          if (bestFrom && bestTo && bestEdge >= 1) {
            var a = G.units[bestFrom], d = G.units[bestTo];
            for (var rr = 0; rr < 3 && a > 1 && d > 0; rr++) {
              var ad = rollDice(Math.min(3, a - 1)), dd = rollDice(Math.min(2, d));
              for (var pp = 0; pp < Math.min(ad.length, dd.length); pp++) {
                if (ad[pp] > dd[pp]) d--; else a--;
              }
            }
            G.units[bestFrom] = a; G.units[bestTo] = d;
            if (d <= 0) {
              var mv = Math.max(1, Math.floor((a - 1) * 0.6));
              G.owners[bestTo] = c; G.units[bestTo] = mv; G.units[bestFrom] = a - mv;
              addLog(WC_COMMANDERS[c].name + ' seized ' + regionById(bestTo).name + '.');
            }
            checkWinner();
          }
        }
      }
      if (G.winner === null) {
        G.turn++;
        G.activeCmd = G.playerCmd;
        G.phase = 'reinforce';
        G.selectedId = null;
        G.targetId = null;
        G.reinforceLeft = calcReinforce(G.playerCmd).total;
        addLog('Turn ' + G.turn + ': Deploy +' + G.reinforceLeft + ' armies.');
      }
      render();
    }

    function onRegionClick(rid) {
      if (G.winner !== null) return;
      var owner = G.owners[rid];
      var reg = regionById(rid);
      if (G.phase === 'reinforce') {
        if (owner !== G.playerCmd || G.reinforceLeft <= 0) return;
        G.units[rid]++;
        G.reinforceLeft--;
        SFX.play('click');
        fx.ring(reg.lx / 1100, reg.ly / 560, WC_COMMANDERS[G.playerCmd].color, 34, 0.34);
        fx.floatText(reg.lx / 1100, reg.ly / 560 - 0.02, '+1', '#4ade80');
        if (G.reinforceLeft === 0) {
          G.phase = 'attack';
          G.selectedId = rid;
          addLog('All armies deployed. Attack Phase: select your territory, then an adjacent rival.');
        }
        render();
        return;
      }
      if (G.phase === 'attack') {
        if (owner === G.playerCmd) {
          if (G.units[rid] >= 2) {
            G.selectedId = rid;
            G.targetId = null;
            G.clash = null;
            SFX.play('click');
            render();
          }
          return;
        }
        if (G.selectedId) {
          var sel = regionById(G.selectedId);
          if (sel && sel.adj.indexOf(rid) >= 0 && G.units[G.selectedId] >= 2) {
            G.targetId = rid;
            resolveRiskRoll(G.selectedId, rid, false);
          }
        }
        return;
      }
      if (G.phase === 'fortify') {
        if (owner !== G.playerCmd) return;
        if (!G.selectedId) {
          if (G.units[rid] >= 2) { G.selectedId = rid; SFX.play('click'); render(); }
          return;
        }
        if (G.selectedId === rid) { G.selectedId = null; render(); return; }
        if (isConnectedOwned(G.selectedId, rid, G.playerCmd) && G.units[G.selectedId] >= 2) {
          var moveAmt = Math.max(1, Math.floor((G.units[G.selectedId] - 1) / 2));
          G.units[G.selectedId] -= moveAmt;
          G.units[rid] += moveAmt;
          SFX.play('takeover');
          fx.arc(regionById(G.selectedId).lx / 1100, regionById(G.selectedId).ly / 560, reg.lx / 1100, reg.ly / 560, '#4ade80', 0.32);
          addLog('Fortified ' + reg.name + ' (+' + moveAmt + ' armies).');
          G.selectedId = null;
          runAITurns();
        }
      }
    }

    function renderDieHtml(val, kind) {
      var pipMap = {
        1: [4],
        2: [0, 8],
        3: [0, 4, 8],
        4: [0, 2, 6, 8],
        5: [0, 2, 4, 6, 8],
        6: [0, 2, 3, 5, 6, 8]
      };
      var pips = pipMap[val] || [4];
      var cells = '';
      for (var i = 0; i < 9; i++) {
        cells += '<span class="aqa-pip' + (pips.indexOf(i) >= 0 ? ' on' : '') + '"></span>';
      }
      return '<div class="aqa-die ' + kind + '" aria-label="' + kind + ' die ' + val + '">' + cells + '</div>';
    }

    function render() {
      if (G.screen === 'setup') {
        root.innerHTML =
          '<div class="aqa-panel aqa-wc-setup">' +
            '<div class="aqa-wc-setup-head">' +
              '<div>' +
                '<div class="aqa-kicker">CLASSIC RISK WORLD MAP · 6 CONTINENTS · 24 TERRITORIES</div>' +
                '<h3>World Corporations — Choose Your Commander</h3>' +
                '<p>Authentic RISK gameplay: reinforce with 6-continent bonuses &amp; Territory Card Sets, roll 3 Red vs 2 White dice in head-to-head clashes, and fortify connected borders.</p>' +
              '</div>' +
              '<div class="aqa-room-box">' +
                '<button type="button" class="aqa-gbtn aqa-gbtn-gold" id="wcCreateRoom">Create Live Room</button>' +
                '<input type="text" id="wcJoinInput" placeholder="Room Code" maxlength="6" class="aqa-input">' +
                '<button type="button" class="aqa-gbtn" id="wcJoinRoom">Join</button>' +
              '</div>' +
            '</div>' +
            (G.roomMsg ? '<div class="aqa-notice">' + esc(G.roomMsg) + '</div>' : '') +
            '<div class="aqa-cmd-grid">' +
              WC_COMMANDERS.map(function (c, i) {
                return '<button type="button" class="aqa-cmd-card" data-cmd="' + i + '" data-cmd-id="' + c.id + '">' +
                  '<div class="aqa-cmd-av">' + avatarMarkup(c.id, c.name) + '</div>' +
                  '<div class="aqa-cmd-name">' + esc(c.name) + '</div>' +
                  '<div class="aqa-cmd-title">' + esc(c.title) + '</div>' +
                  '<div class="aqa-cmd-perk">' + esc(c.perk) + '</div>' +
                '</button>';
              }).join('') +
            '</div>' +
          '</div>';
        root.querySelectorAll('[data-cmd]').forEach(function (btn) {
          btn.addEventListener('click', function () { startMatch(Number(btn.getAttribute('data-cmd'))); });
        });
        bindRoomButtons();
        return;
      }

      // Compute faction stats + each commander's capital HQ (largest owned territory)
      var stats = WC_COMMANDERS.map(function (c, i) {
        var owned = WC_REGIONS.filter(function (r) { return G.owners[r.id] === i; });
        var totalUnits = owned.reduce(function (s, r) { return s + (G.units[r.id] || 0); }, 0);
        var hq = null;
        owned.forEach(function (r) { if (!hq || G.units[r.id] > G.units[hq.id]) hq = r; });
        return { cmd: c, idx: i, hubs: owned.length, units: totalUnits, inc: calcReinforce(i).total, hqId: hq ? hq.id : null };
      });

      var selReg = G.selectedId ? regionById(G.selectedId) : null;
      var attackable = {};
      if (G.phase === 'attack' && selReg && G.units[selReg.id] >= 2) {
        selReg.adj.forEach(function (nb) { if (G.owners[nb] !== G.playerCmd) attackable[nb] = true; });
      }
      var fortifiable = {};
      if (G.phase === 'fortify' && selReg && G.units[selReg.id] >= 2) {
        WC_REGIONS.forEach(function (r) {
          if (r.id !== selReg.id && G.owners[r.id] === G.playerCmd && isConnectedOwned(selReg.id, r.id, G.playerCmd)) fortifiable[r.id] = true;
        });
      }

      // Build SVG Continent Polygons + Sea Lanes + Territory Pills + Capital HQ Badges
      var seaSvg = WC_SEA_LANES.map(function (lane) {
        return '<path d="' + lane.d + '" class="aqa-sea-lane"/>';
      }).join('');

      var polySvg = WC_REGIONS.map(function (r) {
        var o = G.owners[r.id];
        var cmd = WC_COMMANDERS[o];
        var cont = WC_CONTINENTS[r.cont];
        var isSel = G.selectedId === r.id;
        var isAtk = !!attackable[r.id];
        var isFort = !!fortifiable[r.id];
        var cls = 'aqa-terr' + (isSel ? ' sel' : '') + (isAtk ? ' atk' : '') + (isFort ? ' fort' : '');
        return '<g class="' + cls + '" data-rid="' + r.id + '">' +
          '<polygon points="' + r.pts + '" fill="' + cmd.color + '" fill-opacity="' + (isSel ? '0.46' : isAtk ? '0.36' : '0.26') + '" stroke="' + (isSel ? '#ffffff' : isAtk ? '#fb7185' : cmd.color) + '" stroke-width="' + (isSel ? '3.2' : isAtk ? '2.6' : '1.8') + '" stroke-linejoin="round"/>' +
          '<polygon points="' + r.pts + '" fill="' + cont.tint + '" fill-opacity="0.10" pointer-events="none"/>' +
        '</g>';
      }).join('');

      // HQ Avatar Circles on Capital Territories (offset cleanly above-left of pill so zero collision)
      var hqDefs = '';
      var hqSvg = stats.map(function (st) {
        if (!st.hqId) return '';
        var r = regionById(st.hqId);
        var cx = r.lx, cy = r.ly - 22;
        if (cy < 20) cy = r.ly + 24;
        var clipId = 'wc-hq-' + st.cmd.id;
        hqDefs += '<clipPath id="' + clipId + '"><circle cx="' + cx + '" cy="' + cy + '" r="11"/></clipPath>';
        var imgHref = st.cmd.id === 'joey' ? 'arcade/assets/joey.webp' : (st.cmd.id === 'jupiter' ? 'arcade/assets/jupiter.webp' : '');
        return '<g class="aqa-hq-badge" pointer-events="none">' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="12.5" fill="#050b19" stroke="' + st.cmd.color + '" stroke-width="2"/>' +
          (imgHref
            ? '<image href="' + imgHref + '" x="' + (cx - 11) + '" y="' + (cy - 11) + '" width="22" height="22" preserveAspectRatio="xMidYMid slice" clip-path="url(#' + clipId + ')"/>'
            : '<text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" fill="' + st.cmd.color + '" font-size="11" font-weight="900">' + st.cmd.name[0] + '</text>') +
        '</g>';
      }).join('');

      // Compact non-overlapping Territory Label Pills (SVG rect + text + unit badge)
      var pillsSvg = WC_REGIONS.map(function (r) {
        var o = G.owners[r.id];
        var cmd = WC_COMMANDERS[o];
        var lbl = r.short || r.name;
        var isSel = G.selectedId === r.id;
        var isAtk = !!attackable[r.id];
        var pw = Math.max(66, lbl.length * 5.6 + 26);
        var ph = 20;
        var px = r.lx - pw / 2;
        var py = r.ly - ph / 2;
        return '<g class="aqa-map-pill" data-rid="' + r.id + '">' +
          '<rect x="' + px.toFixed(1) + '" y="' + py.toFixed(1) + '" width="' + pw.toFixed(1) + '" height="' + ph + '" rx="10" fill="rgba(5,10,24,0.92)" stroke="' + (isSel ? '#ffffff' : isAtk ? '#fb7185' : cmd.color) + '" stroke-width="' + (isSel || isAtk ? '1.8' : '1.2') + '"/>' +
          '<circle cx="' + (px + 10.5).toFixed(1) + '" cy="' + r.ly + '" r="7.2" fill="' + cmd.color + '"/>' +
          '<text x="' + (px + 10.5).toFixed(1) + '" y="' + (r.ly + 3.4).toFixed(1) + '" text-anchor="middle" fill="#050a18" font-size="9.5" font-weight="900">' + G.units[r.id] + '</text>' +
          '<text x="' + (px + 21).toFixed(1) + '" y="' + (r.ly + 3.3).toFixed(1) + '" text-anchor="start" fill="#eef2f8" font-size="9.2" font-weight="700">' + esc(lbl) + '</text>' +
        '</g>';
      }).join('');

      var canTrade = !!findTradeableSet();
      var clashHtml = '';
      if (G.clash) {
        var cl = G.clash;
        var aCmd = WC_COMMANDERS[cl.atkCmd], dCmd = WC_COMMANDERS[cl.defCmd];
        var pairsHtml = '';
        var pairs = Math.min(cl.atkDice.length, cl.defDice.length);
        for (var p = 0; p < pairs; p++) {
          var aWin = cl.atkDice[p] > cl.defDice[p];
          pairsHtml += '<span class="aqa-clash-pair ' + (aWin ? 'atk-w' : 'def-w') + '">' +
            'R' + cl.atkDice[p] + (aWin ? ' &gt; ' : ' &le; ') + 'W' + cl.defDice[p] + ' → ' + (aWin ? 'Def -1' : 'Atk -1') +
          '</span>';
        }
        clashHtml =
          '<div class="aqa-clash-overlay">' +
            '<div class="aqa-clash-card">' +
              '<div class="aqa-clash-top">' +
                '<div class="aqa-clash-side">' +
                  '<div class="aqa-clash-av" data-cmd-id="' + aCmd.id + '">' + avatarMarkup(aCmd.id, aCmd.name) + '</div>' +
                  '<div><div class="aqa-clash-who" data-cmd-id="' + aCmd.id + '">' + esc(aCmd.name) + ' (ATK)</div><div class="aqa-clash-loc">' + esc(cl.fromName) + ' · ' + G.units[cl.fromId] + ' armies</div></div>' +
                '</div>' +
                '<div class="aqa-clash-vs">' + (cl.captured ? 'CAPTURED!' : 'CLASH') + '</div>' +
                '<div class="aqa-clash-side right">' +
                  '<div><div class="aqa-clash-who" data-cmd-id="' + dCmd.id + '">' + esc(dCmd.name) + ' (DEF)</div><div class="aqa-clash-loc">' + esc(cl.toName) + ' · ' + G.units[cl.toId] + ' armies</div></div>' +
                  '<div class="aqa-clash-av" data-cmd-id="' + dCmd.id + '">' + avatarMarkup(dCmd.id, dCmd.name) + '</div>' +
                '</div>' +
              '</div>' +
              '<div class="aqa-dice-row">' +
                '<div class="aqa-dice-group"><div class="aqa-dice-lbl">Attacker (Red Dice)</div><div class="aqa-dice-tray">' + cl.atkDice.map(function (v) { return renderDieHtml(v, 'red'); }).join('') + '</div></div>' +
                '<div class="aqa-dice-pairs">' + pairsHtml + '</div>' +
                '<div class="aqa-dice-group"><div class="aqa-dice-lbl">Defender (White Dice)</div><div class="aqa-dice-tray">' + cl.defDice.map(function (v) { return renderDieHtml(v, 'white'); }).join('') + '</div></div>' +
              '</div>' +
              '<div class="aqa-clash-foot">' +
                '<div class="aqa-clash-res">Casualties: Atk -' + cl.atkLoss + ' · Def -' + cl.defLoss + '</div>' +
                '<div class="aqa-clash-acts">' +
                  (cl.canContinue ? '<button type="button" class="aqa-gbtn aqa-gbtn-gold" id="wcRollAgain">Roll Again</button><button type="button" class="aqa-gbtn aqa-gbtn-danger" id="wcBlitz">Blitz All-In</button>' : '') +
                  '<button type="button" class="aqa-gbtn" id="wcCloseClash">Close</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>';
      }

      root.innerHTML =
        '<div class="aqa-wc-hud">' +
          stats.map(function (st) {
            var isMe = st.idx === G.playerCmd;
            var isActive = st.idx === G.activeCmd && G.winner === null;
            return '<div class="aqa-wc-stat' + (isMe ? ' me' : '') + (isActive ? ' active' : '') + '" data-cmd-id="' + st.cmd.id + '">' +
              '<div class="aqa-wc-av">' + avatarMarkup(st.cmd.id, st.cmd.name) + '</div>' +
              '<div class="aqa-wc-meta">' +
                '<div class="aqa-wc-nm">' + esc(st.cmd.name) + (isMe ? ' <span>YOU</span>' : '') + '</div>' +
                '<div class="aqa-wc-nums">' + st.hubs + ' terr · ' + st.units + ' armies · +' + st.inc + '/t</div>' +
              '</div>' +
            '</div>';
          }).join('') +
        '</div>' +
        '<div class="aqa-wc-bar">' +
          '<div class="aqa-phase-pills">' +
            '<span class="aqa-phase' + (G.phase === 'reinforce' ? ' on' : '') + '">1. Reinforce' + (G.phase === 'reinforce' ? ' (' + G.reinforceLeft + ')' : '') + '</span>' +
            '<span class="aqa-phase' + (G.phase === 'attack' ? ' on' : '') + '">2. Attack (3R vs 2W)</span>' +
            '<span class="aqa-phase' + (G.phase === 'fortify' ? ' on' : '') + '">3. Fortify</span>' +
          '</div>' +
          '<div class="aqa-wc-actions">' +
            (G.phase === 'reinforce' && canTrade ? '<button type="button" class="aqa-gbtn aqa-gbtn-gold" id="wcTradeSet">Trade 3 Cards (+' + nextSetBonus() + ')</button>' : '') +
            '<span class="aqa-cards-pill" title="Conquer a territory to earn a RISK Card">Cards: ' + G.cards.length + (G.cards.length ? ' (' + G.cards.map(function (c) { return c.icon; }).join('') + ')' : '') + '</span>' +
            (G.phase === 'attack' ? '<button type="button" class="aqa-gbtn" id="wcToFortify">Fortify Phase →</button>' : '') +
            (G.phase === 'fortify' ? '<button type="button" class="aqa-gbtn aqa-gbtn-gold" id="wcEndTurn">End Turn</button>' : '') +
            '<button type="button" class="aqa-gbtn" id="wcReset">New Match</button>' +
          '</div>' +
        '</div>' +
        '<div class="aqa-map-wrap">' +
          '<div class="aqa-map-scroll">' +
            '<div class="aqa-map-inner">' +
              '<svg class="aqa-map-svg" viewBox="0 0 1100 560" role="img" aria-label="World Corporations Classic RISK 6-Continent Map">' +
                '<defs>' +
                  '<radialGradient id="wcOcean" cx="50%" cy="45%" r="65%">' +
                    '<stop offset="0%" stop-color="#0b1f40"/><stop offset="65%" stop-color="#061228"/><stop offset="100%" stop-color="#030916"/>' +
                  '</radialGradient>' +
                  '<pattern id="wcGrid" width="55" height="56" patternUnits="userSpaceOnUse">' +
                    '<path d="M 55 0 L 0 0 0 56" fill="none" stroke="rgba(56,189,248,0.065)" stroke-width="1"/>' +
                  '</pattern>' +
                  hqDefs +
                '</defs>' +
                '<rect width="1100" height="560" fill="url(#wcOcean)"/>' +
                '<rect width="1100" height="560" fill="url(#wcGrid)"/>' +
                '<ellipse cx="550" cy="280" rx="510" ry="248" fill="none" stroke="rgba(240,185,58,0.08)" stroke-dasharray="6 8"/>' +
                '<line x1="0" y1="280" x2="1100" y2="280" stroke="rgba(240,185,58,0.09)" stroke-dasharray="4 6"/>' +
                seaSvg +
                polySvg +
                hqSvg +
                pillsSvg +
                // Classic 6-Continent Bonus Legend in South Pacific empty ocean
                '<g class="aqa-cont-legend" transform="translate(18, 476)">' +
                  '<rect width="218" height="68" rx="10" fill="rgba(4,9,22,0.88)" stroke="rgba(240,185,58,0.28)"/>' +
                  '<text x="12" y="18" fill="#f5c65c" font-size="9.5" font-weight="800" letter-spacing="0.08em">CONTINENT BONUSES</text>' +
                  '<text x="12" y="36" fill="#38bdf8" font-size="9.5" font-weight="700">NA +5</text>' +
                  '<text x="78" y="36" fill="#fb923c" font-size="9.5" font-weight="700">SA +2</text>' +
                  '<text x="144" y="36" fill="#818cf8" font-size="9.5" font-weight="700">EU +5</text>' +
                  '<text x="12" y="54" fill="#f59e0b" font-size="9.5" font-weight="700">AF +3</text>' +
                  '<text x="78" y="54" fill="#34d399" font-size="9.5" font-weight="700">AS +7</text>' +
                  '<text x="144" y="54" fill="#f472b6" font-size="9.5" font-weight="700">AU +2</text>' +
                '</g>' +
              '</svg>' +
            '</div>' +
          '</div>' +
          '<canvas class="aqa-fx-canvas" id="wcFxCanvas"></canvas>' +
          clashHtml +
          (G.winner !== null ? '<div class="aqa-banner-win"><h4>' + (G.winner === G.playerCmd ? 'GLOBAL TAKEOVER COMPLETE!' : 'CORPORATE DEFEAT') + '</h4><button type="button" class="aqa-gbtn aqa-gbtn-gold" id="wcPlayAgain">Play Again</button></div>' : '') +
        '</div>' +
        '<div class="aqa-wc-bottom">' +
          '<div class="aqa-wc-intel">' +
            (selReg
              ? '<strong>' + esc(selReg.name) + '</strong> (' + esc(selReg.corp) + ') · ' + G.units[selReg.id] + ' armies · ' +
                (G.phase === 'attack' ? 'Click any glowing red adjacent rival territory to roll 3 Red vs 2 White dice.' :
                 G.phase === 'fortify' ? 'Click any glowing green connected territory you own to fortify.' : 'Deploy armies.')
              : (G.phase === 'reinforce' ? 'Click any territory you own to deploy +' + G.reinforceLeft + ' armies.' : 'Select one of your territories with 2+ armies to act.')) +
          '</div>' +
          '<div class="aqa-log">' + G.log.slice(0, 3).map(function (l) { return '<div>' + esc(l) + '</div>'; }).join('') + '</div>' +
        '</div>';

      fx.attach(root.querySelector('#wcFxCanvas'), { radar: false });

      root.querySelectorAll('[data-rid]').forEach(function (el) {
        el.addEventListener('click', function () { onRegionClick(el.getAttribute('data-rid')); });
      });
      var trBtn = root.querySelector('#wcTradeSet');
      if (trBtn) trBtn.addEventListener('click', tradeCardSet);
      var fBtn = root.querySelector('#wcToFortify');
      if (fBtn) fBtn.addEventListener('click', function () { G.phase = 'fortify'; G.selectedId = null; G.targetId = null; G.clash = null; render(); });
      var eBtn = root.querySelector('#wcEndTurn');
      if (eBtn) eBtn.addEventListener('click', runAITurns);
      var rBtn = root.querySelector('#wcReset');
      if (rBtn) rBtn.addEventListener('click', function () { G.screen = 'setup'; render(); });
      var paBtn = root.querySelector('#wcPlayAgain');
      if (paBtn) paBtn.addEventListener('click', function () { startMatch(G.playerCmd); });

      var raBtn = root.querySelector('#wcRollAgain');
      if (raBtn && G.clash) raBtn.addEventListener('click', function () { resolveRiskRoll(G.clash.fromId, G.clash.toId, false); });
      var blBtn = root.querySelector('#wcBlitz');
      if (blBtn && G.clash) blBtn.addEventListener('click', function () { resolveRiskRoll(G.clash.fromId, G.clash.toId, true); });
      var clBtn = root.querySelector('#wcCloseClash');
      if (clBtn) clBtn.addEventListener('click', function () { G.clash = null; render(); });
    }

    function bindRoomButtons() {
      var cBtn = root.querySelector('#wcCreateRoom');
      var jBtn = root.querySelector('#wcJoinRoom');
      var inp = root.querySelector('#wcJoinInput');
      if (cBtn) cBtn.addEventListener('click', function () {
        Rooms.create('worldcorp', { turn: 1 }).then(function (res) {
          G.roomCode = res.code || ''; G.roomMsg = res.msg; render();
        });
      });
      if (jBtn) jBtn.addEventListener('click', function () {
        Rooms.join('worldcorp', inp ? inp.value : '').then(function (res) {
          G.roomMsg = res.msg; render();
        });
      });
    }

    render();
    return { destroy: function () { fx.stop(); } };
  }

  // =========================================================================
  // GAME 2: QUESTION-POWERED BATTLESHIPS (Faithful Classic 10x10 + Q&A Twist)
  // =========================================================================
  var BS_QUESTIONS = [
    { q: 'Selling a 30-Delta Cash-Secured Put roughly implies what probability of expiring out of the money?', opts: ['~70% probability OTM', '~30% probability OTM', '~50% probability OTM', '~95% probability OTM'], a: 0, exp: 'Delta approximates ITM probability; 100% - 30% = ~70% probability of expiring OTM.' },
    { q: 'Which Greek measures time-decay working in favor of an options seller?', opts: ['Theta', 'Gamma', 'Vega', 'Rho'], a: 0, exp: 'Positive Theta means time decay erodes the short option value each day.' },
    { q: 'In a vertical Bull Put Spread (defined risk), your maximum loss equals:', opts: ['Strike width minus net credit received', 'Unlimited downside', 'Net credit received only', 'Underlying stock price times 100'], a: 0, exp: 'The long put caps downside at the width between strikes minus the credit collected.' },
    { q: 'High Implied Volatility (IV) Rank generally favors which options approach?', opts: ['Selling premium / credit strategies', 'Buying expensive far-OTM lottos', 'Ignoring bid-ask spreads', 'Holding naked short calls into earnings'], a: 0, exp: 'Elevated IV inflates option premiums, giving defined-risk credit sellers a statistical edge.' },
    { q: 'What is the primary purpose of buying the protective wing in an Iron Condor?', opts: ['Define maximum risk and lower margin', 'Increase Theta decay', 'Guarantee assignment', 'Eliminate commissions'], a: 0, exp: 'The long wings strictly cap maximum loss on both the call and put sides.' },
    { q: 'When does Gamma risk accelerate most sharply for a short option near the strike?', opts: ['In the final week before expiration', '180 days before expiration', 'Only on weekends', 'When IV is 0%'], a: 0, exp: 'Near expiration, ATM Gamma spikes, causing Delta to swing rapidly on small price moves.' },
    { q: 'A Covered Call combines 100 shares of stock with:', opts: ['1 short OTM Call', '1 long Put', '2 short Puts', '1 short Straddle'], a: 0, exp: 'Selling 1 call against 100 owned shares collects premium in exchange for capping upside.' },
    { q: 'If Delta is -0.30 on a long put and the stock falls $1.00, the put gains approximately:', opts: ['$0.30', '$1.00', '$0.00', '-$0.30'], a: 0, exp: 'Negative Delta gains value when the underlying price drops.' },
    { q: 'Position sizing across uncorrelated tickers helps:', opts: ['Prevent one sector shock from wiping out multiple trades at once', 'Guarantee 100% win rate', 'Eliminate Theta', 'Increase slippage'], a: 0, exp: 'Diversification prevents correlated drawdowns.' },
    { q: 'A short put spread and a long call spread at the same strikes share similar:', opts: ['Directional bullish exposure', 'Bearish exposure', 'Zero Delta', 'Unlimited risk'], a: 0, exp: 'Both profit when the underlying finishes above the strikes.' },
    { q: 'What is the Probability of Touch compared to Probability of Expiring ITM?', opts: ['Roughly 2x the probability of expiring ITM', 'Half the probability', 'Always 0%', 'Always 100%'], a: 0, exp: 'A strike is touched roughly twice as often as it finishes ITM at expiration.' },
    { q: 'Why keep cash reserves when selling cash-secured puts?', opts: ['To fund assignment cleanly without forced liquidation', 'To boost Vega', 'To avoid taxes', 'To increase Gamma'], a: 0, exp: 'Cash reserves keep assignment stress-free and allow smoothly transitioning to covered calls.' }
  ];

  // Classic 5-Ship Battleship Fleet on 10x10 A-J / 1-10 Grid
  var BS_SHIPS = [
    { key: 'carrier', name: 'Carrier', len: 5 },
    { key: 'battleship', name: 'Battleship', len: 4 },
    { key: 'cruiser', name: 'Cruiser', len: 3 },
    { key: 'submarine', name: 'Submarine', len: 3 },
    { key: 'destroyer', name: 'Destroyer', len: 2 }
  ];

  var BS_COLS = ['A','B','C','D','E','F','G','H','I','J'];

  function renderWarshipGroup(ship, sunk) {
    var horiz = ship.horiz;
    var len = ship.len;
    var col = ship.cells[0] % 10;
    var row = Math.floor(ship.cells[0] / 10);
    var tx = col * 40, ty = row * 40;
    var L = len * 40;
    var hullFill = sunk ? '#331c22' : '#253550';
    var hullStroke = sunk ? '#fb7185' : '#94b3d8';
    var accent = sunk ? '#fb7185' : '#f0b93a';
    var body = '';

    if (ship.key === 'carrier') {
      body = '<polygon points="5,9 ' + (L - 12) + ',5 ' + (L - 3) + ',20 ' + (L - 12) + ',35 5,31" fill="' + hullFill + '" stroke="' + hullStroke + '" stroke-width="2"/>' +
        '<line x1="16" y1="20" x2="' + (L - 18) + '" y2="20" stroke="' + accent + '" stroke-width="1.6" stroke-dasharray="8 6"/>' +
        '<rect x="' + (L * 0.56) + '" y="6" width="26" height="9" rx="2" fill="#0d182d" stroke="' + accent + '" stroke-width="1.4"/>' +
        '<polygon points="34,15 44,12 40,18" fill="#cbd5e1"/><polygon points="68,25 78,22 74,28" fill="#cbd5e1"/>';
    } else if (ship.key === 'battleship') {
      body = '<path d="M 7,13 L ' + (L - 22) + ',7 Q ' + (L - 2) + ',20 ' + (L - 22) + ',33 L 7,27 Q 2,20 7,13 Z" fill="' + hullFill + '" stroke="' + hullStroke + '" stroke-width="2"/>' +
        '<rect x="' + (L * 0.36) + '" y="12" width="34" height="16" rx="4" fill="#0f1d36" stroke="' + accent + '" stroke-width="1.4"/>' +
        '<circle cx="34" cy="20" r="6" fill="#475d80" stroke="' + accent + '" stroke-width="1.3"/><line x1="19" y1="18" x2="32" y2="18" stroke="#e2e8f0" stroke-width="1.6"/><line x1="19" y1="22" x2="32" y2="22" stroke="#e2e8f0" stroke-width="1.6"/>' +
        '<circle cx="' + (L - 36) + '" cy="20" r="6" fill="#475d80" stroke="' + accent + '" stroke-width="1.3"/><line x1="' + (L - 34) + '" y1="18" x2="' + (L - 19) + '" y2="18" stroke="#e2e8f0" stroke-width="1.6"/><line x1="' + (L - 34) + '" y1="22" x2="' + (L - 19) + '" y2="22" stroke="#e2e8f0" stroke-width="1.6"/>';
    } else if (ship.key === 'submarine') {
      body = '<rect x="5" y="10" width="' + (L - 10) + '" height="20" rx="10" fill="' + hullFill + '" stroke="' + hullStroke + '" stroke-width="2"/>' +
        '<rect x="' + (L * 0.42) + '" y="14" width="22" height="12" rx="6" fill="#0d182d" stroke="' + accent + '" stroke-width="1.5"/>' +
        '<circle cx="' + (L * 0.42 + 11) + '" cy="20" r="2.6" fill="' + accent + '"/>';
    } else {
      body = '<path d="M 7,12 L ' + (L - 18) + ',8 Q ' + (L - 3) + ',20 ' + (L - 18) + ',32 L 7,28 Q 3,20 7,12 Z" fill="' + hullFill + '" stroke="' + hullStroke + '" stroke-width="2"/>' +
        '<rect x="' + (L * 0.34) + '" y="13" width="' + (L * 0.28) + '" height="14" rx="3" fill="#0f1d36" stroke="' + accent + '" stroke-width="1.3"/>' +
        '<circle cx="' + (L - 26) + '" cy="20" r="5" fill="#475d80" stroke="' + accent + '" stroke-width="1.2"/>';
    }

    var tf = horiz
      ? 'translate(' + tx + ',' + ty + ')'
      : 'translate(' + (tx + 40) + ',' + ty + ') rotate(90)';
    return '<g class="aqa-ship-art' + (sunk ? ' sunk' : '') + '" transform="' + tf + '">' + body + '</g>';
  }

  function createBattleships(root, fx) {
    var B = {
      pGrid: [], eGrid: [], pShips: [], eShips: [],
      pShots: {}, eShots: {}, scans: {},
      streak: 0, shotsLeft: 0, radarReady: false, radarMode: false,
      salvoReady: false,
      placing: false, placeIdx: 0, placeHoriz: true,
      qIdx: 0, qShuffled: [], qCorrectIdx: 0, qAnswered: false, qFeedback: '',
      sunkBanner: '',
      winner: null, roomMsg: '', log: []
    };

    function placeRandomFleet() {
      var grid = new Array(100).fill(-1);
      var ships = [];
      BS_SHIPS.forEach(function (s, si) {
        var placed = false, tries = 0;
        while (!placed && tries++ < 300) {
          var horiz = Math.random() < 0.5;
          var r = Math.floor(Math.random() * (horiz ? 10 : 11 - s.len));
          var c = Math.floor(Math.random() * (horiz ? 11 - s.len : 10));
          var cells = [], ok = true;
          for (var k = 0; k < s.len; k++) {
            var idx = (r + (horiz ? 0 : k)) * 10 + (c + (horiz ? k : 0));
            if (grid[idx] !== -1) { ok = false; break; }
            cells.push(idx);
          }
          if (ok) {
            cells.forEach(function (idx) { grid[idx] = si; });
            ships.push({ key: s.key, name: s.name, len: s.len, horiz: horiz, cells: cells, hits: 0 });
            placed = true;
          }
        }
      });
      return { grid: grid, ships: ships };
    }

    function nextQuestion() {
      B.qIdx = Math.floor(Math.random() * BS_QUESTIONS.length);
      var q = BS_QUESTIONS[B.qIdx];
      var indexed = q.opts.map(function (txt, idx) { return { txt: txt, ok: idx === q.a }; });
      // Fisher-Yates shuffle so correct answer is NEVER always option A
      for (var i = indexed.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = indexed[i]; indexed[i] = indexed[j]; indexed[j] = tmp;
      }
      B.qShuffled = indexed;
      B.qCorrectIdx = indexed.findIndex(function (x) { return x.ok; });
      B.qAnswered = false;
      B.qFeedback = '';
    }

    function initGame() {
      var pf = placeRandomFleet(), ef = placeRandomFleet();
      B.pGrid = pf.grid; B.pShips = pf.ships;
      B.eGrid = ef.grid; B.eShips = ef.ships;
      B.pShots = {}; B.eShots = {}; B.scans = {};
      B.streak = 0; B.shotsLeft = 0; B.radarReady = false; B.radarMode = false; B.salvoReady = false;
      B.placing = false; B.placeIdx = 0; B.placeHoriz = true;
      B.sunkBanner = '';
      B.winner = null; B.log = ['Classic 10×10 Naval Command ready. Answer an options question to arm cannons.'];
      nextQuestion();
      render();
    }

    function startManualPlace() {
      B.pGrid = new Array(100).fill(-1);
      B.pShips = [];
      B.placing = true;
      B.placeIdx = 0;
      B.placeHoriz = true;
      B.log.unshift('Manual Deploy: click Your Fleet Grid to place ' + BS_SHIPS[0].name + ' (' + BS_SHIPS[0].len + ').');
      render();
    }

    function placeShipAt(idx) {
      if (!B.placing || B.placeIdx >= BS_SHIPS.length) return;
      var s = BS_SHIPS[B.placeIdx];
      var r = Math.floor(idx / 10), c = idx % 10;
      var horiz = B.placeHoriz;
      if (horiz && c + s.len > 10) return;
      if (!horiz && r + s.len > 10) return;
      var cells = [];
      for (var k = 0; k < s.len; k++) {
        var ci = (r + (horiz ? 0 : k)) * 10 + (c + (horiz ? k : 0));
        if (B.pGrid[ci] !== -1) return;
        cells.push(ci);
      }
      cells.forEach(function (ci) { B.pGrid[ci] = B.placeIdx; });
      B.pShips.push({ key: s.key, name: s.name, len: s.len, horiz: horiz, cells: cells, hits: 0 });
      B.placeIdx++;
      SFX.play('click');
      if (B.placeIdx >= BS_SHIPS.length) {
        B.placing = false;
        B.log.unshift('All 5 warships deployed! Answer questions to fire.');
      }
      render();
    }

    function aiFire() {
      if (B.winner) return;
      var candidates = [];
      Object.keys(B.eShots).forEach(function (k) {
        if (B.eShots[k] === 'hit') {
          var i = Number(k), r = Math.floor(i / 10), c = i % 10;
          [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].forEach(function (p) {
            if (p[0] >= 0 && p[0] < 10 && p[1] >= 0 && p[1] < 10) {
              var ni = p[0] * 10 + p[1];
              if (!B.eShots[ni]) candidates.push(ni);
            }
          });
        }
      });
      if (!candidates.length) {
        for (var i = 0; i < 100; i++) if (!B.eShots[i]) candidates.push(i);
      }
      if (!candidates.length) return;
      var pick = candidates[Math.floor(Math.random() * candidates.length)];
      var si = B.pGrid[pick];
      var coord = BS_COLS[pick % 10] + (Math.floor(pick / 10) + 1);
      if (si >= 0) {
        B.eShots[pick] = 'hit';
        B.pShips[si].hits++;
        B.log.unshift('Enemy HIT your ' + B.pShips[si].name + ' at ' + coord + '!');
        if (B.pShips.every(function (s) { return s.hits >= s.len; })) {
          B.winner = 'ai';
          Store.award(20, 35, { streak: true });
          B.log.unshift('Fleet lost! +20 Coins for training.');
        }
      } else {
        B.eShots[pick] = 'miss';
        B.log.unshift('Enemy missed at ' + coord + '.');
      }
    }

    function answerOption(optIdx) {
      if (B.qAnswered || B.winner) return;
      var q = BS_QUESTIONS[B.qIdx];
      var ok = optIdx === B.qCorrectIdx;
      B.qAnswered = true;
      if (ok) {
        B.streak++;
        var bonusShots = (B.streak > 0 && B.streak % 3 === 0) ? 3 : 1;
        B.shotsLeft += bonusShots;
        if (B.streak >= 2) B.radarReady = true;
        B.salvoReady = bonusShots === 3;
        B.qFeedback = 'CORRECT! +' + bonusShots + (bonusShots === 3 ? ' SALVO SHOTS' : ' Shot') + ' · ' + q.exp;
        SFX.play(bonusShots === 3 ? 'crit' : 'takeover');
        Store.award(10, 18, { shipQ: true, shipCorrect: true, streak: true });
      } else {
        B.streak = 0;
        B.qFeedback = 'Incorrect — ' + q.exp + ' Enemy fires back!';
        SFX.play('miss');
        Store.award(2, 6, { shipQ: true, shipCorrect: false, streak: true });
        aiFire();
      }
      render();
    }

    function fireAtEnemy(idx) {
      if (B.winner || B.placing) return;
      var r = Math.floor(idx / 10), c = idx % 10;
      var nx = (c + 0.5) / 10, ny = (r + 0.5) / 10;
      var coord = BS_COLS[c] + (r + 1);

      if (B.radarMode && B.radarReady) {
        B.radarMode = false; B.radarReady = false;
        var found = 0;
        for (var dr = 0; dr <= 1; dr++) {
          for (var dc = 0; dc <= 1; dc++) {
            var rr = Math.min(9, r + dr), cc = Math.min(9, c + dc);
            var ci = rr * 10 + cc;
            B.scans[ci] = B.eGrid[ci] >= 0 ? 'ship' : 'clear';
            if (B.eGrid[ci] >= 0) found++;
          }
        }
        SFX.play('radar');
        fx.ring(nx, ny, '#38bdf8', 74, 0.65);
        fx.floatText(nx, ny, found ? ('RADAR: ' + found + ' CONTACT!') : 'SECTOR CLEAR', '#38bdf8');
        B.log.unshift('2×2 Radar sweep at ' + coord + ': ' + found + ' ship contact(s).');
        render();
        return;
      }

      if (B.shotsLeft <= 0 || B.pShots[idx]) return;
      B.shotsLeft--;
      SFX.play('fire');
      fx.arc(0.5, 0.98, nx, ny, '#f5c65c', 0.28);

      var si = B.eGrid[idx];
      if (si >= 0) {
        B.pShots[idx] = 'hit';
        B.eShips[si].hits++;
        var sunk = B.eShips[si].hits >= B.eShips[si].len;
        SFX.play(sunk ? 'sunk' : 'hit');
        fx.burst(nx, ny, sunk ? '#f5c65c' : '#fb7185', sunk ? 36 : 22, sunk ? 195 : 145);
        fx.ring(nx, ny, sunk ? '#f5c65c' : '#fb7185', sunk ? 72 : 44, 0.52);
        fx.floatText(nx, ny, sunk ? (B.eShips[si].name.toUpperCase() + ' SUNK!') : 'HIT ' + coord + '!', sunk ? '#f5c65c' : '#fb7185');
        if (sunk) {
          B.sunkBanner = B.eShips[si].name.toUpperCase() + ' SUNK!';
          setTimeout(function () { B.sunkBanner = ''; var sb = root.querySelector('.aqa-sunk-banner'); if (sb) sb.remove(); }, 2200);
          triggerShake(root.querySelector('.aqa-bs-boards'));
          Store.award(25, 45, { streak: true });
          B.log.unshift(B.eShips[si].name.toUpperCase() + ' SUNK at ' + coord + '! (+25 Coins)');
        } else {
          B.log.unshift('Direct HIT at ' + coord + '!');
        }
        if (B.eShips.every(function (s) { return s.hits >= s.len; })) {
          B.winner = 'player';
          SFX.play('win');
          Store.award(90, 150, { shipWin: true, streak: true });
          B.log.unshift('VICTORY! Enemy fleet destroyed (+90 Coins & +150 XP).');
        }
      } else {
        B.pShots[idx] = 'miss';
        SFX.play('miss');
        fx.ring(nx, ny, '#94a3b8', 32, 0.42);
        fx.floatText(nx, ny, 'MISS ' + coord, '#cbd5e1');
        B.log.unshift('Splash at ' + coord + ' (Miss).');
      }

      if (B.shotsLeft === 0 && !B.winner) {
        aiFire();
        nextQuestion();
      }
      render();
    }

    function renderGrid10(isEnemy) {
      var colHdr = '<div class="aqa-bs-hdr-row"><span class="aqa-bs-corner"></span>' +
        BS_COLS.map(function (ch) { return '<span class="aqa-bs-ch">' + ch + '</span>'; }).join('') +
      '</div>';

      var rows = '';
      for (var r = 0; r < 10; r++) {
        rows += '<div class="aqa-bs-row"><span class="aqa-bs-rh">' + (r + 1) + '</span><div class="aqa-bs-row-cells">';
        for (var c = 0; c < 10; c++) {
          var i = r * 10 + c;
          if (isEnemy) {
            var st = B.pShots[i] || '';
            var sc = B.scans[i] || '';
            var peg = st === 'hit' ? '<span class="aqa-peg red"></span>' : (st === 'miss' ? '<span class="aqa-peg white"></span>' : '<span class="aqa-peg-hole"></span>');
            rows += '<button type="button" class="aqa-bs-cell ' + st + (sc ? ' scan-' + sc : '') + '" data-ec="' + i + '" aria-label="Target ' + BS_COLS[c] + (r + 1) + '">' + peg + '</button>';
          } else {
            var st2 = B.eShots[i] || '';
            var hasShip = B.pGrid[i] >= 0;
            var peg2 = st2 === 'hit' ? '<span class="aqa-peg red"></span>' : (st2 === 'miss' ? '<span class="aqa-peg white"></span>' : '<span class="aqa-peg-hole"></span>');
            rows += '<button type="button" class="aqa-bs-cell ' + (hasShip ? 'own ' : '') + st2 + (B.placing ? ' placeable' : '') + '" data-pc="' + i + '" aria-label="Fleet ' + BS_COLS[c] + (r + 1) + '">' + peg2 + '</button>';
          }
        }
        rows += '</div></div>';
      }

      // Overlay detailed top-down SVG warships over the 10x10 cells
      var shipsLayer = '';
      if (isEnemy) {
        shipsLayer = B.eShips.filter(function (s) { return s.hits >= s.len; }).map(function (s) { return renderWarshipGroup(s, true); }).join('');
      } else {
        shipsLayer = B.pShips.map(function (s) { return renderWarshipGroup(s, s.hits >= s.len); }).join('');
      }

      return '<div class="aqa-bs-grid10-wrap">' +
        colHdr +
        '<div class="aqa-bs-grid10-body">' +
          rows +
          '<div class="aqa-bs-ships-layer"><svg class="aqa-bs-ships-svg" viewBox="0 0 400 400" preserveAspectRatio="none">' + shipsLayer + '</svg></div>' +
          (isEnemy ? '<canvas class="aqa-fx-canvas" id="bsFxCanvas"></canvas>' : '') +
        '</div>' +
      '</div>';
    }

    function render() {
      var q = BS_QUESTIONS[B.qIdx];
      var eAlive = B.eShips.filter(function (s) { return s.hits < s.len; }).length;
      var pAlive = B.pShips.filter(function (s) { return s.hits < s.len; }).length;
      var optLetters = ['A', 'B', 'C', 'D'];

      root.innerHTML =
        '<div class="aqa-bs-top">' +
          '<div class="aqa-bs-kpis">' +
            '<span class="aqa-pill gold">Shots: <strong>' + B.shotsLeft + '</strong></span>' +
            '<span class="aqa-pill cyan">Streak: <strong>' + B.streak + '</strong></span>' +
            '<span class="aqa-pill">Enemy Fleet: <strong>' + eAlive + '/5</strong></span>' +
            '<span class="aqa-pill">Your Fleet: <strong>' + pAlive + '/5</strong></span>' +
          '</div>' +
          '<div class="aqa-bs-acts">' +
            (B.radarReady ? '<button type="button" class="aqa-gbtn aqa-gbtn-cyan" id="bsRadar">' + (B.radarMode ? 'Click Target 2×2…' : '2×2 Radar Scan') + '</button>' : '') +
            (B.placing
              ? '<button type="button" class="aqa-gbtn aqa-gbtn-gold" id="bsRotate">Rotate: ' + (B.placeHoriz ? 'Horizontal' : 'Vertical') + '</button><button type="button" class="aqa-gbtn" id="bsAutoDeploy">Auto-Deploy</button>'
              : '<button type="button" class="aqa-gbtn" id="bsManualPlace">Place Ships</button>') +
            '<button type="button" class="aqa-gbtn" id="bsRoomBtn">Create Room</button>' +
            '<button type="button" class="aqa-gbtn" id="bsReset">New Fleet</button>' +
          '</div>' +
        '</div>' +
        (B.roomMsg ? '<div class="aqa-notice">' + esc(B.roomMsg) + '</div>' : '') +
        '<div class="aqa-bs-qbox">' +
          '<div class="aqa-kicker">' + (B.placing ? 'MANUAL FLEET DEPLOYMENT — PLACE ' + (BS_SHIPS[B.placeIdx] ? BS_SHIPS[B.placeIdx].name.toUpperCase() + ' (' + BS_SHIPS[B.placeIdx].len + ' CELLS)' : '') : 'ANSWER TO UNLOCK CANNONS · 2-STREAK = 2×2 RADAR · 3-STREAK = 3-SHOT SALVO') + '</div>' +
          '<div class="aqa-bs-q">' + esc(q.q) + '</div>' +
          '<div class="aqa-bs-opts">' +
            B.qShuffled.map(function (opt, idx) {
              var cls = 'aqa-bs-opt';
              if (B.qAnswered) cls += opt.ok ? ' ok' : ' dim';
              return '<button type="button" class="' + cls + '" data-opt="' + idx + '"' + (B.qAnswered ? ' disabled' : '') + '><span class="aqa-opt-key">' + optLetters[idx] + '</span><span>' + esc(opt.txt) + '</span></button>';
            }).join('') +
          '</div>' +
          (B.qFeedback ? '<div class="aqa-bs-fb">' + esc(B.qFeedback) + (B.shotsLeft === 0 && !B.winner ? ' <button type="button" class="aqa-gbtn aqa-gbtn-gold" id="bsNextQ">Next Question →</button>' : '') + '</div>' : '') +
        '</div>' +
        '<div class="aqa-bs-boards">' +
          '<div class="aqa-bs-board-wrap">' +
            '<div class="aqa-bs-btitle">Target Sector (Enemy 10×10) — Red Peg = Hit · White Peg = Miss</div>' +
            renderGrid10(true) +
          '</div>' +
          '<div class="aqa-bs-board-wrap">' +
            '<div class="aqa-bs-btitle">Your Fleet Grid (10×10) — 5 Classic Warships</div>' +
            renderGrid10(false) +
          '</div>' +
          (B.sunkBanner ? '<div class="aqa-sunk-banner">' + esc(B.sunkBanner) + '</div>' : '') +
          (B.winner ? '<div class="aqa-banner-win"><h4>' + (B.winner === 'player' ? 'ENEMY FLEET SUNK!' : 'YOUR FLEET WAS SUNK') + '</h4><button type="button" class="aqa-gbtn aqa-gbtn-gold" id="bsAgain">Deploy Again</button></div>' : '') +
        '</div>' +
        '<div class="aqa-bs-fleet-legend">' +
          B.eShips.map(function (s) {
            var sunk = s.hits >= s.len;
            return '<span class="aqa-ship-chip' + (sunk ? ' sunk' : '') + '">' + esc(s.name) + ' (' + s.len + ')' + (sunk ? ' ✕' : '') + '</span>';
          }).join('') +
        '</div>' +
        '<div class="aqa-log">' + B.log.slice(0, 3).map(function (l) { return '<div>' + esc(l) + '</div>'; }).join('') + '</div>';

      fx.attach(root.querySelector('#bsFxCanvas'), { radar: true });

      root.querySelectorAll('[data-opt]').forEach(function (btn) {
        btn.addEventListener('click', function () { answerOption(Number(btn.getAttribute('data-opt'))); });
      });
      root.querySelectorAll('[data-ec]').forEach(function (cell) {
        cell.addEventListener('click', function () { fireAtEnemy(Number(cell.getAttribute('data-ec'))); });
      });
      root.querySelectorAll('[data-pc]').forEach(function (cell) {
        cell.addEventListener('click', function () { if (B.placing) placeShipAt(Number(cell.getAttribute('data-pc'))); });
      });
      var rBtn = root.querySelector('#bsRadar');
      if (rBtn) rBtn.addEventListener('click', function () { B.radarMode = !B.radarMode; render(); });
      var rotBtn = root.querySelector('#bsRotate');
      if (rotBtn) rotBtn.addEventListener('click', function () { B.placeHoriz = !B.placeHoriz; render(); });
      var autoBtn = root.querySelector('#bsAutoDeploy');
      if (autoBtn) autoBtn.addEventListener('click', function () {
        var pf = placeRandomFleet(); B.pGrid = pf.grid; B.pShips = pf.ships; B.placing = false; render();
      });
      var manBtn = root.querySelector('#bsManualPlace');
      if (manBtn) manBtn.addEventListener('click', startManualPlace);
      var nq = root.querySelector('#bsNextQ');
      if (nq) nq.addEventListener('click', function () { nextQuestion(); render(); });
      var rs = root.querySelector('#bsReset');
      if (rs) rs.addEventListener('click', initGame);
      var ag = root.querySelector('#bsAgain');
      if (ag) ag.addEventListener('click', initGame);
      var rm = root.querySelector('#bsRoomBtn');
      if (rm) rm.addEventListener('click', function () {
        Rooms.create('battleships', { grid: 10 }).then(function (res) { B.roomMsg = res.msg; render(); });
      });
    }

    initGame();
    return { destroy: function () { fx.stop(); } };
  }

  // =========================================================================
  // GAME 3: APOLLO FAMILY TCG (Faithful Pokémon TCG Tabletop + Apollo Twist)
  // =========================================================================
  var TCG_TYPES = {
    quant:  { icon: '⚡', label: 'Quant',  color: '#f0b93a', weak: 'shield', resist: 'proton' },
    shield: { icon: '🛡', label: 'Shield', color: '#fb7185', weak: 'proton', resist: 'crown' },
    proton: { icon: '🔥', label: 'Proton', color: '#38bdf8', weak: 'crown',  resist: 'quant' },
    crown:  { icon: '👑', label: 'Crown',  color: '#4ade80', weak: 'quant',  resist: 'shield' }
  };

  var TCG_CARDS = [
    { id: 'joe-1', name: 'Joe — Quant Architect', type: 'quant', tier: 'Rare', hp: 110, retreat: 1, art: 'joe', moves: [
      { name: 'Delta Strike', cost: 1, dmg: 30, desc: 'Clean precision hit' },
      { name: 'Probability Surge', cost: 2, dmg: 50, crit: 0.45, desc: '45% probability +20 dmg' }
    ]},
    { id: 'jen-1', name: 'Jen — Boardroom Ace', type: 'shield', tier: 'Rare', hp: 115, retreat: 1, art: 'jen', moves: [
      { name: 'Executive Edge', cost: 1, dmg: 25, shield: 15, desc: 'Deals 25 & +15 Shield' },
      { name: 'Capital Shield', cost: 2, dmg: 40, heal: 25, desc: 'Deals 40 & heals 25 HP' }
    ]},
    { id: 'joey-1', name: 'Joey — Venkman Buster', type: 'proton', tier: 'Gold', hp: 105, retreat: 1, art: 'joey', moves: [
      { name: 'Proton Stream', cost: 1, dmg: 30, desc: 'Rapid cyan proton beam' },
      { name: 'Ghost Trap Slam', cost: 2, dmg: 55, crit: 0.35, desc: 'High-impact slam' }
    ]},
    { id: 'jupiter-1', name: 'Jupiter — Alpha Hound', type: 'crown', tier: 'Gold', hp: 120, retreat: 1, art: 'jupiter', moves: [
      { name: 'Royal Bark', cost: 1, dmg: 30, shield: 10, desc: 'Deals 30 & +10 Shield' },
      { name: 'Golden Crown Blitz', cost: 2, dmg: 50, heal: 15, desc: 'Deals 50 & heals 15 HP' }
    ]},
    { id: 'duo-1', name: 'Joey & Jupiter — Tag Team', type: 'crown', tier: 'Ultra-Gold', hp: 140, retreat: 2, art: 'duo', moves: [
      { name: 'Twin Proton Dash', cost: 1, dmg: 35, desc: 'Synchronized family strike' },
      { name: 'Apollo Family Finale', cost: 3, dmg: 75, crit: 0.50, desc: '50% probability +25 dmg' }
    ]},
    { id: 'jupiter-2', name: 'Jupiter — Proton Pup', type: 'proton', tier: 'Gold', hp: 110, retreat: 1, art: 'jupiter-alt', moves: [
      { name: 'Paw Pounce', cost: 1, dmg: 30, energy: 1, desc: 'Deals 30 & +1 Energy' },
      { name: 'Ecto Howl', cost: 2, dmg: 50, shield: 15, desc: 'Deals 50 & +15 Shield' }
    ]},
    { id: 'joe-2', name: 'Joe — Iron Condor Pro', type: 'quant', tier: 'Gold', hp: 125, retreat: 1, art: 'joe', moves: [
      { name: 'Theta Harvest', cost: 1, dmg: 25, energy: 1, desc: 'Deals 25 & +1 Energy' },
      { name: 'Defined-Risk Lock', cost: 2, dmg: 45, shield: 20, desc: 'Deals 45 & +20 Shield' }
    ]},
    { id: 'jen-2', name: 'Jen — Risk Shield', type: 'shield', tier: 'Gold', hp: 130, retreat: 2, art: 'jen', moves: [
      { name: 'Hedge Matrix', cost: 1, dmg: 25, shield: 20, desc: 'Deals 25 & +20 Shield' },
      { name: 'Portfolio Rally', cost: 2, dmg: 40, heal: 30, desc: 'Deals 40 & heals 30 HP' }
    ]},
    { id: 'joey-2', name: 'Joey — Trap Deployer', type: 'proton', tier: 'Rare', hp: 100, retreat: 1, art: 'joey', moves: [
      { name: 'Volt Snare', cost: 1, dmg: 30, shield: 10, desc: 'Deals 30 & +10 Shield' },
      { name: 'Overcharge Pack', cost: 2, dmg: 50, energy: 1, desc: 'Deals 50 & +1 Energy' }
    ]},
    { id: 'joe-3', name: 'Joe — Genesis Founder', type: 'quant', tier: 'Ultra-Gold', hp: 138, retreat: 2, art: 'joe', moves: [
      { name: 'Black & Gold Beam', cost: 1, dmg: 35, energy: 1, desc: 'Deals 35 & +1 Energy' },
      { name: 'Apollo Orbital Strike', cost: 3, dmg: 70, shield: 20, desc: 'Deals 70 & +20 Shield' }
    ]},
    { id: 'jen-3', name: 'Jen — Sovereign Crown', type: 'shield', tier: 'Ultra-Gold', hp: 136, retreat: 2, art: 'jen', moves: [
      { name: 'Gold Compass', cost: 1, dmg: 30, heal: 20, desc: 'Deals 30 & heals 20 HP' },
      { name: 'Apex Strategy', cost: 3, dmg: 65, shield: 25, desc: 'Deals 65 & +25 Shield' }
    ]},
    { id: 'jupiter-3', name: 'Jupiter — King of Paws', type: 'crown', tier: 'Ultra-Gold', hp: 135, retreat: 2, art: 'jupiter', moves: [
      { name: 'Crown Gleam', cost: 1, dmg: 30, heal: 15, desc: 'Deals 30 & heals 15 HP' },
      { name: 'Alpha Roar', cost: 3, dmg: 70, crit: 0.45, desc: '45% probability +20 dmg' }
    ]},
    { id: 'joey-3', name: 'Joey — Venkman Leader', type: 'proton', tier: 'Ultra-Gold', hp: 132, retreat: 2, art: 'joey', moves: [
      { name: 'Neutrona Lash', cost: 1, dmg: 35, desc: 'High-speed proton hit' },
      { name: 'Cross the Streams', cost: 3, dmg: 75, crit: 0.40, desc: 'Massive 75 dmg blast' }
    ]},
    { id: 'joe-4', name: 'Joe — Market Scout', type: 'quant', tier: 'Common', hp: 95, retreat: 1, art: 'joe', moves: [
      { name: 'Tape Read', cost: 1, dmg: 25, desc: 'Quick tactical hit' },
      { name: 'Spread Sweep', cost: 2, dmg: 40, desc: 'Solid 40 damage' }
    ]},
    { id: 'jen-4', name: 'Jen — Morning Brief', type: 'shield', tier: 'Common', hp: 98, retreat: 1, art: 'jen', moves: [
      { name: 'Checklist Jab', cost: 1, dmg: 20, heal: 15, desc: 'Deals 20 & heals 15 HP' },
      { name: 'Calm Execution', cost: 2, dmg: 40, shield: 15, desc: 'Deals 40 & +15 Shield' }
    ]},
    { id: 'jupiter-4', name: 'Jupiter — Good Boy', type: 'crown', tier: 'Common', hp: 96, retreat: 1, art: 'jupiter-alt', moves: [
      { name: 'Tail Wag', cost: 1, dmg: 25, energy: 1, desc: 'Deals 25 & +1 Energy' },
      { name: 'Zoomie Rush', cost: 2, dmg: 45, desc: 'Fast 45 damage' }
    ]}
  ];

  function cardById(id) {
    return TCG_CARDS.find(function (c) { return c.id === id; }) || TCG_CARDS[0];
  }

  // Lush edge-to-edge full-art SVG illustrations for Joe & Jen (NEVER realistic faces, NEVER tiny crests in empty boxes!)
  function fullArtSvg(who, uid) {
    var id = esc(uid || who);
    if (who === 'joe') {
      return '<svg viewBox="0 0 280 180" preserveAspectRatio="xMidYMid slice" class="aqa-fullart-svg" aria-label="Joe Full-Art Quant Illustration">' +
        '<defs>' +
          '<radialGradient id="jg_' + id + '" cx="50%" cy="42%" r="65%"><stop offset="0%" stop-color="#f5c65c" stop-opacity=".42"/><stop offset="55%" stop-color="#142952"/><stop offset="100%" stop-color="#050a18"/></radialGradient>' +
          '<linearGradient id="jline_' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff0b3"/><stop offset="50%" stop-color="#f0b93a"/><stop offset="100%" stop-color="#b87810"/></linearGradient>' +
        '</defs>' +
        '<rect width="280" height="180" fill="url(#jg_' + id + ')"/>' +
        // Perspective trading grid + candlestick skyline
        '<path d="M0 140 L280 140 M0 160 L280 160 M40 120 L0 180 M100 120 L70 180 M180 120 L210 180 M240 120 L280 180" stroke="rgba(56,189,248,.22)" stroke-width="1"/>' +
        '<g fill="#4ade80" fill-opacity=".35"><rect x="18" y="96" width="8" height="36" rx="2"/><rect x="38" y="82" width="8" height="50" rx="2"/><rect x="58" y="102" width="8" height="30" rx="2"/><rect x="214" y="76" width="8" height="56" rx="2"/><rect x="234" y="64" width="8" height="68" rx="2"/><rect x="254" y="88" width="8" height="44" rx="2"/></g>' +
        // Probability Bell-Curve Laser Arc
        '<path d="M 10,136 Q 85,134 115,62 T 140,28 T 165,62 Q 195,134 270,136" fill="none" stroke="#38bdf8" stroke-width="2.5" stroke-opacity=".75"/>' +
        '<path d="M 10,136 Q 85,134 115,62 T 140,28 T 165,62 Q 195,134 270,136 L270,180 L10,180 Z" fill="#38bdf8" fill-opacity=".08"/>' +
        // Radiant Golden Hex Command Crest
        '<circle cx="140" cy="84" r="56" fill="none" stroke="#f0b93a" stroke-opacity=".32" stroke-width="1.5" stroke-dasharray="5 5"/>' +
        '<polygon points="140,22 192,52 192,114 140,144 88,114 88,52" fill="#09152d" fill-opacity=".92" stroke="url(#jline_' + id + ')" stroke-width="3.2"/>' +
        '<polygon points="140,34 180,58 180,108 140,132 100,108 100,58" fill="none" stroke="rgba(245,198,92,.45)" stroke-width="1.2"/>' +
        '<path d="M114 110 L132 56 L148 56 L166 110 M122 92 L158 92" fill="none" stroke="url(#jline_' + id + ')" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<circle cx="140" cy="40" r="4.5" fill="#fff0b3"/>' +
      '</svg>';
    }
    return '<svg viewBox="0 0 280 180" preserveAspectRatio="xMidYMid slice" class="aqa-fullart-svg" aria-label="Jen Full-Art Strategist Illustration">' +
      '<defs>' +
        '<radialGradient id="ng_' + id + '" cx="50%" cy="42%" r="65%"><stop offset="0%" stop-color="#fb7185" stop-opacity=".40"/><stop offset="55%" stop-color="#22163b"/><stop offset="100%" stop-color="#070a18"/></radialGradient>' +
        '<linearGradient id="nline_' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffe4e6"/><stop offset="50%" stop-color="#fb7185"/><stop offset="100%" stop-color="#f0b93a"/></linearGradient>' +
      '</defs>' +
      '<rect width="280" height="180" fill="url(#ng_' + id + ')"/>' +
      // Luminous Geometric Facets & Chessboard Tactical Grid
      '<path d="M0 138 L280 138 M0 158 L280 158 M60 120 L10 180 M115 120 L95 180 M165 120 L185 180 M220 120 L270 180" stroke="rgba(251,113,133,.25)" stroke-width="1"/>' +
      '<polygon points="0,0 90,0 40,80" fill="#fb7185" fill-opacity=".10"/><polygon points="280,0 190,0 240,80" fill="#f0b93a" fill-opacity=".10"/>' +
      '<circle cx="140" cy="86" r="58" fill="none" stroke="#fda4af" stroke-opacity=".35" stroke-width="1.5" stroke-dasharray="6 5"/>' +
      // Sovereign Diamond Crown & Shield Emblem
      '<polygon points="140,18 198,86 140,152 82,86" fill="#121430" fill-opacity=".92" stroke="url(#nline_' + id + ')" stroke-width="3.2"/>' +
      '<path d="M112 68 L124 46 L140 60 L156 46 L168 68 Z" fill="url(#nline_' + id + ')" fill-opacity=".9"/>' +
      '<path d="M120 78 L160 78 M146 78 L146 112 C146 124 128 128 118 118" fill="none" stroke="url(#nline_' + id + ')" stroke-width="5.2" stroke-linecap="round"/>' +
      '<circle cx="140" cy="34" r="4" fill="#ffe4e6"/>' +
    '</svg>';
  }

  function createFamilyTCG(root, fx) {
    var T = {
      tab: 'battle', // battle | packs | collection
      pDeck: [], pHand: [], pActive: null, pBench: [], pDiscard: [], pPrizes: 3,
      eDeck: [], eActive: null, eBench: [], eDiscard: [], ePrizes: 3,
      turn: 1,
      energyAttachedThisTurn: false,
      attachMode: false,
      busy: false,
      winner: null,
      lastPack: null,
      log: []
    };

    function makeInstance(cardId) {
      var c = cardById(cardId);
      return { card: c, hp: c.hp, maxHp: c.hp, energy: 0, shield: 0 };
    }

    function buildShuffledDeck(ids) {
      var base = ids.slice();
      // Build a 6-card deck from player's 3 chosen favorites + 3 collection backups
      var coll = Store.get().collection;
      coll.forEach(function (cid) { if (base.length < 6 && base.indexOf(cid) < 0) base.push(cid); });
      while (base.length < 6) base.push(TCG_CARDS[base.length % TCG_CARDS.length].id);
      return base.sort(function () { return Math.random() - 0.5; }).map(makeInstance);
    }

    function startBattle() {
      var st = Store.get();
      var pAll = buildShuffledDeck(st.deck);
      var ePool = TCG_CARDS.slice().sort(function () { return Math.random() - 0.5; }).slice(0, 6).map(function (c) { return makeInstance(c.id); });

      T.pActive = pAll.shift();
      T.pBench = [pAll.shift()];
      T.pHand = [pAll.shift(), pAll.shift()];
      T.pDeck = pAll;
      T.pDiscard = [];
      T.pPrizes = 3;

      T.eActive = ePool.shift();
      T.eBench = [ePool.shift(), ePool.shift()];
      T.eDeck = ePool;
      T.eDiscard = [];
      T.ePrizes = 3;

      T.turn = 1;
      T.energyAttachedThisTurn = false;
      T.attachMode = false;
      T.busy = false;
      T.winner = null;
      T.log = ['Pokémon-style Tabletop ready! Attach 1 ⚡ Energy per turn, deploy Bench cards, and collect all 3 Prize Cards!'];
      render();
    }

    function attachEnergyTo(target) {
      if (T.busy || T.winner || T.energyAttachedThisTurn || !target) return;
      target.energy = Math.min(5, target.energy + 1);
      T.energyAttachedThisTurn = true;
      T.attachMode = false;
      SFX.play('click');
      fx.burst(0.5, 0.65, '#f5c65c', 16, 120);
      fx.floatText(0.5, 0.60, '+1 ⚡ ENERGY', '#f5c65c');
      T.log.unshift('Attached ⚡ Energy to ' + target.card.name + ' (' + target.energy + ' total).');
      render();
    }

    function playFromHand(handIdx) {
      if (T.busy || T.winner || T.pBench.length >= 3) return;
      var inst = T.pHand.splice(handIdx, 1)[0];
      if (!inst) return;
      T.pBench.push(inst);
      SFX.play('click');
      T.log.unshift('Deployed ' + inst.card.name + ' to Bench.');
      render();
    }

    function swapWithBench(benchIdx) {
      if (T.busy || T.winner || !T.pBench[benchIdx]) return;
      if (T.pActive && T.pActive.hp > 0) {
        var cost = T.pActive.card.retreat || 1;
        if (T.pActive.energy < cost) {
          T.log.unshift('Need ' + cost + ' ⚡ Energy on Active card to Retreat.');
          render();
          return;
        }
        T.pActive.energy -= cost;
        var old = T.pActive;
        T.pActive = T.pBench.splice(benchIdx, 1)[0];
        T.pBench.push(old);
        SFX.play('click');
        T.log.unshift('Retreated ' + old.card.name + ' → ' + T.pActive.card.name + ' is now Active!');
      } else {
        T.pActive = T.pBench.splice(benchIdx, 1)[0];
        SFX.play('click');
        T.log.unshift(T.pActive.card.name + ' steps into Active slot!');
      }
      render();
    }

    function calcDamage(atkInst, defInst, mv) {
      var dmg = mv.dmg;
      var crit = !!(mv.crit && Math.random() < mv.crit);
      if (crit) dmg += 20;
      var aType = TCG_TYPES[atkInst.card.type] || TCG_TYPES.quant;
      var dType = TCG_TYPES[defInst.card.type] || TCG_TYPES.quant;
      var weakHit = dType.weak === atkInst.card.type;
      var resHit = dType.resist === atkInst.card.type;
      if (weakHit) dmg = Math.round(dmg * 1.5);
      if (resHit) dmg = Math.max(10, dmg - 10);
      var blocked = Math.min(defInst.shield, dmg);
      defInst.shield -= blocked;
      dmg -= blocked;
      return { dmg: dmg, crit: crit, weakHit: weakHit, resHit: resHit };
    }

    function useAttack(moveIdx) {
      if (T.busy || T.winner || !T.pActive || !T.eActive) return;
      var mv = T.pActive.card.moves[moveIdx];
      if (!mv || T.pActive.energy < mv.cost) return;
      T.busy = true;

      var res = calcDamage(T.pActive, T.eActive, mv);
      T.eActive.hp = Math.max(0, T.eActive.hp - res.dmg);
      if (mv.shield) T.pActive.shield += mv.shield;
      if (mv.heal) T.pActive.hp = Math.min(T.pActive.maxHp, T.pActive.hp + mv.heal);
      if (mv.energy) T.pActive.energy = Math.min(5, T.pActive.energy + mv.energy);

      var pEl = root.querySelector('.aqa-mat-p-active .aqa-tcg-card');
      if (pEl) { pEl.classList.add('slam-up'); }
      SFX.play(res.crit || res.weakHit ? 'crit' : 'slam');
      fx.burst(0.5, 0.28, res.crit ? '#f5c65c' : '#38bdf8', res.crit ? 34 : 22, 175);
      fx.ring(0.5, 0.28, res.crit ? '#f5c65c' : '#fb7185', 58, 0.48);
      fx.floatText(0.5, 0.22, '-' + res.dmg + (res.weakHit ? ' WEAK!' : res.crit ? ' CRIT!' : ''), res.crit || res.weakHit ? '#f5c65c' : '#fb7185');
      if (mv.heal) fx.floatText(0.5, 0.68, '+' + mv.heal + ' HP', '#4ade80');
      triggerShake(root.querySelector('.aqa-tcg-mat'));
      T.log.unshift(T.pActive.card.name + ' used ' + mv.name + ' for ' + res.dmg + ' dmg' + (res.weakHit ? ' (Weakness!)' : '') + '!');

      // Check Enemy KO -> Draw Prize Card!
      if (T.eActive.hp <= 0) {
        T.eDiscard.push(T.eActive);
        T.pPrizes = Math.max(0, T.pPrizes - 1);
        SFX.play('prize');
        fx.burst(0.14, 0.66, '#f5c65c', 30, 170);
        fx.floatText(0.18, 0.62, 'PRIZE CARD DRAWN!', '#f5c65c');
        T.log.unshift('KNOCKOUT! You drew a Gold Prize Card (' + (3 - T.pPrizes) + '/3 collected)!');
        if (T.pPrizes === 0 || (!T.eBench.length && !T.eDeck.length)) {
          T.winner = 'player';
          T.eActive = null;
          T.busy = false;
          SFX.play('win');
          Store.award(90, 150, { tcgWin: true, streak: true });
          T.log.unshift('VICTORY! Collected all 3 Prize Cards (+90 Coins & +150 XP).');
          render();
          return;
        }
        T.eActive = T.eBench.shift() || T.eDeck.shift() || null;
      }

      render();
      setTimeout(aiTurn, 650);
    }

    function aiTurn() {
      if (T.winner || !T.eActive) { T.busy = false; render(); return; }
      // AI draws & deploys bench if needed, attaches 1 energy
      if (T.eBench.length < 3 && T.eDeck.length) T.eBench.push(T.eDeck.shift());
      T.eActive.energy = Math.min(5, T.eActive.energy + 1);

      var usable = T.eActive.card.moves.filter(function (m) { return T.eActive.energy >= m.cost; });
      var mv = usable.length ? usable[usable.length - 1] : T.eActive.card.moves[0];
      if (T.eActive.energy >= mv.cost && T.pActive) {
        var res = calcDamage(T.eActive, T.pActive, mv);
        T.pActive.hp = Math.max(0, T.pActive.hp - res.dmg);
        if (mv.shield) T.eActive.shield += mv.shield;
        if (mv.heal) T.eActive.hp = Math.min(T.eActive.maxHp, T.eActive.hp + mv.heal);
        SFX.play('slam');
        fx.burst(0.5, 0.70, '#fb7185', 20, 150);
        fx.floatText(0.5, 0.66, '-' + res.dmg, '#fb7185');
        T.log.unshift('Rival ' + T.eActive.card.name + ' used ' + mv.name + ' (-' + res.dmg + ' HP).');

        if (T.pActive.hp <= 0) {
          T.pDiscard.push(T.pActive);
          T.ePrizes = Math.max(0, T.ePrizes - 1);
          T.log.unshift('Your Active card was Knocked Out! Rival draws a Prize Card.');
          if (T.ePrizes === 0 || (!T.pBench.length && !T.pHand.length)) {
            T.winner = 'ai';
            T.pActive = null;
            T.busy = false;
            Store.award(25, 45, { streak: true });
            T.log.unshift('Rival took all 3 Prize Cards. +25 Coins earned.');
            render();
            return;
          }
          T.pActive = T.pBench.shift() || T.pHand.shift() || null;
        }
      }

      // Start player's next turn: Draw 1 card + reset Energy attachment
      T.turn++;
      T.energyAttachedThisTurn = false;
      if (T.pDeck.length && T.pHand.length < 5) {
        var drawn = T.pDeck.shift();
        T.pHand.push(drawn);
        T.log.unshift('Turn ' + T.turn + ': Drew ' + drawn.card.name + '. Attach +1 ⚡ Energy!');
      } else {
        T.log.unshift('Turn ' + T.turn + ': Attach +1 ⚡ Energy and attack!');
      }
      T.busy = false;
      render();
    }

    function openBoosterPack() {
      if (!Store.spendCoins(60)) {
        T.lastPack = { error: 'Need 60 Coins to open a Gold Booster Pack. Win matches or answer Battleships questions!' };
        render();
        return;
      }
      var pulls = [];
      for (var i = 0; i < 3; i++) {
        var roll = Math.random();
        var pool = TCG_CARDS.filter(function (c) {
          if (roll > 0.84) return c.tier === 'Ultra-Gold';
          if (roll > 0.50) return c.tier === 'Gold';
          if (roll > 0.22) return c.tier === 'Rare';
          return c.tier === 'Common';
        });
        var pick = pool[Math.floor(Math.random() * pool.length)] || TCG_CARDS[0];
        var dup = Store.addCard(pick.id);
        pulls.push({ card: pick, dup: dup });
      }
      var st = Store.get();
      st.stats.packsOpened = (st.stats.packsOpened || 0) + 1;
      T.lastPack = { pulls: pulls };
      SFX.play('pack');
      render();
      setTimeout(function () { fx.burst(0.5, 0.45, '#f5c65c', 42, 210); fx.ring(0.5, 0.45, '#f5c65c', 96, 0.65); }, 40);
    }

    function renderCardHtml(card, opts) {
      opts = opts || {};
      var inst = opts.inst;
      var tp = TCG_TYPES[card.type] || TCG_TYPES.quant;
      var weakTp = TCG_TYPES[tp.weak] || TCG_TYPES.quant;
      var resTp = TCG_TYPES[tp.resist] || TCG_TYPES.shield;
      var stars = card.tier === 'Ultra-Gold' ? '★★★' : (card.tier === 'Gold' ? '★★' : (card.tier === 'Rare' ? '★' : '●'));
      var artHtml = (card.art === 'joe' || card.art === 'jen')
        ? fullArtSvg(card.art, card.id + '_' + (opts.uid || ''))
        : avatarMarkup(card.art, card.name);

      var energyOrbs = '';
      if (inst) {
        for (var e = 0; e < inst.energy; e++) energyOrbs += '<span class="aqa-e-orb" data-tp="' + card.type + '">' + tp.icon + '</span>';
      }

      var movesHtml = '';
      if (!opts.mini) {
        movesHtml = '<div class="aqa-pk-moves">' +
          card.moves.map(function (m, mi) {
            var dots = '';
            for (var d = 0; d < m.cost; d++) dots += '<span class="aqa-m-cost" data-tp="' + card.type + '">' + tp.icon + '</span>';
            var playable = opts.interactive && inst && !T.busy && !T.winner && inst.energy >= m.cost;
            if (opts.interactive) {
              return '<button type="button" class="aqa-pk-mv btn' + (playable ? ' ready' : '') + '" data-mv="' + mi + '"' + (playable ? '' : ' disabled') + '>' +
                '<span class="aqa-pk-mv-l">' + dots + '<strong>' + esc(m.name) + '</strong></span>' +
                '<span class="aqa-pk-mv-d">' + m.dmg + '</span>' +
              '</button>';
            }
            return '<div class="aqa-pk-mv"><span class="aqa-pk-mv-l">' + dots + '<strong>' + esc(m.name) + '</strong></span><span class="aqa-pk-mv-d">' + m.dmg + '</span></div>';
          }).join('') +
        '</div>';
      }

      var hpCur = inst ? inst.hp : card.hp;
      var hpPct = inst ? Math.max(0, Math.round((inst.hp / inst.maxHp) * 100)) : 100;

      return '<div class="aqa-tcg-card tier-' + card.tier.toLowerCase().replace(/[^a-z]/g, '') + (opts.mini ? ' mini' : '') + (opts.attachable ? ' attachable' : '') + '" data-tp="' + card.type + '"' + (opts.attr || '') + '>' +
        '<div class="aqa-tcg-holo"></div>' +
        '<div class="aqa-pk-head">' +
          '<span class="aqa-pk-nm">' + esc(card.name) + '</span>' +
          '<span class="aqa-pk-hp"><b>' + hpCur + '</b> HP <i class="aqa-pk-tp" data-tp="' + card.type + '">' + tp.icon + '</i></span>' +
        '</div>' +
        '<div class="aqa-pk-art">' + artHtml + (inst && inst.shield ? '<span class="aqa-pk-sh">🛡 +' + inst.shield + '</span>' : '') + (energyOrbs ? '<div class="aqa-pk-eorbs">' + energyOrbs + '</div>' : '') + '</div>' +
        (inst ? '<div class="aqa-hp-bar"><svg class="aqa-hp-svg" viewBox="0 0 100 6" preserveAspectRatio="none"><rect width="' + hpPct + '" height="6" rx="3" fill="#4ade80"/></svg></div>' : '') +
        movesHtml +
        (!opts.mini ? '<div class="aqa-pk-foot"><span>W: ' + weakTp.icon + '×1.5</span><span>R: ' + resTp.icon + '-10</span><span>Retreat ' + (card.retreat || 1) + '</span><span class="aqa-pk-star">' + stars + '</span></div>' : '') +
      '</div>';
    }

    function renderPrizeStack(count, label) {
      var cards = '';
      for (var i = 0; i < 3; i++) {
        cards += '<div class="aqa-prize-card' + (i < count ? ' remain' : ' drawn') + '">' + (i < count ? '<span>★</span>' : '✓') + '</div>';
      }
      return '<div class="aqa-mat-prizes"><div class="aqa-mat-zlabel">' + label + ' (' + count + '/3)</div><div class="aqa-prize-stack">' + cards + '</div></div>';
    }

    function bindTilt(container) {
      container.querySelectorAll('.aqa-tcg-card').forEach(function (card) {
        card.addEventListener('pointermove', function (ev) {
          var r = card.getBoundingClientRect();
          var x = (ev.clientX - r.left) / r.width - 0.5;
          var y = (ev.clientY - r.top) / r.height - 0.5;
          card.style.transform = 'perspective(700px) rotateY(' + (x * 11).toFixed(1) + 'deg) rotateX(' + (-y * 11).toFixed(1) + 'deg)';
        });
        card.addEventListener('pointerleave', function () { card.style.transform = ''; });
      });
    }

    function render() {
      var st = Store.get();
      var nav =
        '<div class="aqa-tcg-nav">' +
          '<button type="button" class="aqa-gbtn' + (T.tab === 'battle' ? ' aqa-gbtn-gold' : '') + '" data-ttab="battle">Tabletop Battle</button>' +
          '<button type="button" class="aqa-gbtn' + (T.tab === 'packs' ? ' aqa-gbtn-gold' : '') + '" data-ttab="packs">Gold Booster Packs (60 Coins)</button>' +
          '<button type="button" class="aqa-gbtn' + (T.tab === 'collection' ? ' aqa-gbtn-gold' : '') + '" data-ttab="collection">Collection (' + st.collection.length + '/' + TCG_CARDS.length + ')</button>' +
          '<div class="aqa-tcg-coins">Coins: <strong>' + st.coins + '</strong></div>' +
        '</div>';

      if (T.tab === 'battle') {
        var eBenchHtml = [0, 1, 2].map(function (i) {
          var b = T.eBench[i];
          return b ? renderCardHtml(b.card, { inst: b, mini: true, uid: 'eb' + i }) : '<div class="aqa-bench-empty">Bench</div>';
        }).join('');
        var pBenchHtml = [0, 1, 2].map(function (i) {
          var b = T.pBench[i];
          if (!b) return '<div class="aqa-bench-empty">Open Bench</div>';
          return '<div class="aqa-bench-slot" data-pbench="' + i + '" title="' + (T.attachMode ? 'Click to attach Energy' : 'Click to Retreat/Swap into Active') + '">' +
            renderCardHtml(b.card, { inst: b, mini: true, attachable: T.attachMode, uid: 'pb' + i }) +
          '</div>';
        }).join('');

        root.innerHTML = nav +
          '<div class="aqa-tcg-toolbar">' +
            '<div class="aqa-tcg-status">Turn ' + T.turn + ' · ' + (T.energyAttachedThisTurn ? 'Energy attached ✓ — Choose an Attack!' : 'Step 1: Attach 1 ⚡ Energy to Active or Bench') + '</div>' +
            '<div class="aqa-tcg-tacts">' +
              (!T.energyAttachedThisTurn && !T.winner ? '<button type="button" class="aqa-gbtn aqa-gbtn-gold" id="tcgAttachActive">⚡ Attach Energy to Active</button><button type="button" class="aqa-gbtn' + (T.attachMode ? ' aqa-gbtn-cyan' : '') + '" id="tcgAttachBench">' + (T.attachMode ? 'Click a Bench Card…' : 'Attach to Bench') + '</button>' : '') +
              '<button type="button" class="aqa-gbtn" id="tcgNewBattle">New Battle</button>' +
            '</div>' +
          '</div>' +
          '<div class="aqa-tcg-mat">' +
            '<canvas class="aqa-fx-canvas" id="tcgFxCanvas"></canvas>' +
            // OPPONENT HALF OF PLAYMAT
            '<div class="aqa-mat-half opp">' +
              renderPrizeStack(T.ePrizes, 'Rival Prizes') +
              '<div class="aqa-mat-center">' +
                '<div class="aqa-mat-bench">' + eBenchHtml + '</div>' +
                '<div class="aqa-mat-active aqa-mat-e-active">' +
                  (T.eActive ? renderCardHtml(T.eActive.card, { inst: T.eActive, uid: 'ea' }) : '<div class="aqa-bench-empty">KO</div>') +
                '</div>' +
              '</div>' +
              '<div class="aqa-mat-piles">' +
                '<div class="aqa-pile deck"><span>DECK</span><strong>' + T.eDeck.length + '</strong></div>' +
                '<div class="aqa-pile discard"><span>DISCARD</span><strong>' + T.eDiscard.length + '</strong></div>' +
              '</div>' +
            '</div>' +
            '<div class="aqa-mat-divider"><span>APOLLO FAMILY TCG · COLLECT 3 PRIZE CARDS TO WIN</span></div>' +
            // PLAYER HALF OF PLAYMAT
            '<div class="aqa-mat-half player">' +
              renderPrizeStack(T.pPrizes, 'Your Prizes') +
              '<div class="aqa-mat-center">' +
                '<div class="aqa-mat-active aqa-mat-p-active">' +
                  (T.pActive ? renderCardHtml(T.pActive.card, { inst: T.pActive, interactive: true, uid: 'pa' }) : '<div class="aqa-bench-empty">Pick Bench</div>') +
                '</div>' +
                '<div class="aqa-mat-bench">' + pBenchHtml + '</div>' +
              '</div>' +
              '<div class="aqa-mat-piles">' +
                '<div class="aqa-pile deck"><span>DECK</span><strong>' + T.pDeck.length + '</strong></div>' +
                '<div class="aqa-pile discard"><span>DISCARD</span><strong>' + T.pDiscard.length + '</strong></div>' +
              '</div>' +
            '</div>' +
            (T.winner ? '<div class="aqa-banner-win"><h4>' + (T.winner === 'player' ? 'ALL 3 PRIZE CARDS COLLECTED!' : 'RIVAL COLLECTED 3 PRIZES') + '</h4><button type="button" class="aqa-gbtn aqa-gbtn-gold" id="tcgRematch">Battle Again</button></div>' : '') +
          '</div>' +
          // PLAYER HAND BAR
          '<div class="aqa-tcg-hand">' +
            '<div class="aqa-mat-zlabel">YOUR HAND (' + T.pHand.length + ') — Click a card to deploy to open Bench slot:</div>' +
            '<div class="aqa-hand-cards">' +
              (T.pHand.length
                ? T.pHand.map(function (h, hi) {
                    return '<button type="button" class="aqa-hand-btn" data-hand="' + hi + '"' + (T.pBench.length >= 3 ? ' disabled' : '') + '>' +
                      '<span>' + (TCG_TYPES[h.card.type] ? TCG_TYPES[h.card.type].icon : '⚡') + '</span> <strong>' + esc(h.card.name) + '</strong> <small>' + h.card.hp + ' HP</small>' +
                    '</button>';
                  }).join('')
                : '<span class="aqa-hand-empty">No cards in hand — draw 1 at start of next turn.</span>') +
            '</div>' +
          '</div>' +
          '<div class="aqa-log">' + T.log.slice(0, 3).map(function (l) { return '<div>' + esc(l) + '</div>'; }).join('') + '</div>';

        fx.attach(root.querySelector('#tcgFxCanvas'), { radar: false });
        bindTilt(root);

        root.querySelectorAll('[data-mv]').forEach(function (b) {
          b.addEventListener('click', function () { useAttack(Number(b.getAttribute('data-mv'))); });
        });
        root.querySelectorAll('[data-hand]').forEach(function (b) {
          b.addEventListener('click', function () { playFromHand(Number(b.getAttribute('data-hand'))); });
        });
        root.querySelectorAll('[data-pbench]').forEach(function (el) {
          el.addEventListener('click', function () {
            var bi = Number(el.getAttribute('data-pbench'));
            if (T.attachMode) attachEnergyTo(T.pBench[bi]);
            else swapWithBench(bi);
          });
        });
        var aa = root.querySelector('#tcgAttachActive');
        if (aa) aa.addEventListener('click', function () { attachEnergyTo(T.pActive); });
        var ab = root.querySelector('#tcgAttachBench');
        if (ab) ab.addEventListener('click', function () { T.attachMode = !T.attachMode; render(); });
        var nb = root.querySelector('#tcgNewBattle');
        if (nb) nb.addEventListener('click', startBattle);
        var rm = root.querySelector('#tcgRematch');
        if (rm) rm.addEventListener('click', startBattle);
      } else if (T.tab === 'packs') {
        root.innerHTML = nav +
          '<div class="aqa-tcg-pack-stage">' +
            '<canvas class="aqa-fx-canvas" id="tcgFxCanvas"></canvas>' +
            '<div class="aqa-pack-foil" id="tcgRipPack">' +
              '<img src="brand/png/emblem-header-96.png" alt="ApolloQLabs">' +
              '<div class="aqa-pack-title">APOLLO FAMILY<br>GOLD BOOSTER</div>' +
              '<div class="aqa-pack-sub">3 Full-Art Holographic Cards · 60 Coins</div>' +
              '<button type="button" class="aqa-gbtn aqa-gbtn-gold">Rip Open Pack</button>' +
            '</div>' +
            (T.lastPack && T.lastPack.error ? '<div class="aqa-notice">' + esc(T.lastPack.error) + '</div>' : '') +
            (T.lastPack && T.lastPack.pulls ? '<div class="aqa-pack-pulls">' + T.lastPack.pulls.map(function (p, pi) {
              return '<div class="aqa-pull-wrap">' + renderCardHtml(p.card, { uid: 'pk' + pi }) + '<div class="aqa-pull-tag">' + (p.dup ? 'Duplicate → +35 Coins' : 'NEW CARD!') + '</div></div>';
            }).join('') + '</div>' : '') +
          '</div>';
        fx.attach(root.querySelector('#tcgFxCanvas'), { radar: false });
        bindTilt(root);
        var rip = root.querySelector('#tcgRipPack');
        if (rip) rip.addEventListener('click', openBoosterPack);
      } else {
        root.innerHTML = nav +
          '<div class="aqa-tcg-coll-head">Click any owned card to add/remove from your 3-Card Core Deck (' + st.deck.length + '/3): <strong>' + st.deck.map(function (id) { return cardById(id).name.split(' — ')[0]; }).join(' · ') + '</strong></div>' +
          '<div class="aqa-tcg-grid">' +
            TCG_CARDS.map(function (c, ci) {
              var owned = st.collection.indexOf(c.id) >= 0;
              var inDeck = st.deck.indexOf(c.id) >= 0;
              return '<div class="aqa-coll-item' + (owned ? '' : ' locked') + (inDeck ? ' indeck' : '') + '" data-cid="' + c.id + '">' +
                renderCardHtml(c, { uid: 'col' + ci }) +
                '<div class="aqa-coll-badge">' + (!owned ? 'Locked (Booster Pack)' : (inDeck ? 'In Core Deck ✓' : 'Owned — Tap to Equip')) + '</div>' +
              '</div>';
            }).join('') +
          '</div>';
        bindTilt(root);
        root.querySelectorAll('[data-cid]').forEach(function (el) {
          el.addEventListener('click', function () {
            var cid = el.getAttribute('data-cid');
            var s = Store.get();
            if (s.collection.indexOf(cid) < 0) return;
            var d = s.deck.slice();
            var idx = d.indexOf(cid);
            if (idx >= 0) return;
            d.shift(); d.push(cid);
            Store.setDeck(d);
            SFX.play('click');
            render();
          });
        });
      }

      root.querySelectorAll('[data-ttab]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          T.tab = btn.getAttribute('data-ttab');
          SFX.play('click');
          render();
        });
      });
    }

    startBattle();
    return { destroy: function () { fx.stop(); } };
  }

  // =========================================================================
  // IN-APP ARCADE SHELL (MOUNTED INSIDE APOLLOQLABS)
  // =========================================================================
  var overlay = null, activeGame = 'worldcorp', activeCtrl = null, drawerOpen = false;
  var fxEngine = createFXEngine();

  function buildOverlay() {
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.id = 'aqArcadeOverlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', 'ApolloQLabs Arcade');
    document.body.appendChild(overlay);
    window.addEventListener('resize', function () { fxEngine.resize(); });
    return overlay;
  }

  function renderShell() {
    var st = Store.get();
    var ov = buildOverlay();
    var muted = SFX.isMuted();
    ov.innerHTML =
      '<header class="aqa-topbar">' +
        '<div class="aqa-brand">' +
          '<img src="brand/png/emblem-header-96.png" alt="ApolloQLabs Logo" decoding="async">' +
          '<div class="aqa-brand-tx"><b>ApolloQLabs Arcade</b><small>2.0 Black & Gold</small></div>' +
        '</div>' +
        '<div class="aqa-hud">' +
          '<span class="aqa-pill">Coins: <b id="aqaCoins">' + st.coins + '</b></span>' +
          '<span class="aqa-pill">Streak: <b id="aqaStreak">' + st.streakDays + 'd</b></span>' +
          '<button type="button" class="aqa-pill clickable" id="aqaProPill">Pro Days: <b>' + st.proDaysEarned + '/3</b></button>' +
          '<button type="button" class="aqa-pill clickable" id="aqaMuteBtn">' + (muted ? 'SFX Off' : 'SFX On') + '</button>' +
          '<button type="button" class="aqa-btn-back" id="aqaCloseBtn">← Dashboard</button>' +
        '</div>' +
      '</header>' +
      '<nav class="aqa-nav" aria-label="Arcade Games">' +
        '<button type="button" class="aqa-tab' + (activeGame === 'worldcorp' ? ' active' : '') + '" data-game="worldcorp">World Corporations</button>' +
        '<button type="button" class="aqa-tab' + (activeGame === 'battleships' ? ' active' : '') + '" data-game="battleships">Question-Powered Battleships</button>' +
        '<button type="button" class="aqa-tab' + (activeGame === 'tcg' ? ' active' : '') + '" data-game="tcg">Apollo Family TCG</button>' +
      '</nav>' +
      '<main class="aqa-main"><div class="aqa-container" id="aqaGameMount"></div></main>';

    ov.querySelector('#aqaCloseBtn').addEventListener('click', closeArcade);
    ov.querySelector('#aqaProPill').addEventListener('click', function () { drawerOpen = true; renderRewardsDrawer(); });
    ov.querySelector('#aqaMuteBtn').addEventListener('click', function () {
      var m = SFX.toggle();
      ov.querySelector('#aqaMuteBtn').textContent = m ? 'SFX Off' : 'SFX On';
    });
    ov.querySelectorAll('[data-game]').forEach(function (b) {
      b.addEventListener('click', function () {
        activeGame = b.getAttribute('data-game');
        SFX.play('click');
        mountActiveGame();
      });
    });

    mountActiveGame();
  }

  function mountActiveGame() {
    if (activeCtrl && activeCtrl.destroy) activeCtrl.destroy();
    activeCtrl = null;
    if (!overlay) return;
    overlay.querySelectorAll('[data-game]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-game') === activeGame);
    });
    var mount = overlay.querySelector('#aqaGameMount');
    if (!mount) return;
    mount.innerHTML = '';
    if (activeGame === 'worldcorp') activeCtrl = createWorldCorp(mount, fxEngine);
    else if (activeGame === 'battleships') activeCtrl = createBattleships(mount, fxEngine);
    else activeCtrl = createFamilyTCG(mount, fxEngine);
  }

  function renderRewardsDrawer() {
    if (!overlay) return;
    var old = overlay.querySelector('.aqa-drawer-back');
    if (old) old.remove();
    if (!drawerOpen) return;
    var st = Store.get();
    var acc = st.weekStats.shipTotal ? Math.round((st.weekStats.shipCorrect / st.weekStats.shipTotal) * 100) : 0;
    var m1Pct = Math.min(100, Math.round((Math.min(st.weekStats.shipTotal, 10) / 10) * 100));
    var m2Pct = st.weekStats.wins >= 1 ? 100 : 0;
    var m3Pct = Math.min(100, Math.round(((Math.min(st.streakDays, 3) / 3) * 0.7 + (st.practiceTrades >= 1 ? 0.3 : 0)) * 100));

    var back = document.createElement('div');
    back.className = 'aqa-drawer-back';
    back.innerHTML =
      '<div class="aqa-drawer">' +
        '<div class="aqa-between"><h2 class="aqa-h2">Verified Pro Days</h2><button type="button" class="aqa-gbtn sm" id="aqaCloseDrawer">Close</button></div>' +
        '<p class="aqa-muted">Earn up to <b>3 verified Pro Days per week</b> (resets Monday 00:00 CT). Progress syncs automatically to Firestore — zero manual claim buttons.</p>' +
        '<div class="aqa-card">' +
          '<div class="aqa-between"><b>1. Battleships Mastery (+1 Pro Day)</b><span>' + (st.milestones.shipMastery ? 'EARNED' : (st.weekStats.shipTotal + '/10 · ' + acc + '%')) + '</span></div>' +
          '<div class="aqa-muted">Answer 10 options questions at ≥80% accuracy.</div>' +
          '<div class="aqa-prog-bar"><div class="aqa-prog-fill" data-w="' + m1Pct + '"></div></div>' +
        '</div>' +
        '<div class="aqa-card">' +
          '<div class="aqa-between"><b>2. Multi-Game Champion (+1 Pro Day)</b><span>' + (st.milestones.champWin ? 'EARNED' : (st.weekStats.wins + '/1 win')) + '</span></div>' +
          '<div class="aqa-muted">Win 1 World Corporations or Apollo Family TCG match.</div>' +
          '<div class="aqa-prog-bar"><div class="aqa-prog-fill" data-w="' + m2Pct + '"></div></div>' +
        '</div>' +
        '<div class="aqa-card">' +
          '<div class="aqa-between"><b>3. Streak + Practice (+1 Pro Day)</b><span>' + (st.milestones.streakPractice ? 'EARNED' : (st.streakDays + '/3d · ' + st.practiceTrades + ' trade')) + '</span></div>' +
          '<div class="aqa-muted">3+ day Central-time streak AND ≥1 verified practice trade.</div>' +
          '<div class="aqa-prog-bar"><div class="aqa-prog-fill" data-w="' + m3Pct + '"></div></div>' +
        '</div>' +
        '<div class="aqa-card">' +
          '<div class="aqa-between"><span>Weekly Pro Days Earned</span><b>' + st.proDaysEarned + ' / 3</b></div>' +
          '<div class="aqa-between"><span>Level ' + st.level + ' XP</span><b>' + st.xp + ' XP</b></div>' +
        '</div>' +
      '</div>';

    back.querySelectorAll('.aqa-prog-fill[data-w]').forEach(function (el) { el.style.width = el.getAttribute('data-w') + '%'; });
    back.addEventListener('click', function (e) { if (e.target === back) { drawerOpen = false; back.remove(); } });
    back.querySelector('#aqaCloseDrawer').addEventListener('click', function () { drawerOpen = false; back.remove(); });
    overlay.appendChild(back);
  }

  Store.subscribe(function (st) {
    if (!overlay || !overlay.classList.contains('open')) return;
    var c = overlay.querySelector('#aqaCoins'); if (c) c.textContent = String(st.coins);
    var s = overlay.querySelector('#aqaStreak'); if (s) s.textContent = st.streakDays + 'd';
    var p = overlay.querySelector('#aqaProPill'); if (p) p.innerHTML = 'Pro Days: <b>' + st.proDaysEarned + '/3</b>';
  });

  function openArcade(gameKey) {
    if (gameKey && ['worldcorp', 'battleships', 'tcg'].indexOf(gameKey) >= 0) activeGame = gameKey;
    buildOverlay();
    overlay.classList.add('open');
    document.documentElement.style.overflow = 'hidden';
    if (location.hash !== '#arcade') {
      try { history.replaceState(null, '', '#arcade'); } catch (_) {}
    }
    Store.syncPull();
    renderShell();
  }

  function closeArcade() {
    if (activeCtrl && activeCtrl.destroy) activeCtrl.destroy();
    activeCtrl = null;
    fxEngine.stop();
    if (overlay) overlay.classList.remove('open');
    document.documentElement.style.overflow = '';
    if (location.hash === '#arcade') {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (_) {}
    }
  }

  window.AQArcadeApp = {
    open: openArcade,
    close: closeArcade,
    getSummary: function () {
      var st = Store.get();
      return { coins: st.coins, streakDays: st.streakDays, proDaysEarned: st.proDaysEarned };
    }
  };
})();
