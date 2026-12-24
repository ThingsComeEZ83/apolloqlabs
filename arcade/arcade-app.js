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
  // GAME 1: WORLD CORPORATIONS (RISK-Style Global Corporate Takeover)
  // =========================================================================
  var WC_COMMANDERS = [
    { id: 'joe', name: 'Joe', role: 'Quant Founder', color: '#f0b93a', perk: '+1 bonus capital on Tech Hubs', avatar: 'joe' },
    { id: 'jen', name: 'Jen', role: 'Chief Strategist', color: '#fb7185', perk: '+1 defense tie-break probability edge', avatar: 'jen' },
    { id: 'joey', name: 'Joey', role: 'Venkman Buster', color: '#38bdf8', perk: '+1 attack surge on first strike', avatar: 'joey' },
    { id: 'jupiter', name: 'Jupiter', role: 'Alpha Hound', color: '#4ade80', perk: '+1 extra unit on sector capture', avatar: 'jupiter' }
  ];

  var WC_CONTINENTS = [
    { id: 'am', name: 'Americas', bonus: 4, color: '#f0b93a' },
    { id: 'eu', name: 'Europe', bonus: 3, color: '#38bdf8' },
    { id: 'ap', name: 'Asia-Pacific', bonus: 4, color: '#4ade80' },
    { id: 'gf', name: 'Global Finance', bonus: 3, color: '#fb7185' },
    { id: 'co', name: 'Cloud & Orbit', bonus: 3, color: '#c084fc' }
  ];

  var WC_REGIONS = [
    // Americas (4)
    { id: 0, name: 'Silicon Valley', cont: 'am', tech: true, x: 118, y: 158, adj: [1, 2, 16] },
    { id: 1, name: 'Wall Street', cont: 'am', x: 222, y: 162, adj: [0, 2, 3, 4, 12] },
    { id: 2, name: 'Chicago Desk', cont: 'am', x: 170, y: 120, adj: [0, 1, 16] },
    { id: 3, name: 'Sao Paulo Hub', cont: 'am', x: 256, y: 312, adj: [1, 12, 13] },
    // Europe (4)
    { id: 4, name: 'London City', cont: 'eu', x: 382, y: 132, adj: [1, 5, 6, 12, 17] },
    { id: 5, name: 'Frankfurt DAX', cont: 'eu', x: 452, y: 146, adj: [4, 6, 7, 13] },
    { id: 6, name: 'Nordic Compute', cont: 'eu', tech: true, x: 448, y: 86, adj: [4, 5, 17] },
    { id: 7, name: 'Zurich Vault', cont: 'eu', x: 438, y: 202, adj: [5, 13, 14] },
    // Asia-Pacific (4)
    { id: 8, name: 'Tokyo Nikkei', cont: 'ap', tech: true, x: 748, y: 166, adj: [9, 10, 18, 19] },
    { id: 9, name: 'Shenzhen Fab', cont: 'ap', tech: true, x: 658, y: 214, adj: [8, 10, 11, 14, 15] },
    { id: 10, name: 'Singapore Port', cont: 'ap', x: 644, y: 294, adj: [8, 9, 11, 15] },
    { id: 11, name: 'Sydney ASX', cont: 'ap', x: 742, y: 356, adj: [9, 10, 19] },
    // Global Finance (4)
    { id: 12, name: 'Cayman Clearing', cont: 'gf', x: 318, y: 238, adj: [1, 3, 4, 13] },
    { id: 13, name: 'Dubai DIFC', cont: 'gf', x: 520, y: 248, adj: [3, 5, 7, 12, 14, 15] },
    { id: 14, name: 'Mumbai NSE', cont: 'gf', x: 586, y: 254, adj: [7, 9, 13, 15] },
    { id: 15, name: 'Hong Kong Desk', cont: 'gf', x: 618, y: 176, adj: [9, 10, 13, 14, 18] },
    // Cloud & Orbit (4)
    { id: 16, name: 'LEO Sat-West', cont: 'co', tech: true, x: 185, y: 54, adj: [0, 2, 17] },
    { id: 17, name: 'Arctic Fiber', cont: 'co', tech: true, x: 430, y: 36, adj: [4, 6, 16, 18] },
    { id: 18, name: 'Orbital Relay', cont: 'co', tech: true, x: 648, y: 74, adj: [8, 15, 17, 19] },
    { id: 19, name: 'Pacific Cloud', cont: 'co', tech: true, x: 768, y: 262, adj: [8, 11, 18] }
  ];

  function createWorldCorp(root, fx) {
    var G = {
      started: false,
      playerIdx: 0,
      turn: 1,
      phase: 'reinforce', // reinforce | attack | fortify
      reinforceLeft: 4,
      selected: -1,
      target: -1,
      firstStrikeUsed: false,
      owners: [],
      units: [],
      log: [],
      winner: -1,
      roomMsg: ''
    };

    function winProbability(atkUnits, defUnits, atkCmd, defCmd) {
      var a = Math.max(1, atkUnits - 1) + (atkCmd === 'joey' && !G.firstStrikeUsed ? 0.6 : 0);
      var d = Math.max(1, defUnits) + (defCmd === 'jen' ? 0.35 : 0);
      var p = a / (a + d * 0.92);
      return Math.round(clamp(p * 100, 12, 96));
    }

    function calcReinforce(ownerIdx) {
      var owned = 0, tech = 0;
      for (var i = 0; i < WC_REGIONS.length; i++) {
        if (G.owners[i] === ownerIdx) { owned++; if (WC_REGIONS[i].tech) tech++; }
      }
      var base = Math.max(3, Math.floor(owned / 3));
      WC_CONTINENTS.forEach(function (c) {
        var regs = WC_REGIONS.filter(function (r) { return r.cont === c.id; });
        if (regs.every(function (r) { return G.owners[r.id] === ownerIdx; })) base += c.bonus;
      });
      if (WC_COMMANDERS[ownerIdx].id === 'joe' && tech >= 2) base += 1;
      return base;
    }

    function startMatch(cmdIdx) {
      G.started = true;
      G.playerIdx = cmdIdx;
      G.turn = 1;
      G.phase = 'reinforce';
      G.selected = -1;
      G.target = -1;
      G.firstStrikeUsed = false;
      G.winner = -1;
      G.owners = [];
      G.units = [];
      var order = [];
      for (var i = 0; i < WC_REGIONS.length; i++) order.push(i);
      order.sort(function () { return Math.random() - 0.5; });
      order.forEach(function (rid, idx) {
        G.owners[rid] = idx % 4;
        G.units[rid] = idx % 4 === cmdIdx ? 4 : 3;
      });
      G.reinforceLeft = calcReinforce(cmdIdx);
      G.log = ['Turn 1: ' + WC_COMMANDERS[cmdIdx].name + ' commands ' + G.reinforceLeft + ' capital units. Deploy onto your regions!'];
      SFX.play('takeover');
      render();
    }

    function addLog(msg) {
      G.log.unshift(msg);
      if (G.log.length > 24) G.log.length = 24;
    }

    function checkWinner() {
      var first = G.owners[0];
      if (G.owners.every(function (o) { return o === first; })) {
        G.winner = first;
        if (first === G.playerIdx) {
          SFX.play('win');
          Store.award(160, 120, { streak: true, corpWin: true });
          addLog('GLOBAL MONOPOLY! +160 Coins · +120 XP · Streak Credited!');
        } else {
          addLog(WC_COMMANDERS[first].name + ' achieved global takeover.');
        }
        return true;
      }
      if (!G.owners.some(function (o) { return o === G.playerIdx; })) {
        G.winner = G.owners[0];
        addLog('All your regions were acquired. Launch a new boardroom campaign!');
        return true;
      }
      return false;
    }

    function resolveStrike(fromId, toId, blitz) {
      var atkOwner = G.owners[fromId], defOwner = G.owners[toId];
      var atkCmd = WC_COMMANDERS[atkOwner].id, defCmd = WC_COMMANDERS[defOwner].id;
      var loops = blitz ? 20 : 1;
      var captured = false;

      while (loops-- > 0 && G.units[fromId] > 1 && G.units[toId] > 0) {
        var aDice = Math.min(3, G.units[fromId] - 1);
        var dDice = Math.min(2, G.units[toId]);
        var aRolls = [], dRolls = [];
        for (var i = 0; i < aDice; i++) aRolls.push(1 + Math.floor(Math.random() * 6));
        for (var j = 0; j < dDice; j++) dRolls.push(1 + Math.floor(Math.random() * 6));
        if (atkCmd === 'joey' && !G.firstStrikeUsed) { aRolls[0] = Math.min(6, aRolls[0] + 1); G.firstStrikeUsed = true; }
        aRolls.sort(function (a, b) { return b - a; });
        dRolls.sort(function (a, b) { return b - a; });
        var pairs = Math.min(aRolls.length, dRolls.length);
        for (var k = 0; k < pairs; k++) {
          var defWins = defCmd === 'jen' ? (dRolls[k] >= aRolls[k]) : (dRolls[k] > aRolls[k]);
          if (defWins) G.units[fromId]--;
          else G.units[toId]--;
        }
      }

      var rFrom = WC_REGIONS[fromId], rTo = WC_REGIONS[toId];
      fx.arc(rFrom.x / 840, rFrom.y / 420, rTo.x / 840, rTo.y / 420, WC_COMMANDERS[atkOwner].color, 0.34);

      if (G.units[toId] <= 0) {
        captured = true;
        G.owners[toId] = atkOwner;
        var move = Math.max(1, G.units[fromId] - 1);
        G.units[fromId] -= move;
        G.units[toId] = move + (atkCmd === 'jupiter' ? 1 : 0);
        fx.ring(rTo.x / 840, rTo.y / 420, WC_COMMANDERS[atkOwner].color, 64, 0.55);
        fx.burst(rTo.x / 840, rTo.y / 420, WC_COMMANDERS[atkOwner].color, 22, 165);
        fx.floatText(rTo.x / 840, rTo.y / 420 - 0.04, 'ACQUIRED!', '#f5c65c');
        triggerShake(root.querySelector('.wc-map-wrap'));
        SFX.play('takeover');
        if (atkOwner === G.playerIdx) {
          Store.award(20, 15, { streak: true });
          addLog('Acquired ' + rTo.name + '! (+20 Coins)');
        } else {
          addLog(WC_COMMANDERS[atkOwner].name + ' acquired ' + rTo.name + '.');
        }
        G.selected = toId;
        G.target = -1;
        checkWinner();
      } else {
        fx.burst(rTo.x / 840, rTo.y / 420, '#fb7185', 12, 110);
        SFX.play('hit');
        addLog('Clash at ' + rTo.name + ': ' + G.units[fromId] + ' vs ' + G.units[toId] + ' units left.');
      }
      return captured;
    }

    function runAITurns() {
      if (G.winner >= 0) return;
      for (var ai = 0; ai < 4; ai++) {
        if (ai === G.playerIdx) continue;
        var mine = [];
        for (var i = 0; i < WC_REGIONS.length; i++) if (G.owners[i] === ai) mine.push(i);
        if (!mine.length) continue;
        var reinf = calcReinforce(ai);
        // Deploy to border regions
        var borders = mine.filter(function (id) { return WC_REGIONS[id].adj.some(function (n) { return G.owners[n] !== ai; }); });
        var targetDeploy = (borders.length ? borders : mine)[Math.floor(Math.random() * (borders.length || mine.length))];
        G.units[targetDeploy] += reinf;
        // Up to 2 tactical attacks
        for (var step = 0; step < 2; step++) {
          var bestFrom = -1, bestTo = -1, bestDiff = 0;
          mine.forEach(function (id) {
            if (G.owners[id] !== ai || G.units[id] < 3) return;
            WC_REGIONS[id].adj.forEach(function (n) {
              if (G.owners[n] !== ai) {
                var diff = G.units[id] - G.units[n];
                if (diff > bestDiff) { bestDiff = diff; bestFrom = id; bestTo = n; }
              }
            });
          });
          if (bestFrom >= 0 && bestTo >= 0) resolveStrike(bestFrom, bestTo, false);
        }
      }
      if (checkWinner()) { render(); return; }
      G.turn++;
      G.phase = 'reinforce';
      G.selected = -1;
      G.target = -1;
      G.firstStrikeUsed = false;
      G.reinforceLeft = calcReinforce(G.playerIdx);
      addLog('Turn ' + G.turn + ': Deploy ' + G.reinforceLeft + ' capital units.');
      render();
    }

    function onNodeClick(rid) {
      if (G.winner >= 0) return;
      SFX.play('click');
      if (G.phase === 'reinforce') {
        if (G.owners[rid] !== G.playerIdx) return;
        if (G.reinforceLeft > 0) {
          G.units[rid]++;
          G.reinforceLeft--;
          var r = WC_REGIONS[rid];
          fx.ring(r.x / 840, r.y / 420, '#f5c65c', 36, 0.38);
          fx.floatText(r.x / 840, r.y / 420 - 0.03, '+1', '#f5c65c');
          if (G.reinforceLeft === 0) {
            G.phase = 'attack';
            addLog('All units deployed. Select an owned region (>1 unit) to launch takeovers!');
          }
          render();
        }
        return;
      }
      if (G.phase === 'attack') {
        if (G.owners[rid] === G.playerIdx) {
          G.selected = G.units[rid] > 1 ? rid : -1;
          G.target = -1;
          render();
        } else if (G.selected >= 0 && WC_REGIONS[G.selected].adj.indexOf(rid) >= 0) {
          G.target = rid;
          render();
        }
        return;
      }
      if (G.phase === 'fortify') {
        if (G.owners[rid] !== G.playerIdx) return;
        if (G.selected < 0) {
          if (G.units[rid] > 1) { G.selected = rid; render(); }
        } else if (G.selected === rid) {
          G.selected = -1; render();
        } else if (WC_REGIONS[G.selected].adj.indexOf(rid) >= 0) {
          var mv = Math.max(1, Math.floor((G.units[G.selected] - 1) / 2));
          G.units[G.selected] -= mv;
          G.units[rid] += mv;
          var rf = WC_REGIONS[G.selected], rt = WC_REGIONS[rid];
          fx.arc(rf.x / 840, rf.y / 420, rt.x / 840, rt.y / 420, '#38bdf8', 0.35);
          addLog('Fortified ' + rt.name + ' with +' + mv + ' units.');
          G.selected = -1;
          runAITurns();
        }
      }
    }

    function render() {
      if (!G.started) {
        var cards = WC_COMMANDERS.map(function (c, idx) {
          return '<div class="wc-cmd-card" data-cmd="' + idx + '">' +
            '<div class="aqa-row">' +
              '<div class="wc-cmd-av">' + avatarMarkup(c.avatar, c.name) + '</div>' +
              '<div><div class="tcg-card-name">' + esc(c.name) + '</div><div class="aqa-muted">' + esc(c.role) + '</div></div>' +
            '</div>' +
            '<div class="aqa-muted">' + esc(c.perk) + '</div>' +
            '<button type="button" class="aqa-gbtn gold sm" data-start="' + idx + '">Command as ' + esc(c.name) + '</button>' +
          '</div>';
        }).join('');
        root.innerHTML =
          '<div class="aqa-card">' +
            '<div class="aqa-between">' +
              '<div><h2 class="aqa-h2">World Corporations — Global Takeover</h2><p class="aqa-muted">RISK-style boardroom strategy across 20 corporate hubs & 5 sectors. Choose your Apollo commander.</p></div>' +
              '<div class="wc-room-bar">' +
                '<button type="button" class="aqa-gbtn cyan sm" id="wcCreateRoom">Create Room</button>' +
                '<input type="text" class="aqa-input" id="wcJoinCode" placeholder="CODE" maxlength="6">' +
                '<button type="button" class="aqa-gbtn sm" id="wcJoinRoom">Join</button>' +
              '</div>' +
            '</div>' +
            (G.roomMsg ? '<p class="aqa-muted" id="wcRoomStatus">' + esc(G.roomMsg) + '</p>' : '') +
            '<div class="wc-cmd-grid">' + cards + '</div>' +
          '</div>';

        root.querySelectorAll('[data-start]').forEach(function (b) {
          b.addEventListener('click', function () { startMatch(Number(b.getAttribute('data-start'))); });
        });
        root.querySelectorAll('[data-cmd]').forEach(function (el) {
          el.addEventListener('click', function (e) {
            if (e.target.closest('button')) return;
            startMatch(Number(el.getAttribute('data-cmd')));
          });
        });
        bindRoomButtons();
        return;
      }

      // Build SVG edges + nodes
      var edges = '';
      var seen = {};
      WC_REGIONS.forEach(function (r) {
        r.adj.forEach(function (n) {
          var key = r.id < n ? (r.id + '-' + n) : (n + '-' + r.id);
          if (seen[key]) return;
          seen[key] = true;
          var rn = WC_REGIONS[n];
          var hl = (G.selected === r.id && G.target === n) || (G.selected === n && G.target === r.id);
          edges += '<line x1="' + r.x + '" y1="' + r.y + '" x2="' + rn.x + '" y2="' + rn.y + '" stroke="' + (hl ? '#f5c65c' : 'rgba(174,189,210,0.28)') + '" stroke-width="' + (hl ? 3 : 1.5) + '" stroke-dasharray="' + (hl ? '' : '4 4') + '"/>';
        });
      });

      var nodes = WC_REGIONS.map(function (r) {
        var ow = G.owners[r.id];
        var col = WC_COMMANDERS[ow].color;
        var isSel = G.selected === r.id;
        var isTgt = G.target === r.id;
        var isAdj = G.selected >= 0 && WC_REGIONS[G.selected].adj.indexOf(r.id) >= 0 && G.owners[r.id] !== G.playerIdx && G.phase === 'attack';
        return '<g class="wc-node" data-rid="' + r.id + '">' +
          (isSel || isTgt ? '<circle cx="' + r.x + '" cy="' + r.y + '" r="24" fill="none" stroke="#f5c65c" stroke-width="2.5" stroke-dasharray="5 3"/>' : '') +
          '<circle class="wc-ring" cx="' + r.x + '" cy="' + r.y + '" r="17" fill="#070d1f" stroke="' + (isAdj ? '#fb7185' : col) + '" stroke-width="' + (isSel ? 3.5 : 2.4) + '"/>' +
          '<circle cx="' + r.x + '" cy="' + r.y + '" r="12" fill="' + col + '" fill-opacity="0.22"/>' +
          '<text x="' + r.x + '" y="' + (r.y + 4) + '" text-anchor="middle" fill="#eef2f8" font-size="12" font-weight="800">' + G.units[r.id] + '</text>' +
          '<text x="' + r.x + '" y="' + (r.y + 30) + '" text-anchor="middle" fill="#aebdd2" font-size="9.5" font-weight="700">' + esc(r.name) + '</text>' +
        '</g>';
      }).join('');

      var probHtml = '';
      if (G.phase === 'attack' && G.selected >= 0 && G.target >= 0) {
        var pWin = winProbability(G.units[G.selected], G.units[G.target], WC_COMMANDERS[G.playerIdx].id, WC_COMMANDERS[G.owners[G.target]].id);
        probHtml =
          '<div class="aqa-card">' +
            '<div class="aqa-h3">Takeover Target: ' + esc(WC_REGIONS[G.target].name) + '</div>' +
            '<div class="aqa-muted">Win Probability: <b class="aqa-num">' + pWin + '%</b> (' + G.units[G.selected] + ' vs ' + G.units[G.target] + ' units)</div>' +
            '<div class="aqa-row">' +
              '<button type="button" class="aqa-gbtn gold sm" id="wcStrike">Strike</button>' +
              '<button type="button" class="aqa-gbtn danger sm" id="wcBlitz">Blitz All</button>' +
            '</div>' +
          '</div>';
      }

      var standings = WC_COMMANDERS.map(function (c, i) {
        var cnt = G.owners.filter(function (o) { return o === i; }).length;
        return '<div class="aqa-between"><span>' + esc(c.name) + (i === G.playerIdx ? ' (You)' : '') + '</span><b class="aqa-num">' + cnt + ' hubs</b></div>';
      }).join('');

      root.innerHTML =
        '<div class="wc-layout">' +
          '<div class="aqa-card">' +
            '<div class="aqa-between">' +
              '<div class="aqa-row">' +
                '<span class="aqa-pill">Turn <b>' + G.turn + '</b></span>' +
                '<span class="aqa-pill">Phase: <b>' + G.phase.toUpperCase() + '</b></span>' +
                (G.phase === 'reinforce' ? '<span class="aqa-pill">Units Left: <b>' + G.reinforceLeft + '</b></span>' : '') +
              '</div>' +
              '<div class="aqa-row">' +
                (G.phase === 'attack' ? '<button type="button" class="aqa-gbtn cyan sm" id="wcToFortify">Fortify ›</button>' : '') +
                (G.phase !== 'reinforce' ? '<button type="button" class="aqa-gbtn gold sm" id="wcEndTurn">End Turn</button>' : '') +
                '<button type="button" class="aqa-gbtn sm" id="wcRestart">New Match</button>' +
              '</div>' +
            '</div>' +
            '<div class="wc-map-wrap">' +
              '<svg class="wc-map-svg" viewBox="0 0 840 420" role="img" aria-label="World Corporations Global Map">' +
                edges + nodes +
              '</svg>' +
              '<canvas class="wc-fx-canvas" id="wcFxCanvas"></canvas>' +
            '</div>' +
          '</div>' +
          '<div class="aqa-card">' +
            '<div class="aqa-h3">Command HUD</div>' +
            '<div class="aqa-muted">' + (G.phase === 'reinforce' ? 'Tap your regions to deploy capital units.' : (G.phase === 'attack' ? 'Tap your region (>1 unit), then tap an adjacent rival hub.' : 'Tap your region (>1), then an adjacent owned hub to transfer units, or End Turn.')) + '</div>' +
            probHtml +
            '<div class="aqa-h3">Global Control</div>' +
            '<div class="aqa-muted">' + standings + '</div>' +
            '<div class="aqa-h3">Sector Bonuses</div>' +
            '<div class="aqa-muted">' + WC_CONTINENTS.map(function (c) { return c.name + ' (+' + c.bonus + ')'; }).join(' · ') + '</div>' +
            '<div class="aqa-h3">Battle Log</div>' +
            '<div class="wc-log">' + G.log.map(function (l) { return '<div class="wc-log-item">' + esc(l) + '</div>'; }).join('') + '</div>' +
          '</div>' +
        '</div>';

      var canvas = root.querySelector('#wcFxCanvas');
      fx.attach(canvas, { radar: false });

      root.querySelectorAll('.wc-node').forEach(function (el) {
        el.addEventListener('click', function () { onNodeClick(Number(el.getAttribute('data-rid'))); });
      });
      var bStrike = root.querySelector('#wcStrike');
      if (bStrike) bStrike.addEventListener('click', function () { resolveStrike(G.selected, G.target, false); render(); });
      var bBlitz = root.querySelector('#wcBlitz');
      if (bBlitz) bBlitz.addEventListener('click', function () { resolveStrike(G.selected, G.target, true); render(); });
      var bFort = root.querySelector('#wcToFortify');
      if (bFort) bFort.addEventListener('click', function () { G.phase = 'fortify'; G.selected = -1; G.target = -1; render(); });
      var bEnd = root.querySelector('#wcEndTurn');
      if (bEnd) bEnd.addEventListener('click', function () { runAITurns(); });
      var bNew = root.querySelector('#wcRestart');
      if (bNew) bNew.addEventListener('click', function () { G.started = false; render(); });
    }

    function bindRoomButtons() {
      var bC = root.querySelector('#wcCreateRoom');
      var bJ = root.querySelector('#wcJoinRoom');
      if (bC) bC.addEventListener('click', function () {
        Rooms.create('worldcorp', { turn: 1 }).then(function (r) { G.roomMsg = r.msg; render(); });
      });
      if (bJ) bJ.addEventListener('click', function () {
        var inp = root.querySelector('#wcJoinCode');
        Rooms.join('worldcorp', inp ? inp.value : '').then(function (r) { G.roomMsg = r.msg; render(); });
      });
    }

    render();
    return { destroy: function () { fx.stop(); } };
  }

  // =========================================================================
  // GAME 2: QUESTION-POWERED BATTLESHIPS (42 Options Questions + 60 FPS Radar)
  // =========================================================================
  var BS_QUESTIONS = [
    { q: 'You sell a $50 cash-secured put for $2.00 credit. What is your breakeven price at expiration?', opts: ['$48.00', '$52.00', '$50.00', '$46.00'], a: 0, exp: 'CSP Breakeven = Strike ($50) - Credit ($2) = $48.00.' },
    { q: 'A 0.25 Delta short put implies roughly what Probability of Profit (PoP) at expiration?', opts: ['~75%', '~25%', '~50%', '~90%'], a: 0, exp: 'Short option PoP approximates 1 - |Delta| (~75% for 0.25 Delta).' },
    { q: 'Which Greek measures option value decay per calendar day as expiration approaches?', opts: ['Theta', 'Vega', 'Gamma', 'Rho'], a: 0, exp: 'Theta measures time decay per day, favoring net option sellers.' },
    { q: 'You own 100 shares at $100 and sell a $105 call for $2.50. What is your maximum profit per share?', opts: ['$7.50', '$5.00', '$2.50', 'Unlimited'], a: 0, exp: 'Max profit = ($105 - $100) capital gain + $2.50 premium = $7.50.' },
    { q: 'What is the maximum loss on a $5-wide bull put credit spread collected for $1.50?', opts: ['$350 per contract', '$500 per contract', '$150 per contract', 'Unlimited'], a: 0, exp: 'Max Loss = (Width $5 - Credit $1.50) x 100 = $350.' },
    { q: 'When IV Rank is 80%+, implied volatility is:', opts: ['Near its 1-year high, enriching option premiums', 'At its 1-year low', 'Guaranteed to rise further', 'Zero for weekly options'], a: 0, exp: 'High IV Rank means options are expensive relative to the past 52 weeks.' },
    { q: 'Which Greek measures sensitivity to a 1% change in Implied Volatility?', opts: ['Vega', 'Delta', 'Theta', 'Gamma'], a: 0, exp: 'Vega quantifies how much an option price moves per 1% IV change.' },
    { q: 'An Iron Condor combines which two defined-risk spreads?', opts: ['Bull put spread + Bear call spread', 'Long straddle + Short put', 'Covered call + Cash put', 'Calendar + Diagonal'], a: 0, exp: 'Iron Condor sells an OTM bull put spread and an OTM bear call spread.' },
    { q: 'What happens to a short call option if the stock closes $0.05 above the strike at expiration?', opts: ['Automatic assignment (sell 100 shares at strike)', 'Expires worthless', 'Rolls automatically to next month', 'Converts to a put'], a: 0, exp: 'Options $0.01+ ITM at expiration are subject to automatic exercise/assignment.' },
    { q: 'Gamma is highest for options that are:', opts: ['At-the-money near expiration', 'Deep out-of-the-money with 180 DTE', 'Deep in-the-money with 1 year left', 'Always constant'], a: 0, exp: 'ATM options near expiration experience rapid Delta acceleration (Gamma risk).' },
    { q: 'Rolling a short put "down and out" means:', opts: ['Closing current put and opening a lower strike at a later expiration', 'Buying shares on margin', 'Raising the strike for the same date', 'Converting to a long call'], a: 0, exp: 'Down = lower strike (more cushion); Out = later date (more time/credit).' },
    { q: 'With a $5,000 account, risking 2% max per defined-risk trade caps loss at:', opts: ['$100', '$250', '$500', '$50'], a: 0, exp: '2% of $5,000 = $100 maximum planned risk per position.' },
    { q: 'Buying a $100 call for $4.00 gives what breakeven price at expiration?', opts: ['$104.00', '$96.00', '$100.00', '$108.00'], a: 0, exp: 'Long Call Breakeven = Strike ($100) + Debit ($4) = $104.00.' },
    { q: 'How much cash collateral is required for one $12 cash-secured put (ignoring premium offset)?', opts: ['$1,200', '$120', '$2,400', '$600'], a: 0, exp: '1 contract = 100 shares x $12 strike = $1,200 collateral.' },
    { q: 'A bear call credit spread profits most when the stock:', opts: ['Stays below the short call strike at expiration', 'Rallies sharply above both strikes', 'Doubles in implied volatility', 'Pays a special dividend'], a: 0, exp: 'If the stock finishes below the short call, both calls expire worthless and you keep the credit.' },
    { q: 'What does "IV Crush" after an earnings release do to short options?', opts: ['Drops option prices rapidly, helping sellers', 'Increases option prices', 'Eliminates strike prices', 'Doubles Delta'], a: 0, exp: 'Post-earnings uncertainty vanishes, collapsing Vega value.' },
    { q: 'For a debit vertical call spread ($100/$105) bought for $2.00, what is the max profit?', opts: ['$300 per contract', '$200 per contract', '$500 per contract', 'Unlimited'], a: 0, exp: 'Max Profit = (Width $5 - Debit $2) x 100 = $300.' },
    { q: 'Which strategy is known as "The Wheel"?', opts: ['Sell CSPs until assigned, then sell Covered Calls on the shares', 'Buy weekly 0DTE straddles', 'Short naked calls only', 'Hold cash indefinitely'], a: 0, exp: 'The Wheel cycles between cash-secured puts and covered calls to collect income.' },
    { q: 'Delta of an at-the-money (ATM) call option is closest to:', opts: ['+0.50', '+1.00', '+0.10', '-0.50'], a: 0, exp: 'ATM calls sit near +0.50 Delta (~50% probability of finishing ITM).' },
    { q: 'Taking profits at 50% of max credit on a 45-DTE credit spread helps by:', opts: ['Reducing late-expiration Gamma risk and freeing capital faster', 'Increasing max loss', 'Paying extra assignment fees', 'Extending DTE'], a: 0, exp: 'Closing at 50% max profit avoids late-cycle Gamma whipsaws.' },
    { q: 'If a put option has a bid of $1.15 and ask of $1.25, the mid-price is:', opts: ['$1.20', '$1.15', '$1.25', '$1.30'], a: 0, exp: 'Mid-price = ($1.15 + $1.25) / 2 = $1.20; limit orders near mid reduce slippage.' },
    { q: 'A wide bid-ask spread on an option chain indicates:', opts: ['Lower liquidity and higher execution cost', 'Guaranteed higher profit', 'Higher Delta', 'Zero Theta decay'], a: 0, exp: 'Liquid chains have tight spreads (pennies wide), minimizing slippage.' },
    { q: 'What is intrinsic value of a $45 call when the stock trades at $48?', opts: ['$3.00', '$0.00', '$45.00', '$48.00'], a: 0, exp: 'Call Intrinsic Value = max(0, Stock $48 - Strike $45) = $3.00.' },
    { q: 'Extrinsic value equals:', opts: ['Option Price minus Intrinsic Value', 'Strike minus Stock Price', 'Delta times Gamma', 'Volume minus Open Interest'], a: 0, exp: 'Extrinsic value is the time + volatility premium above intrinsic value.' },
    { q: 'An option with zero intrinsic value is:', opts: ['Out-of-the-money (OTM) or At-the-money (ATM)', 'Deep in-the-money', 'Always expiring today', 'Impossible to trade'], a: 0, exp: 'Only ITM options carry intrinsic value; OTM options are 100% extrinsic.' },
    { q: 'Selling a covered call caps upside above the short strike in exchange for:', opts: ['Upfront premium income and slight downside cushion', 'Eliminating all stock downside risk', 'Doubling dividend yield', 'Free margin'], a: 0, exp: 'Covered call premium offsets small dips while capping gains above strike.' },
    { q: 'Which DTE window is widely favored by credit-spread sellers for smooth Theta decay?', opts: ['30–45 DTE', '0–1 DTE', '365+ DTE', '720 DTE'], a: 0, exp: '30–45 DTE balances strong Theta decay with manageable Gamma.' },
    { q: 'If you are short a $100/$95 bull put spread and the stock drops to $90 at expiration, you lose:', opts: ['Max defined loss ($500 minus credit received)', 'Unlimited amount', 'Only the credit received', '$0'], a: 0, exp: 'The long $95 put caps maximum loss at the spread width minus credit.' },
    { q: 'Open Interest represents:', opts: ['Total active option contracts not yet closed or exercised', 'Contracts traded in the last minute', 'Number of stockholders', 'Daily price range'], a: 0, exp: 'High Open Interest signals strong participation and better fills.' },
    { q: 'A protective put paired with 100 shares of stock creates:', opts: ['A defined downside floor while keeping upside open', 'Unlimited downside risk', 'Zero cost insurance', 'A short straddle'], a: 0, exp: 'The long put acts like insurance below the put strike.' },
    { q: 'Which market regime favors buying debit spreads over selling credit spreads?', opts: ['Low IV Rank with strong directional conviction', 'Extreme IV Rank above 90%', 'Flat sideways drift', 'Zero volume'], a: 0, exp: 'Low IV makes debit spreads cheaper and limits Vega drag.' },
    { q: 'Expected Move for an expiration is derived primarily from:', opts: ['At-the-money straddle implied volatility pricing', 'Last year dividend', 'CEO tweet count', '52-week low only'], a: 0, exp: 'The ATM straddle prices the market consensus ~1 standard deviation move.' },
    { q: 'One standard deviation (1 SD) move encompasses roughly what probability range?', opts: ['~68%', '~99%', '~20%', '~50%'], a: 0, exp: 'A normal 1-SD range covers roughly 68% of outcomes.' },
    { q: 'Early assignment risk on a short call spikes right before:', opts: ['An ex-dividend date when extrinsic value is less than the dividend', 'A 3-day holiday weekend only', 'Market open every Monday', 'Stock splits'], a: 0, exp: 'Call holders may exercise early to capture a dividend exceeding remaining extrinsic value.' },
    { q: 'Positive Theta means:', opts: ['Time decay adds value to your position each day, all else equal', 'Time decay hurts your position', 'Stock must rally 10%', 'IV must double'], a: 0, exp: 'Net option sellers benefit from positive Theta.' },
    { q: 'A bull call debit spread has:', opts: ['Long lower-strike call + Short higher-strike call', 'Short lower call + Long higher call', 'Two short puts', 'Long put + Short stock'], a: 0, exp: 'Buying the lower strike and selling the higher strike lowers cost and defines risk.' },
    { q: 'Why use limit orders instead of market orders on multi-leg options?', opts: ['Prevents bad fills across wide bid-ask spreads', 'Guarantees instant profit', 'Removes commissions', 'Changes expiration date'], a: 0, exp: 'Limit orders protect your entry/exit price near the natural mid.' },
    { q: 'If Delta is -0.30 on a long put and the stock falls $1.00, the put gains approximately:', opts: ['$0.30', '$1.00', '$0.00', '-$0.30'], a: 0, exp: 'Negative Delta gains value when the underlying price drops.' },
    { q: 'Position sizing across uncorrelated tickers helps:', opts: ['Prevent one sector shock from wiping out multiple trades at once', 'Guarantee 100% win rate', 'Eliminate Theta', 'Increase slippage'], a: 0, exp: 'Diversification prevents correlated drawdowns.' },
    { q: 'A short put spread and a long call spread at the same strikes share similar:', opts: ['Directional bullish exposure', 'Bearish exposure', 'Zero Delta', 'Unlimited risk'], a: 0, exp: 'Both profit when the underlying finishes above the strikes.' },
    { q: 'What is the Probability of Touch compared to Probability of Expiring ITM?', opts: ['Roughly 2x the probability of expiring ITM', 'Half the probability', 'Always 0%', 'Always 100%'], a: 0, exp: 'A strike is touched roughly twice as often as it finishes ITM at expiration.' },
    { q: 'Why keep cash reserves when selling cash-secured puts?', opts: ['To fund assignment cleanly without forced liquidation', 'To boost Vega', 'To avoid taxes', 'To increase Gamma'], a: 0, exp: 'Cash reserves keep assignment stress-free and allow smoothly transitioning to covered calls.' }
  ];

  var BS_SHIPS = [
    { name: 'Flagship', len: 5 },
    { name: 'Cruiser', len: 4 },
    { name: 'Destroyer', len: 3 },
    { name: 'Frigate', len: 3 },
    { name: 'Scout', len: 2 }
  ];

  function createBattleships(root, fx) {
    var B = {
      pGrid: [], eGrid: [], pShips: [], eShips: [],
      pShots: {}, eShots: {}, scans: {},
      streak: 0, shotsLeft: 0, radarReady: false,
      qIdx: 0, qAnswered: false, qFeedback: '',
      status: 'Answer an options question to charge your weapons!',
      over: false, won: false, aiQueue: [], roomMsg: ''
    };

    function placeRandomFleet() {
      var grid = new Array(64).fill(-1);
      var ships = [];
      BS_SHIPS.forEach(function (s, sIdx) {
        var placed = false, tries = 0;
        while (!placed && tries++ < 200) {
          var horiz = Math.random() < 0.5;
          var r = Math.floor(Math.random() * (horiz ? 8 : 9 - s.len));
          var c = Math.floor(Math.random() * (horiz ? 9 - s.len : 8));
          var cells = [];
          var ok = true;
          for (var i = 0; i < s.len; i++) {
            var idx = (r + (horiz ? 0 : i)) * 8 + (c + (horiz ? i : 0));
            if (grid[idx] !== -1) { ok = false; break; }
            cells.push(idx);
          }
          if (ok) {
            cells.forEach(function (idx) { grid[idx] = sIdx; });
            ships.push({ name: s.name, len: s.len, cells: cells, hits: 0 });
            placed = true;
          }
        }
      });
      return { grid: grid, ships: ships };
    }

    function nextQuestion() {
      B.qIdx = Math.floor(Math.random() * BS_QUESTIONS.length);
      B.qAnswered = false;
      B.qFeedback = '';
    }

    function initGame() {
      var pf = placeRandomFleet(), ef = placeRandomFleet();
      B.pGrid = pf.grid; B.pShips = pf.ships;
      B.eGrid = ef.grid; B.eShips = ef.ships;
      B.pShots = {}; B.eShots = {}; B.scans = {};
      B.streak = 0; B.shotsLeft = 0; B.radarReady = false;
      B.over = false; B.won = false; B.aiQueue = [];
      B.status = 'Fleet deployed! Answer the options question below to charge your shot.';
      nextQuestion();
      render();
    }

    function aiFire() {
      if (B.over) return;
      var target = -1;
      while (B.aiQueue.length && target < 0) {
        var cand = B.aiQueue.shift();
        if (cand >= 0 && cand < 64 && !B.eShots[cand]) target = cand;
      }
      if (target < 0) {
        var open = [];
        for (var i = 0; i < 64; i++) if (!B.eShots[i]) open.push(i);
        if (!open.length) return;
        target = open[Math.floor(Math.random() * open.length)];
      }
      var sIdx = B.pGrid[target];
      if (sIdx >= 0) {
        B.eShots[target] = 'hit';
        B.pShips[sIdx].hits++;
        // Hunt neighbors
        var r = Math.floor(target / 8), c = target % 8;
        [[r-1,c],[r+1,c],[r,c-1],[r,c+1]].forEach(function (p) {
          if (p[0] >= 0 && p[0] < 8 && p[1] >= 0 && p[1] < 8) B.aiQueue.push(p[0]*8 + p[1]);
        });
        if (B.pShips.every(function (s) { return s.hits >= s.len; })) {
          B.over = true; B.won = false;
          B.status = 'Rival fleet sank your ships! Deploy a fresh fleet for a rematch.';
        } else {
          B.status = 'Rival scored a HIT on your ' + B.pShips[sIdx].name + '! Answer to fire back.';
        }
      } else {
        B.eShots[target] = 'miss';
        B.status = 'Rival missile splashed harmlessly! Answer next question to strike.';
      }
    }

    function answerOption(optIdx) {
      if (B.over || B.qAnswered) return;
      var q = BS_QUESTIONS[B.qIdx];
      var correct = optIdx === q.a;
      B.qAnswered = true;
      Store.award(correct ? 10 : 0, correct ? 8 : 2, { streak: correct, shipQ: true, shipCorrect: correct });
      if (correct) {
        B.streak++;
        SFX.play(B.streak >= 3 ? 'crit' : 'radar');
        if (B.streak === 1) {
          B.shotsLeft = 1; B.radarReady = false;
          B.qFeedback = 'Correct! Precision Shot armed (1 tile). ' + q.exp;
        } else if (B.streak === 2) {
          B.shotsLeft = 1; B.radarReady = true;
          B.qFeedback = '2-Streak! Free 2x2 Radar Scan + Precision Shot armed! ' + q.exp;
        } else {
          B.shotsLeft = 3; B.radarReady = false;
          B.qFeedback = B.streak + '-Streak SALVO! Fire 3 rapid-fire rockets on Target Sector! ' + q.exp;
        }
        B.status = B.radarReady ? 'Click any enemy tile for a free 2x2 Radar Scan, then fire!' : ('Fire ' + B.shotsLeft + ' shot(s) on Target Sector!');
      } else {
        B.streak = 0; B.shotsLeft = 0; B.radarReady = false;
        SFX.play('miss');
        B.qFeedback = 'Formula: ' + q.exp;
        aiFire();
        if (!B.over) setTimeout(function () { nextQuestion(); render(); }, 950);
      }
      render();
    }

    function fireAtEnemy(idx) {
      if (B.over) return;
      var r = Math.floor(idx / 8), c = idx % 8;
      var nx = (c + 0.5) / 8, ny = (r + 0.5) / 8;

      if (B.radarReady) {
        B.radarReady = false;
        SFX.play('radar');
        var found = 0;
        for (var dr = 0; dr <= 1; dr++) {
          for (var dc = 0; dc <= 1; dc++) {
            var rr = Math.min(7, r + dr), cc = Math.min(7, c + dc);
            var cell = rr * 8 + cc;
            var has = B.eGrid[cell] >= 0;
            B.scans[cell] = has ? 'yes' : 'no';
            if (has) found++;
          }
        }
        fx.ring(nx, ny, '#38bdf8', 78, 0.65);
        fx.floatText(nx, ny, found ? ('PING: ' + found) : 'CLEAR', '#38bdf8');
        B.status = 'Sonar scan detected ' + found + ' ship tile(s). Now fire your Precision Shot!';
        render();
        return;
      }

      if (B.shotsLeft <= 0 || B.pShots[idx]) return;
      B.shotsLeft--;
      SFX.play('fire');
      fx.arc(0.5, 1.0, nx, ny, '#f5c65c', 0.28);

      var sIdx = B.eGrid[idx];
      if (sIdx >= 0) {
        B.pShots[idx] = 'hit';
        var ship = B.eShips[sIdx];
        ship.hits++;
        if (ship.hits >= ship.len) {
          ship.cells.forEach(function (ci) { B.pShots[ci] = 'sunk'; });
          SFX.play('sunk');
          fx.burst(nx, ny, '#f5c65c', 28, 175);
          fx.ring(nx, ny, '#fb7185', 70, 0.58);
          fx.floatText(nx, ny, 'SUNK ' + ship.name.toUpperCase() + '!', '#f5c65c');
          triggerShake(root.querySelector('#bsEnemyWrap'));
          Store.award(30, 25, { streak: true });
          B.status = 'Sunk rival ' + ship.name + '! (+30 Coins)';
        } else {
          SFX.play('hit');
          fx.burst(nx, ny, '#fb7185', 18, 140);
          fx.floatText(nx, ny, 'HIT!', '#fb7185');
          B.status = 'Direct HIT on rival fleet!';
        }
        if (B.eShips.every(function (s) { return s.hits >= s.len; })) {
          B.over = true; B.won = true;
          SFX.play('win');
          Store.award(140, 110, { streak: true, shipWin: true });
          B.status = 'VICTORY! Rival fleet eliminated (+140 Coins · +110 XP)!';
          render();
          return;
        }
      } else {
        B.pShots[idx] = 'miss';
        SFX.play('miss');
        fx.ring(nx, ny, '#94a3b8', 32, 0.45);
        fx.floatText(nx, ny, 'SPLASH', '#94a3b8');
        B.status = 'Splash! Water hit.';
      }

      if (B.shotsLeft === 0 && !B.over) {
        aiFire();
        nextQuestion();
      }
      render();
    }

    function render() {
      var q = BS_QUESTIONS[B.qIdx];
      var enemyCells = '';
      for (var i = 0; i < 64; i++) {
        var st = B.pShots[i] || '';
        var sc = B.scans[i] ? (' scan-' + B.scans[i]) : '';
        var sym = st === 'hit' || st === 'sunk' ? '✕' : (st === 'miss' ? '•' : '');
        enemyCells += '<button type="button" class="bs-cell ' + st + sc + '" data-ecell="' + i + '" aria-label="Target tile ' + i + '">' + sym + '</button>';
      }
      var playerCells = '';
      for (var j = 0; j < 64; j++) {
        var hasShip = B.pGrid[j] >= 0;
        var est = B.eShots[j] || '';
        var cls = (hasShip ? 'ship ' : '') + est;
        var psym = est === 'hit' ? '✕' : (est === 'miss' ? '•' : '');
        playerCells += '<div class="bs-cell ' + cls + '">' + psym + '</div>';
      }

      var eAlive = B.eShips.filter(function (s) { return s.hits < s.len; }).length;
      var pAlive = B.pShips.filter(function (s) { return s.hits < s.len; }).length;

      root.innerHTML =
        '<div class="aqa-card">' +
          '<div class="aqa-between">' +
            '<div class="aqa-row">' +
              '<h2 class="aqa-h2">Question-Powered Battleships</h2>' +
              '<span class="aqa-pill">Streak: <b>' + B.streak + '</b></span>' +
              '<span class="aqa-pill">Weapons: <b>' + (B.radarReady ? '2x2 RADAR + SHOT' : (B.shotsLeft > 0 ? (B.shotsLeft + ' SHOT' + (B.shotsLeft > 1 ? 'S' : '')) : 'ANSWER TO CHARGE')) + '</b></span>' +
            '</div>' +
            '<div class="wc-room-bar">' +
              '<button type="button" class="aqa-gbtn sm" id="bsAutoDeploy">Auto-Deploy</button>' +
              '<button type="button" class="aqa-gbtn cyan sm" id="bsCreateRoom">Create Room</button>' +
              '<input type="text" class="aqa-input" id="bsJoinCode" placeholder="CODE" maxlength="6">' +
              '<button type="button" class="aqa-gbtn sm" id="bsJoinRoom">Join</button>' +
            '</div>' +
          '</div>' +
          '<p class="aqa-muted">' + esc(B.status) + (B.roomMsg ? ' · ' + esc(B.roomMsg) : '') + '</p>' +
          '<div class="bs-layout">' +
            '<div class="bs-boards">' +
              '<div class="bs-board-wrap" id="bsEnemyWrap">' +
                '<div class="aqa-between"><span class="aqa-h3">Target Sector</span><span class="aqa-muted">' + eAlive + '/5 ships left</span></div>' +
                '<div class="bs-grid">' + enemyCells + '</div>' +
                '<canvas class="bs-fx-canvas" id="bsFxCanvas"></canvas>' +
              '</div>' +
              '<div class="bs-board-wrap">' +
                '<div class="aqa-between"><span class="aqa-h3">Your Fleet</span><span class="aqa-muted">' + pAlive + '/5 ships left</span></div>' +
                '<div class="bs-grid">' + playerCells + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="aqa-card">' +
              '<div class="aqa-between">' +
                '<span class="aqa-h3">Options Fire Control</span>' +
                '<span class="aqa-muted">Streak 1: Shot · 2: 2x2 Radar · 3+: 3-Shot Salvo</span>' +
              '</div>' +
              '<p><b>' + esc(q.q) + '</b></p>' +
              '<div class="bs-quiz-opts">' +
                q.opts.map(function (o, idx) {
                  var cls = 'bs-opt' + (B.qAnswered ? (idx === q.a ? ' correct' : '') : '');
                  return '<button type="button" class="' + cls + '" data-opt="' + idx + '"' + (B.qAnswered || B.over ? ' disabled' : '') + '>' + esc(o) + '</button>';
                }).join('') +
              '</div>' +
              (B.qFeedback ? '<p class="aqa-muted">' + esc(B.qFeedback) + '</p>' : '') +
              (B.over ? '<button type="button" class="aqa-gbtn gold" id="bsPlayAgain">Deploy New Fleet</button>' : '') +
            '</div>' +
          '</div>' +
        '</div>';

      fx.attach(root.querySelector('#bsFxCanvas'), { radar: true });

      root.querySelectorAll('[data-opt]').forEach(function (btn) {
        btn.addEventListener('click', function () { answerOption(Number(btn.getAttribute('data-opt'))); });
      });
      root.querySelectorAll('[data-ecell]').forEach(function (btn) {
        btn.addEventListener('click', function () { fireAtEnemy(Number(btn.getAttribute('data-ecell'))); });
      });
      var bAuto = root.querySelector('#bsAutoDeploy');
      if (bAuto) bAuto.addEventListener('click', initGame);
      var bAgain = root.querySelector('#bsPlayAgain');
      if (bAgain) bAgain.addEventListener('click', initGame);
      var bC = root.querySelector('#bsCreateRoom');
      if (bC) bC.addEventListener('click', function () {
        Rooms.create('battleships', { ready: true }).then(function (r) { B.roomMsg = r.msg; render(); });
      });
      var bJ = root.querySelector('#bsJoinRoom');
      if (bJ) bJ.addEventListener('click', function () {
        var inp = root.querySelector('#bsJoinCode');
        Rooms.join('battleships', inp ? inp.value : '').then(function (r) { B.roomMsg = r.msg; render(); });
      });
    }

    initGame();
    return { destroy: function () { fx.stop(); } };
  }

  // =========================================================================
  // GAME 3: APOLLO FAMILY TRADING CARD GAME (Pokémon-Style Collectible & Battle)
  // =========================================================================
  var TCG_CARDS = [
    { id: 'joe-1', name: 'Joe — Quant Architect', role: 'Gold · Founder', tier: 'Rare', hp: 110, art: 'joe', moves: [
      { name: 'Delta Strike', cost: 1, dmg: 26, desc: 'Clean precision hit' },
      { name: 'Probability Surge', cost: 2, dmg: 44, crit: 0.45, desc: '45% probability for +18 crit' }
    ]},
    { id: 'jen-1', name: 'Jen — Boardroom Ace', role: 'Rose-Gold · Strategist', tier: 'Rare', hp: 115, art: 'jen', moves: [
      { name: 'Executive Edge', cost: 1, dmg: 24, shield: 12, desc: 'Deals 24 & +12 Shield' },
      { name: 'Capital Shield', cost: 2, dmg: 34, heal: 22, desc: 'Deals 34 & restores 22 HP' }
    ]},
    { id: 'joey-1', name: 'Joey — Venkman Buster', role: 'Cyan · Proton Striker', tier: 'Gold', hp: 105, art: 'joey', moves: [
      { name: 'Proton Stream', cost: 1, dmg: 28, desc: 'Rapid cyan beam' },
      { name: 'Ghost Trap Slam', cost: 2, dmg: 48, crit: 0.35, desc: 'High-impact slam' }
    ]},
    { id: 'jupiter-1', name: 'Jupiter — Alpha Hound', role: 'Amber · Crown Guardian', tier: 'Gold', hp: 120, art: 'jupiter', moves: [
      { name: 'Royal Bark', cost: 1, dmg: 25, shield: 10, desc: 'Deals 25 & +10 Shield' },
      { name: 'Golden Crown Blitz', cost: 2, dmg: 46, heal: 14, desc: 'Deals 46 & heals 14 HP' }
    ]},
    { id: 'duo-1', name: 'Joey & Jupiter — Dynamic Duo', role: 'Ultra-Gold · Tag Team', tier: 'Ultra-Gold', hp: 140, art: 'duo', moves: [
      { name: 'Twin Proton Dash', cost: 1, dmg: 32, desc: 'Synchronized strike' },
      { name: 'Apollo Family Finale', cost: 3, dmg: 68, crit: 0.50, desc: '50% probability for +22 crit' }
    ]},
    { id: 'jupiter-2', name: 'Jupiter — Proton Pup', role: 'Gold · Ghostbuster', tier: 'Gold', hp: 110, art: 'jupiter-alt', moves: [
      { name: 'Paw Pounce', cost: 1, dmg: 27, energy: 1, desc: 'Deals 27 & +1 Energy' },
      { name: 'Ecto Howl', cost: 2, dmg: 45, shield: 15, desc: 'Deals 45 & +15 Shield' }
    ]},
    { id: 'joe-2', name: 'Joe — Iron Condor Master', role: 'Gold · Options Pro', tier: 'Gold', hp: 125, art: 'joe', moves: [
      { name: 'Theta Harvest', cost: 1, dmg: 24, energy: 1, desc: 'Deals 24 & +1 Energy' },
      { name: 'Defined-Risk Lock', cost: 2, dmg: 42, shield: 20, desc: 'Deals 42 & +20 Shield' }
    ]},
    { id: 'jen-2', name: 'Jen — Risk Shield', role: 'Gold · Protector', tier: 'Gold', hp: 130, art: 'jen', moves: [
      { name: 'Hedge Matrix', cost: 1, dmg: 20, shield: 22, desc: 'Deals 20 & +22 Shield' },
      { name: 'Portfolio Rally', cost: 2, dmg: 38, heal: 26, desc: 'Deals 38 & heals 26 HP' }
    ]},
    { id: 'joey-2', name: 'Joey — Trap Deployer', role: 'Rare · Tactician', tier: 'Rare', hp: 100, art: 'joey', moves: [
      { name: 'Volt Snare', cost: 1, dmg: 25, shield: 10, desc: 'Deals 25 & +10 Shield' },
      { name: 'Overcharge Pack', cost: 2, dmg: 46, energy: 1, desc: 'Deals 46 & +1 Energy' }
    ]},
    { id: 'joe-3', name: 'Joe — Genesis Founder', role: 'Ultra-Gold · Legend', tier: 'Ultra-Gold', hp: 138, art: 'joe', moves: [
      { name: 'Black & Gold Beam', cost: 1, dmg: 30, energy: 1, desc: 'Deals 30 & +1 Energy' },
      { name: 'Apollo Orbital Strike', cost: 3, dmg: 66, shield: 18, desc: 'Deals 66 & +18 Shield' }
    ]},
    { id: 'jen-3', name: 'Jen — Sovereign Crown', role: 'Ultra-Gold · Legend', tier: 'Ultra-Gold', hp: 136, art: 'jen', moves: [
      { name: 'Gold Compass', cost: 1, dmg: 28, heal: 16, desc: 'Deals 28 & heals 16 HP' },
      { name: 'Apex Strategy', cost: 3, dmg: 62, shield: 24, desc: 'Deals 62 & +24 Shield' }
    ]},
    { id: 'jupiter-3', name: 'Jupiter — King of Paws', role: 'Ultra-Gold · Legend', tier: 'Ultra-Gold', hp: 135, art: 'jupiter', moves: [
      { name: 'Crown Gleam', cost: 1, dmg: 29, heal: 14, desc: 'Deals 29 & heals 14 HP' },
      { name: 'Alpha Roar', cost: 3, dmg: 65, crit: 0.45, desc: '45% probability for +20 crit' }
    ]},
    { id: 'joey-3', name: 'Joey — Venkman Commander', role: 'Ultra-Gold · Legend', tier: 'Ultra-Gold', hp: 132, art: 'joey', moves: [
      { name: 'Neutrona Lash', cost: 1, dmg: 31, desc: 'High-speed proton hit' },
      { name: 'Cross the Streams', cost: 3, dmg: 70, crit: 0.40, desc: 'Massive 70 dmg blast' }
    ]},
    { id: 'joe-4', name: 'Joe — Market Scout', role: 'Common · Analyst', tier: 'Common', hp: 95, art: 'joe', moves: [
      { name: 'Tape Read', cost: 1, dmg: 22, desc: 'Quick tactical hit' },
      { name: 'Spread Sweep', cost: 2, dmg: 38, desc: 'Solid 38 damage' }
    ]},
    { id: 'jen-4', name: 'Jen — Morning Briefing', role: 'Common · Planner', tier: 'Common', hp: 98, art: 'jen', moves: [
      { name: 'Checklist Jab', cost: 1, dmg: 20, heal: 10, desc: 'Deals 20 & heals 10 HP' },
      { name: 'Calm Execution', cost: 2, dmg: 36, shield: 12, desc: 'Deals 36 & +12 Shield' }
    ]},
    { id: 'jupiter-4', name: 'Jupiter — Good Boy Scout', role: 'Common · Companion', tier: 'Common', hp: 96, art: 'jupiter-alt', moves: [
      { name: 'Tail Wag', cost: 1, dmg: 21, energy: 1, desc: 'Deals 21 & +1 Energy' },
      { name: 'Zoomie Rush', cost: 2, dmg: 40, desc: 'Fast 40 damage' }
    ]}
  ];

  function cardById(id) {
    return TCG_CARDS.find(function (c) { return c.id === id; }) || TCG_CARDS[0];
  }

  function createFamilyTCG(root, fx) {
    var T = {
      subtab: 'battle', // battle | collection
      pTeam: [], eTeam: [], pIdx: 0, eIdx: 0,
      pEnergy: 2, eEnergy: 2, turn: 'player',
      log: ['Choose a signature move to launch the battle!'],
      over: false, won: false, lastPack: []
    };

    function cloneFighter(id) {
      var c = cardById(id);
      return { id: c.id, card: c, hp: c.hp, maxHp: c.hp, shield: 0 };
    }

    function startBattle() {
      var st = Store.get();
      var deck = (st.deck && st.deck.length === 3) ? st.deck : ['joe-1', 'joey-1', 'jupiter-1'];
      T.pTeam = deck.map(cloneFighter);
      var pool = TCG_CARDS.slice().sort(function () { return Math.random() - 0.5; }).slice(0, 3);
      T.eTeam = pool.map(function (c) { return cloneFighter(c.id); });
      T.pIdx = 0; T.eIdx = 0; T.pEnergy = 2; T.eEnergy = 2; T.turn = 'player';
      T.over = false; T.won = false;
      T.log = ['Battle Arena ready! Gain +1 Energy each turn and KO all 3 rival cards.'];
      render();
    }

    function firstAlive(team) {
      for (var i = 0; i < team.length; i++) if (team[i].hp > 0) return i;
      return -1;
    }

    function useMove(moveIdx) {
      if (T.over || T.turn !== 'player') return;
      var atk = T.pTeam[T.pIdx], def = T.eTeam[T.eIdx];
      var mv = atk.card.moves[moveIdx];
      if (!mv || T.pEnergy < mv.cost) return;
      T.pEnergy -= mv.cost;
      var dmg = mv.dmg;
      var isCrit = mv.crit && Math.random() < mv.crit;
      if (isCrit) dmg += 18;
      var blocked = Math.min(def.shield, dmg);
      def.shield -= blocked;
      var net = Math.max(0, dmg - blocked);
      def.hp = Math.max(0, def.hp - net);
      if (mv.shield) atk.shield += mv.shield;
      if (mv.heal) atk.hp = Math.min(atk.maxHp, atk.hp + mv.heal);
      if (mv.energy) T.pEnergy = Math.min(6, T.pEnergy + mv.energy);

      SFX.play(isCrit ? 'crit' : 'slam');
      var pEl = root.querySelector('#tcgPlayerCard');
      if (pEl) { pEl.classList.remove('lunge-p'); void pEl.offsetWidth; pEl.classList.add('lunge-p'); }
      fx.burst(0.75, 0.38, isCrit ? '#f5c65c' : '#38bdf8', isCrit ? 26 : 16, 155);
      fx.floatText(0.75, 0.30, (isCrit ? 'CRIT -' : '-') + net, isCrit ? '#f5c65c' : '#fb7185');
      if (mv.heal) fx.floatText(0.25, 0.30, '+' + mv.heal + ' HP', '#4ade80');
      if (isCrit) triggerShake(root.querySelector('.tcg-arena'));

      T.log.unshift(atk.card.name + ' used ' + mv.name + ' for ' + net + ' dmg' + (isCrit ? ' (CRIT!)' : '') + '.');
      if (def.hp <= 0) {
        T.log.unshift(def.card.name + ' was knocked out!');
        var nxt = firstAlive(T.eTeam);
        if (nxt < 0) {
          T.over = true; T.won = true;
          SFX.play('win');
          Store.award(130, 100, { streak: true, tcgWin: true });
          T.log.unshift('VICTORY! +130 Coins · +100 XP · Streak Credited!');
          render();
          return;
        }
        T.eIdx = nxt;
      }

      T.turn = 'ai';
      render();
      setTimeout(aiTurn, 520);
    }

    function aiTurn() {
      if (T.over) return;
      T.eEnergy = Math.min(6, T.eEnergy + 1);
      var atk = T.eTeam[T.eIdx], def = T.pTeam[T.pIdx];
      var avail = atk.card.moves.filter(function (m) { return m.cost <= T.eEnergy; });
      var mv = avail.length ? avail[avail.length - 1] : atk.card.moves[0];
      if (T.eEnergy >= mv.cost) {
        T.eEnergy -= mv.cost;
        var dmg = mv.dmg;
        var blocked = Math.min(def.shield, dmg);
        def.shield -= blocked;
        var net = Math.max(0, dmg - blocked);
        def.hp = Math.max(0, def.hp - net);
        if (mv.shield) atk.shield += mv.shield;
        if (mv.heal) atk.hp = Math.min(atk.maxHp, atk.hp + mv.heal);
        SFX.play('slam');
        fx.burst(0.25, 0.38, '#fb7185', 14, 130);
        fx.floatText(0.25, 0.30, '-' + net, '#fb7185');
        T.log.unshift('Rival ' + atk.card.name + ' used ' + mv.name + ' (-' + net + ').');
        if (def.hp <= 0) {
          var nxt = firstAlive(T.pTeam);
          if (nxt < 0) {
            T.over = true; T.won = false;
            T.log.unshift('Your squad was knocked out! Rematch ready.');
          } else {
            T.pIdx = nxt;
            T.log.unshift(T.pTeam[nxt].card.name + ' enters the arena!');
          }
        }
      }
      T.pEnergy = Math.min(6, T.pEnergy + 1);
      T.turn = 'player';
      render();
    }

    function openBoosterPack() {
      if (!Store.spendCoins(120)) return;
      SFX.play('pack');
      var pulled = [];
      for (var i = 0; i < 3; i++) {
        var r = Math.random();
        var tier = r < 0.16 ? 'Ultra-Gold' : (r < 0.48 ? 'Gold' : (r < 0.78 ? 'Rare' : 'Common'));
        var pool = TCG_CARDS.filter(function (c) { return c.tier === tier; });
        var pick = pool[Math.floor(Math.random() * pool.length)];
        var dup = Store.addCard(pick.id);
        pulled.push({ card: pick, dup: dup });
      }
      T.lastPack = pulled;
      render();
      fx.burst(0.5, 0.35, '#f5c65c', 36, 210);
      fx.ring(0.5, 0.35, '#38bdf8', 110, 0.65);
    }

    function renderCardHtml(card, opts) {
      var hpNow = opts && opts.hp != null ? opts.hp : card.hp;
      var hpPct = Math.round((hpNow / card.hp) * 100);
      var shield = opts && opts.shield ? (' · SHD ' + opts.shield) : '';
      var movesHtml = card.moves.map(function (m, idx) {
        if (opts && opts.playable) {
          var dis = (T.pEnergy < m.cost || T.turn !== 'player' || T.over) ? ' disabled' : '';
          return '<button type="button" class="tcg-move-btn" data-move="' + idx + '"' + dis + '>' +
            '<span><b>' + esc(m.name) + '</b><br><small class="aqa-muted">' + esc(m.desc) + '</small></span>' +
            '<span class="aqa-pill">' + m.cost + 'E · <b>' + m.dmg + '</b></span>' +
          '</button>';
        }
        return '<div class="aqa-between"><span class="aqa-muted">' + esc(m.name) + ' (' + m.cost + 'E)</span><b class="aqa-num">' + m.dmg + '</b></div>';
      }).join('');

      return '<div class="tcg-card tier-' + card.tier + '"' + (opts && opts.id ? (' id="' + opts.id + '"') : '') + '>' +
        '<div class="tcg-card-hd">' +
          '<span class="tcg-card-name">' + esc(card.name) + '</span>' +
          '<span class="tcg-hp">' + hpNow + '/' + card.hp + ' HP' + shield + '</span>' +
        '</div>' +
        '<div class="aqa-between"><span class="aqa-muted">' + esc(card.role) + '</span><span class="aq-arcade-v2-badge">' + esc(card.tier) + '</span></div>' +
        '<div class="tcg-art">' + avatarMarkup(card.art, card.name) + '</div>' +
        '<div class="tcg-hp-bar"><div class="tcg-hp-fill' + (hpPct < 35 ? ' low' : '') + '" data-pct="' + hpPct + '"></div></div>' +
        movesHtml +
      '</div>';
    }

    function bindTilt(container) {
      container.querySelectorAll('.tcg-card').forEach(function (card) {
        card.addEventListener('mousemove', function (e) {
          var r = card.getBoundingClientRect();
          var x = (e.clientX - r.left) / r.width - 0.5;
          var y = (e.clientY - r.top) / r.height - 0.5;
          card.style.setProperty('--rx', (-y * 10).toFixed(1) + 'deg');
          card.style.setProperty('--ry', (x * 10).toFixed(1) + 'deg');
        });
        card.addEventListener('mouseleave', function () {
          card.style.setProperty('--rx', '0deg');
          card.style.setProperty('--ry', '0deg');
        });
      });
    }

    function render() {
      var st = Store.get();
      var header =
        '<div class="aqa-between">' +
          '<div class="aqa-row">' +
            '<h2 class="aqa-h2">Apollo Family Trading Card Game</h2>' +
            '<span class="aqa-pill">Collected: <b>' + st.collection.length + ' / ' + TCG_CARDS.length + '</b></span>' +
          '</div>' +
          '<div class="aqa-row">' +
            '<button type="button" class="aqa-gbtn sm' + (T.subtab === 'battle' ? ' gold' : '') + '" id="tcgTabBattle">Battle Arena</button>' +
            '<button type="button" class="aqa-gbtn sm' + (T.subtab === 'collection' ? ' gold' : '') + '" id="tcgTabCol">Collection & Booster Packs</button>' +
          '</div>' +
        '</div>';

      if (T.subtab === 'battle') {
        var pf = T.pTeam[T.pIdx], ef = T.eTeam[T.eIdx];
        var pips = '';
        for (var p = 0; p < 6; p++) pips += '<span class="tcg-pip' + (p < T.pEnergy ? ' on' : '') + '"></span>';
        var bench = T.pTeam.map(function (f, i) {
          return '<button type="button" class="aqa-gbtn sm' + (i === T.pIdx ? ' gold' : '') + '" data-swap="' + i + '"' + (f.hp <= 0 || i === T.pIdx ? ' disabled' : '') + '>' + esc(f.card.name.split(' — ')[0]) + ' (' + f.hp + 'HP)</button>';
        }).join('');

        root.innerHTML =
          '<div class="aqa-card">' + header +
            '<div class="tcg-arena">' +
              '<div>' +
                '<div class="aqa-between"><span class="aqa-h3">Your Active Card</span><span class="tcg-pips">' + pips + '</span></div>' +
                renderCardHtml(pf.card, { hp: pf.hp, shield: pf.shield, playable: true, id: 'tcgPlayerCard' }) +
                '<div class="aqa-row"><span>Bench:</span>' + bench + (T.over ? '<button type="button" class="aqa-gbtn gold sm" id="tcgRematch">Rematch</button>' : '') + '</div>' +
              '</div>' +
              '<div>' +
                '<div class="aqa-between"><span class="aqa-h3">Rival Active Card</span><span class="aqa-muted">' + T.eTeam.filter(function (f) { return f.hp > 0; }).length + '/3 left</span></div>' +
                renderCardHtml(ef.card, { hp: ef.hp, shield: ef.shield, playable: false, id: 'tcgEnemyCard' }) +
                '<div class="wc-log">' + T.log.slice(0, 6).map(function (l) { return '<div class="wc-log-item">' + esc(l) + '</div>'; }).join('') + '</div>' +
              '</div>' +
              '<canvas class="tcg-fx-canvas" id="tcgFxCanvas"></canvas>' +
            '</div>' +
          '</div>';

        // Apply dynamic HP bar widths via CSSOM (CSP-safe)
        root.querySelectorAll('.tcg-hp-fill[data-pct]').forEach(function (el) {
          el.style.width = el.getAttribute('data-pct') + '%';
        });
        fx.attach(root.querySelector('#tcgFxCanvas'), { radar: false });
        bindTilt(root);

        root.querySelectorAll('[data-move]').forEach(function (b) {
          b.addEventListener('click', function () { useMove(Number(b.getAttribute('data-move'))); });
        });
        root.querySelectorAll('[data-swap]').forEach(function (b) {
          b.addEventListener('click', function () {
            T.pIdx = Number(b.getAttribute('data-swap'));
            SFX.play('click');
            render();
          });
        });
        var bRe = root.querySelector('#tcgRematch');
        if (bRe) bRe.addEventListener('click', startBattle);
      } else {
        var packHtml = T.lastPack.length ? (
          '<div class="tcg-pack-reveal">' +
            T.lastPack.map(function (item) {
              return '<div>' + renderCardHtml(item.card) + '<div class="aqa-muted">' + (item.dup ? 'Duplicate -> +35 Coins' : 'NEW CARD UNLOCKED!') + '</div></div>';
            }).join('') +
          '</div>'
        ) : '';

        var colGrid = TCG_CARDS.map(function (c) {
          var owned = st.collection.indexOf(c.id) >= 0;
          var inDeck = st.deck.indexOf(c.id) >= 0;
          return '<div>' +
            renderCardHtml(c) +
            '<div class="aqa-between">' +
              '<span class="aqa-muted">' + (owned ? (inDeck ? 'In 3-Card Squad' : 'Owned') : 'Locked — Rip Packs') + '</span>' +
              (owned ? '<button type="button" class="aqa-gbtn sm' + (inDeck ? ' gold' : '') + '" data-deck="' + c.id + '">' + (inDeck ? 'Active' : 'Add to Squad') + '</button>' : '') +
            '</div>' +
          '</div>';
        }).join('');

        root.innerHTML =
          '<div class="aqa-card">' + header +
            '<div class="aqa-card">' +
              '<div class="aqa-between">' +
                '<div><div class="aqa-h3">3-Card Gold Booster Pack</div><div class="aqa-muted">Spend 120 Arcade Coins to pull Common, Rare, Gold & Ultra-Gold family cards.</div></div>' +
                '<button type="button" class="aqa-gbtn gold" id="tcgRipPack"' + (st.coins < 120 ? ' disabled' : '') + '>Open Gold Pack (120 Coins)</button>' +
              '</div>' +
              packHtml +
              '<canvas class="tcg-fx-canvas" id="tcgPackFx"></canvas>' +
            '</div>' +
            '<div class="tcg-grid">' + colGrid + '</div>' +
          '</div>';

        root.querySelectorAll('.tcg-hp-fill[data-pct]').forEach(function (el) { el.style.width = '100%'; });
        fx.attach(root.querySelector('#tcgPackFx'), { radar: false });
        bindTilt(root);

        var bPack = root.querySelector('#tcgRipPack');
        if (bPack) bPack.addEventListener('click', openBoosterPack);
        root.querySelectorAll('[data-deck]').forEach(function (b) {
          b.addEventListener('click', function () {
            var cid = b.getAttribute('data-deck');
            var cur = Store.get().deck.slice();
            if (cur.indexOf(cid) >= 0) return;
            cur.shift(); cur.push(cid);
            Store.setDeck(cur);
            SFX.play('click');
            render();
          });
        });
      }

      var tb = root.querySelector('#tcgTabBattle');
      if (tb) tb.addEventListener('click', function () { T.subtab = 'battle'; render(); });
      var tc = root.querySelector('#tcgTabCol');
      if (tc) tc.addEventListener('click', function () { T.subtab = 'collection'; render(); });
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
