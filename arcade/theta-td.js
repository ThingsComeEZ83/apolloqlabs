/* ApolloQLabs Games — Theta Tower Defense (60 FPS Canvas 2D)
   Black & Gold 2.0 Options-Themed Tactical Tower Defense */
(function () {
  'use strict';
  window.AQGamesModules = window.AQGamesModules || {};

  var LOGICAL_W = 960;
  var LOGICAL_H = 540;

  // Winding glowing candlestick path from MARKET OPEN (left) -> PORTFOLIO VAULT (right)
  var WAYPOINTS = [
    { x: 34,  y: 120 },
    { x: 210, y: 120 },
    { x: 210, y: 420 },
    { x: 430, y: 420 },
    { x: 430, y: 110 },
    { x: 675, y: 110 },
    { x: 675, y: 410 },
    { x: 896, y: 410 }
  ];

  // 16 strategic turret pads with generous tap targets
  var PAD_COORDS = [
    { x: 126, y: 196 }, { x: 126, y: 318 }, { x: 126, y: 430 },
    { x: 298, y: 196 }, { x: 298, y: 332 }, { x: 350, y: 264 },
    { x: 350, y: 120 }, { x: 320, y: 486 }, { x: 518, y: 346 },
    { x: 518, y: 204 }, { x: 590, y: 274 }, { x: 554, y: 420 },
    { x: 560, y: 46  }, { x: 764, y: 176 }, { x: 764, y: 326 },
    { x: 836, y: 326 }
  ];

  var TURRET_DEFS = {
    theta: {
      id: 'theta', key: '1', name: 'Theta Decay Spire', short: 'Theta Spire',
      cost: 50, color: '#f0b93a', glow: 'rgba(240,185,58,0.35)',
      range: 145, dmg: 18, fireRate: 2.8, slow: 0.24, slowDur: 1.4,
      tip: 'Rapid time-drain laser strips speed & shields'
    },
    call: {
      id: 'call', key: '2', name: 'Call Cannon', short: 'Call Cannon',
      cost: 75, color: '#4ade80', glow: 'rgba(74,222,128,0.35)',
      range: 205, dmg: 44, fireRate: 1.15, critProb: 0.28, critMul: 2.1,
      tip: 'Long-range plasma bolt with probability crit multiplier'
    },
    condor: {
      id: 'condor', key: '3', name: 'Iron Condor Pulse', short: 'Condor Pulse',
      cost: 100, color: '#38bdf8', glow: 'rgba(56,189,248,0.35)',
      range: 138, dmg: 26, fireRate: 0.85, aoe: true, slow: 0.36, slowDur: 1.9,
      tip: 'Defined-range shockwave damages & slows all clusters'
    },
    put: {
      id: 'put', key: '4', name: 'Put Hedge Mortar', short: 'Put Mortar',
      cost: 125, color: '#fb7185', glow: 'rgba(251,113,133,0.35)',
      range: 225, dmg: 76, fireRate: 0.62, splash: 68, shred: 0.28,
      tip: 'Heavy splash shell shreds Boss & Brute armor'
    }
  };
  var TURRET_ORDER = ['theta', 'call', 'condor', 'put'];

  var ENEMY_TYPES = {
    candle: { name: 'Red Candle Creep', color: '#ef4444', rim: '#fca5a5', hp: 62,  speed: 68,  reward: 14, radius: 13, armor: 0 },
    spike:  { name: 'IV Spike Sprinter', color: '#f59e0b', rim: '#fde68a', hp: 46,  speed: 112, reward: 16, radius: 11, armor: 0 },
    brute:  { name: 'Margin Call Brute', color: '#c084fc', rim: '#f5d0fe', hp: 195, speed: 46,  reward: 28, radius: 17, armor: 0.28 },
    boss:   { name: 'Clock Monster',     color: '#fb7185', rim: '#fef08a', hp: 920, speed: 38,  reward: 120, radius: 24, armor: 0.34, isBoss: true }
  };

  function buildWavePlan(waveNum) {
    var list = [];
    var scale = 1 + (waveNum - 1) * 0.22 + (waveNum > 10 ? (waveNum - 10) * 0.28 : 0);
    var count = 7 + waveNum * 2;
    for (var i = 0; i < count; i++) {
      var kind = 'candle';
      if (waveNum >= 2 && i % 3 === 1) kind = 'spike';
      if (waveNum >= 3 && i % 4 === 3) kind = 'brute';
      if (waveNum >= 6 && i % 5 === 2) kind = 'brute';
      list.push({ type: kind, scale: scale, delay: i === 0 ? 0.25 : Math.max(0.32, 0.88 - waveNum * 0.04) });
    }
    if (waveNum % 5 === 0) {
      var bossCount = waveNum >= 15 ? 2 : 1;
      for (var b = 0; b < bossCount; b++) {
        list.push({ type: 'boss', scale: scale * (waveNum >= 10 ? 1.45 : 1.0), delay: 1.4 });
      }
    }
    return list;
  }

  function createLocalTone(SFX) {
    var ctx = null;
    function getCtx() {
      if (SFX && SFX.isMuted && SFX.isMuted()) return null;
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) try { ctx = new AC(); } catch (_) {}
      }
      if (ctx && ctx.state === 'suspended') try { ctx.resume(); } catch (_) {}
      return ctx;
    }
    function beep(f1, f2, dur, type, vol) {
      var c = getCtx(); if (!c) return;
      try {
        var now = c.currentTime;
        var o = c.createOscillator(), g = c.createGain();
        o.type = type || 'triangle';
        o.frequency.setValueAtTime(f1, now);
        if (f2) o.frequency.exponentialRampToValueAtTime(f2, now + dur);
        g.gain.setValueAtTime(vol || 0.05, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        o.connect(g); g.connect(c.destination);
        o.start(now); o.stop(now + dur + 0.01);
      } catch (_) {}
    }
    return {
      laser:   function () { beep(760, 420, 0.06, 'sawtooth', 0.032); },
      plasma:  function () { beep(520, 880, 0.09, 'triangle', 0.045); },
      pulse:   function () { beep(240, 110, 0.16, 'sine', 0.06); },
      mortar:  function () { beep(160, 48, 0.22, 'sawtooth', 0.075); },
      coin:    function () { beep(980, 1320, 0.07, 'sine', 0.035); },
      build:   function () { beep(440, 660, 0.11, 'triangle', 0.055); },
      upgrade: function () { beep(523, 784, 0.12, 'triangle', 0.06); setTimeout(function () { beep(784, 1046, 0.14, 'sine', 0.055); }, 65); },
      wave:    function () { beep(310, 465, 0.24, 'sawtooth', 0.065); },
      boss:    function () { beep(140, 72, 0.42, 'sawtooth', 0.095); },
      vault:   function () { beep(190, 65, 0.24, 'square', 0.08); },
      win:     function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { beep(f, f * 1.03, 0.18, 'triangle', 0.065); }, i * 85); }); }
    };
  }

  window.AQGamesModules.thetatd = function createThetaTD(mount, helpers) {
    var Store = helpers.Store;
    var SFX = helpers.SFX;
    var assetUrl = helpers.assetUrl;
    var esc = helpers.esc;
    var sound = createLocalTone(SFX);

    // Preload Clock Monster boss portrait
    var bossImg = new Image();
    bossImg.decoding = 'async';
    bossImg.src = assetUrl('arcade/assets/card-clock-monster.webp');

    // Compute path segment lengths for smooth progress tracking
    var segLens = [];
    var totalPathLen = 0;
    for (var s = 0; s < WAYPOINTS.length - 1; s++) {
      var len = Math.hypot(WAYPOINTS[s + 1].x - WAYPOINTS[s].x, WAYPOINTS[s + 1].y - WAYPOINTS[s].y);
      segLens.push(len);
      totalPathLen += len;
    }

    function pointOnPath(dist) {
      var d = Math.max(0, Math.min(totalPathLen, dist));
      for (var i = 0; i < segLens.length; i++) {
        if (d <= segLens[i] || i === segLens.length - 1) {
          var t = segLens[i] > 0 ? d / segLens[i] : 0;
          var a = WAYPOINTS[i], b = WAYPOINTS[i + 1];
          return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle: Math.atan2(b.y - a.y, b.x - a.x) };
        }
        d -= segLens[i];
      }
      var last = WAYPOINTS[WAYPOINTS.length - 1];
      return { x: last.x, y: last.y, angle: 0 };
    }

    // Game state
    var state = {
      gold: 175,
      vaultHp: 20,
      maxVaultHp: 20,
      wave: 0,
      maxWaves: 10,
      endless: false,
      kills: 0,
      score: 0,
      coinsEarned: 0,
      speedMul: 1,
      autoWave: false,
      selectedBuild: 'theta',
      selectedPad: -1,
      hoverPad: -1,
      status: 'ready', // ready | wave | between | victory | gameover
      waveQueue: [],
      spawnTimer: 0,
      betweenTimer: 0,
      shakeT: 0,
      shakeAmt: 0,
      bannerText: '',
      bannerSub: '',
      bannerT: 0,
      bannerColor: '#f0b93a',
      dashOffset: 0,
      pulseT: 0
    };

    var pads = PAD_COORDS.map(function (p, idx) {
      return { id: idx, x: p.x, y: p.y, turret: null };
    });
    var enemies = [];
    var projectiles = [];
    var beams = [];
    var rings = [];
    var particles = [];
    var floats = [];
    var nextEnemyId = 1;

    // Render shell
    mount.innerHTML =
      '<div class="aqa-td-wrap">' +
        '<div class="aqa-td-topbar">' +
          '<div class="aqa-td-stats">' +
            '<div class="aqa-td-stat gold"><span>Gold</span><b id="aqaTdGold">175g</b></div>' +
            '<div class="aqa-td-stat hp"><span>Vault HP</span><b id="aqaTdHp">20 / 20</b></div>' +
            '<div class="aqa-td-stat wave"><span>Wave</span><b id="aqaTdWave">0 / 10</b></div>' +
            '<div class="aqa-td-stat kills"><span>Cleared</span><b id="aqaTdKills">0</b></div>' +
          '</div>' +
          '<div class="aqa-td-controls">' +
            '<button type="button" class="aqa-gbtn sm primary" id="aqaTdWaveBtn">Start Wave 1</button>' +
            '<button type="button" class="aqa-gbtn sm" id="aqaTdSpeedBtn">1×</button>' +
            '<button type="button" class="aqa-gbtn sm" id="aqaTdAutoBtn">Auto: Off</button>' +
            '<button type="button" class="aqa-gbtn sm" id="aqaTdResetBtn">Restart</button>' +
          '</div>' +
        '</div>' +
        '<div class="aqa-td-bossbar hidden" id="aqaTdBossBar">' +
          '<img src="' + assetUrl('arcade/assets/card-clock-monster.webp') + '" alt="Clock Monster Boss" decoding="async">' +
          '<div class="aqa-td-bossmeta">' +
            '<div class="aqa-between"><b>BOSS: CLOCK MONSTER</b><span id="aqaTdBossHpTxt">920 / 920</span></div>' +
            '<div class="aqa-td-bosstrack"><div class="aqa-td-bossfill" id="aqaTdBossFill"></div></div>' +
          '</div>' +
        '</div>' +
        '<div class="aqa-td-layout">' +
          '<div class="aqa-td-stage">' +
            '<canvas class="aqa-td-canvas" id="aqaTdCanvas" aria-label="Theta Tower Defense Tactical Board"></canvas>' +
            '<div class="aqa-td-overlay hidden" id="aqaTdOverlay"></div>' +
          '</div>' +
          '<aside class="aqa-td-panel">' +
            '<div class="aqa-td-panel-hd"><b>Deploy Turrets</b><small>Tap glowing pad</small></div>' +
            '<div class="aqa-td-turrets" id="aqaTdTurretList"></div>' +
            '<div class="aqa-td-inspect" id="aqaTdInspect">' +
              '<div class="aqa-td-inspect-tip">Select a turret above (keys 1–4) and click/tap any glowing pad on the trading floor. Press <b>Space</b> to send the next wave.</div>' +
            '</div>' +
          '</aside>' +
        '</div>' +
      '</div>';

    var canvas = mount.querySelector('#aqaTdCanvas');
    var ctx = canvas.getContext('2d');
    var elGold = mount.querySelector('#aqaTdGold');
    var elHp = mount.querySelector('#aqaTdHp');
    var elWave = mount.querySelector('#aqaTdWave');
    var elKills = mount.querySelector('#aqaTdKills');
    var elWaveBtn = mount.querySelector('#aqaTdWaveBtn');
    var elSpeedBtn = mount.querySelector('#aqaTdSpeedBtn');
    var elAutoBtn = mount.querySelector('#aqaTdAutoBtn');
    var elResetBtn = mount.querySelector('#aqaTdResetBtn');
    var elBossBar = mount.querySelector('#aqaTdBossBar');
    var elBossFill = mount.querySelector('#aqaTdBossFill');
    var elBossHpTxt = mount.querySelector('#aqaTdBossHpTxt');
    var elTurretList = mount.querySelector('#aqaTdTurretList');
    var elInspect = mount.querySelector('#aqaTdInspect');
    var elOverlay = mount.querySelector('#aqaTdOverlay');

    function showBanner(text, sub, color) {
      state.bannerText = text;
      state.bannerSub = sub || '';
      state.bannerColor = color || '#f0b93a';
      state.bannerT = 2.4;
    }

    function addShake(amt, dur) {
      state.shakeAmt = Math.max(state.shakeAmt, amt);
      state.shakeT = Math.max(state.shakeT, dur);
    }

    function addFloat(x, y, text, color) {
      if (floats.length > 48) floats.shift();
      floats.push({ x: x, y: y, vy: -34, text: text, color: color || '#fde68a', t: 0, dur: 0.9 });
    }

    function addBurst(x, y, color, count, speed) {
      for (var i = 0; i < count; i++) {
        if (particles.length > 220) particles.shift();
        var a = Math.random() * Math.PI * 2;
        var sp = (speed || 95) * (0.35 + Math.random() * 0.85);
        particles.push({
          x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          r: 2 + Math.random() * 2.8, color: color, t: 0, dur: 0.35 + Math.random() * 0.32
        });
      }
    }

    function upgradeCost(t) {
      return Math.round(TURRET_DEFS[t.type].cost * (t.level === 1 ? 0.85 : 1.35));
    }

    function sellValue(t) {
      return Math.round(t.invested * 0.75);
    }

    function turretStats(t) {
      var d = TURRET_DEFS[t.type];
      var lv = t.level;
      return {
        range: d.range * (1 + (lv - 1) * 0.14),
        dmg: Math.round(d.dmg * (1 + (lv - 1) * 0.55)),
        fireRate: d.fireRate * (1 + (lv - 1) * 0.18),
        slow: d.slow ? Math.min(0.58, d.slow + (lv - 1) * 0.08) : 0,
        slowDur: d.slowDur || 0,
        critProb: d.critProb ? Math.min(0.5, d.critProb + (lv - 1) * 0.08) : 0,
        critMul: d.critMul || 1,
        splash: d.splash ? d.splash + (lv - 1) * 14 : 0,
        shred: d.shred ? d.shred + (lv - 1) * 0.08 : 0
      };
    }

    function syncHud() {
      elGold.textContent = state.gold + 'g';
      elHp.textContent = state.vaultHp + ' / ' + state.maxVaultHp;
      elWave.textContent = state.endless ? ('Wave ' + state.wave + ' ∞') : (state.wave + ' / ' + state.maxWaves);
      elKills.textContent = String(state.kills);

      if (state.status === 'ready') {
        elWaveBtn.textContent = 'Start Wave 1';
        elWaveBtn.disabled = false;
      } else if (state.status === 'between') {
        elWaveBtn.textContent = 'Send Wave ' + (state.wave + 1) + ' (+15g)';
        elWaveBtn.disabled = false;
      } else if (state.status === 'wave') {
        elWaveBtn.textContent = 'Wave ' + state.wave + ' Active';
        elWaveBtn.disabled = true;
      } else {
        elWaveBtn.textContent = state.status === 'victory' ? 'Endless Mode' : 'Play Again';
        elWaveBtn.disabled = false;
      }

      elSpeedBtn.textContent = state.speedMul + '×';
      elSpeedBtn.classList.toggle('primary', state.speedMul > 1);
      elAutoBtn.textContent = 'Auto: ' + (state.autoWave ? 'On' : 'Off');
      elAutoBtn.classList.toggle('primary', state.autoWave);

      renderTurretButtons();
      renderInspector();
    }

    function renderTurretButtons() {
      elTurretList.innerHTML = TURRET_ORDER.map(function (id) {
        var d = TURRET_DEFS[id];
        var sel = state.selectedBuild === id && state.selectedPad < 0;
        var canAfford = state.gold >= d.cost;
        return '<button type="button" class="aqa-td-tbtn' + (sel ? ' active' : '') + (canAfford ? '' : ' dim') + '" data-build="' + id + '">' +
          '<span class="aqa-td-dot aqa-td-dot-' + d.id + '"></span>' +
          '<span class="aqa-td-tinfo"><b>[' + d.key + '] ' + esc(d.short) + '</b><small>' + esc(d.tip) + '</small></span>' +
          '<span class="aqa-td-cost">' + d.cost + 'g</span>' +
        '</button>';
      }).join('');

      elTurretList.querySelectorAll('[data-build]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.selectedBuild = btn.getAttribute('data-build');
          state.selectedPad = -1;
          SFX.play('click');
          syncHud();
        });
      });
    }

    function renderInspector() {
      if (state.selectedPad >= 0 && pads[state.selectedPad] && pads[state.selectedPad].turret) {
        var pad = pads[state.selectedPad];
        var t = pad.turret;
        var d = TURRET_DEFS[t.type];
        var st = turretStats(t);
        var uCost = upgradeCost(t);
        var sVal = sellValue(t);
        var maxed = t.level >= 3;
        elInspect.innerHTML =
          '<div class="aqa-td-ins-hd">' +
            '<span class="aqa-td-dot aqa-td-dot-' + t.type + '"></span>' +
            '<div><b>' + esc(d.name) + '</b><small>Level ' + t.level + ' / 3 · Pad #' + (pad.id + 1) + '</small></div>' +
          '</div>' +
          '<div class="aqa-td-ins-grid">' +
            '<span>DMG <b>' + st.dmg + '</b></span>' +
            '<span>RNG <b>' + Math.round(st.range) + '</b></span>' +
            '<span>SPD <b>' + st.fireRate.toFixed(1) + '/s</b></span>' +
            '<span>KILLS <b>' + t.kills + '</b></span>' +
          '</div>' +
          '<div class="aqa-td-ins-acts">' +
            (maxed
              ? '<button type="button" class="aqa-gbtn sm" disabled>MAX LEVEL</button>'
              : '<button type="button" class="aqa-gbtn sm primary" id="aqaTdUpBtn"' + (state.gold < uCost ? ' disabled' : '') + '>Upgrade L' + (t.level + 1) + ' (' + uCost + 'g)</button>') +
            '<button type="button" class="aqa-gbtn sm danger" id="aqaTdSellBtn">Sell (+' + sVal + 'g)</button>' +
          '</div>';

        var upBtn = elInspect.querySelector('#aqaTdUpBtn');
        if (upBtn) upBtn.addEventListener('click', function () { upgradeSelected(); });
        var sellBtn = elInspect.querySelector('#aqaTdSellBtn');
        if (sellBtn) sellBtn.addEventListener('click', function () { sellSelected(); });
      } else {
        var bd = TURRET_DEFS[state.selectedBuild];
        elInspect.innerHTML =
          '<div class="aqa-td-inspect-tip">' +
            '<b class="aqa-td-c-' + bd.id + '">' + esc(bd.name) + ' (' + bd.cost + 'g)</b> — ' + esc(bd.tip) + '. Tap any glowing octagonal pad on the floor to deploy.' +
          '</div>';
      }
    }

    function placeTurretOnPad(padIdx, typeId) {
      var pad = pads[padIdx];
      if (!pad || pad.turret) return false;
      var def = TURRET_DEFS[typeId || state.selectedBuild];
      if (!def || state.gold < def.cost) {
        addFloat(pad.x, pad.y - 14, 'Need ' + (def ? def.cost : 0) + 'g', '#fb7185');
        return false;
      }
      state.gold -= def.cost;
      pad.turret = {
        type: def.id,
        level: 1,
        invested: def.cost,
        cooldown: 0,
        angle: 0,
        kills: 0,
        recoil: 0
      };
      state.selectedPad = padIdx;
      sound.build();
      addBurst(pad.x, pad.y, def.color, 14, 110);
      addFloat(pad.x, pad.y - 18, def.short + ' Ready', def.color);
      syncHud();
      return true;
    }

    function upgradeSelected() {
      if (state.selectedPad < 0) return false;
      var pad = pads[state.selectedPad];
      if (!pad || !pad.turret || pad.turret.level >= 3) return false;
      var cost = upgradeCost(pad.turret);
      if (state.gold < cost) return false;
      state.gold -= cost;
      pad.turret.level++;
      pad.turret.invested += cost;
      sound.upgrade();
      addBurst(pad.x, pad.y, '#fde68a', 18, 130);
      addFloat(pad.x, pad.y - 22, 'LVL ' + pad.turret.level + '!', '#fde68a');
      syncHud();
      return true;
    }

    function sellSelected() {
      if (state.selectedPad < 0) return false;
      var pad = pads[state.selectedPad];
      if (!pad || !pad.turret) return false;
      var val = sellValue(pad.turret);
      state.gold += val;
      pad.turret = null;
      state.selectedPad = -1;
      sound.coin();
      addFloat(pad.x, pad.y - 16, '+' + val + 'g', '#f0b93a');
      syncHud();
      return true;
    }

    function startNextWave() {
      if (state.status === 'gameover') { resetGame(); return; }
      if (state.status === 'victory') {
        state.endless = true;
        elOverlay.classList.add('hidden');
        state.status = 'between';
      }
      if (state.status === 'wave') return;
      if (state.status === 'between' && state.betweenTimer > 0.2) {
        state.gold += 15;
        addFloat(80, 90, '+15g Early Send', '#4ade80');
      }
      state.wave++;
      state.waveQueue = buildWavePlan(state.wave);
      state.spawnTimer = 0.2;
      state.status = 'wave';
      if (state.wave % 5 === 0) {
        sound.boss();
        addShake(7, 0.45);
        showBanner('BOSS WAVE ' + state.wave, 'Clock Monster Approaching — Deploy Put Mortars!', '#fb7185');
      } else {
        sound.wave();
        showBanner('WAVE ' + state.wave + (state.endless ? ' ∞' : ' / ' + state.maxWaves), 'Defend the Portfolio Vault!', '#f0b93a');
      }
      syncHud();
    }

    function resetGame() {
      state.gold = 175;
      state.vaultHp = 20;
      state.wave = 0;
      state.endless = false;
      state.kills = 0;
      state.score = 0;
      state.coinsEarned = 0;
      state.status = 'ready';
      state.selectedPad = -1;
      state.waveQueue = [];
      state.spawnTimer = 0;
      state.betweenTimer = 0;
      pads.forEach(function (p) { p.turret = null; });
      enemies = [];
      projectiles = [];
      beams = [];
      rings = [];
      particles = [];
      floats = [];
      elBossBar.classList.add('hidden');
      elOverlay.classList.add('hidden');
      showBanner('THETA TOWER DEFENSE', 'Place turrets on glowing pads & defend the Vault', '#f0b93a');
      syncHud();
    }

    function showEndOverlay(isWin) {
      elOverlay.classList.remove('hidden');
      elOverlay.innerHTML =
        '<div class="aqa-td-modal">' +
          '<div class="aqa-td-modal-tag">' + (isWin ? 'PORTFOLIO PROTECTED' : 'VAULT BREACHED') + '</div>' +
          '<h3>' + (isWin ? 'Wave 10 Victory!' : 'Game Over — Wave ' + state.wave) + '</h3>' +
          '<p>' + (isWin
            ? 'You mastered Theta decay, defined-range Condors, and Put hedges to stop the Clock Monster!'
            : 'Volatility broke through your Portfolio Vault. Upgrade Condors & Mortars to hold the line.') + '</p>' +
          '<div class="aqa-td-modal-stats">' +
            '<span>Waves Cleared <b>' + (isWin ? state.wave : Math.max(0, state.wave - 1)) + '</b></span>' +
            '<span>Enemies Eliminated <b>' + state.kills + '</b></span>' +
            '<span>Games Coins Earned <b>+' + state.coinsEarned + '</b></span>' +
          '</div>' +
          '<div class="aqa-td-modal-btns">' +
            (isWin ? '<button type="button" class="aqa-gbtn primary" id="aqaTdEndlessBtn">Continue Endless Mode ∞</button>' : '') +
            '<button type="button" class="aqa-gbtn' + (isWin ? '' : ' primary') + '" id="aqaTdReplayBtn">Play Again</button>' +
          '</div>' +
        '</div>';
      var endBtn = elOverlay.querySelector('#aqaTdEndlessBtn');
      if (endBtn) endBtn.addEventListener('click', function () { startNextWave(); });
      var repBtn = elOverlay.querySelector('#aqaTdReplayBtn');
      if (repBtn) repBtn.addEventListener('click', function () { resetGame(); });
    }

    function spawnEnemy(spec) {
      var base = ENEMY_TYPES[spec.type];
      var hp = Math.round(base.hp * spec.scale);
      var pt = pointOnPath(0);
      enemies.push({
        id: nextEnemyId++,
        type: spec.type,
        name: base.name,
        isBoss: !!base.isBoss,
        color: base.color,
        rim: base.rim,
        radius: base.radius,
        maxHp: hp,
        hp: hp,
        baseSpeed: base.speed,
        reward: base.reward,
        armor: base.armor,
        shred: 0,
        slowPct: 0,
        slowT: 0,
        dist: 0,
        x: pt.x,
        y: pt.y,
        angle: pt.angle,
        hitFlash: 0
      });
    }

    function damageEnemy(e, rawDmg, srcTurret, isCrit) {
      if (e.hp <= 0) return;
      var effArmor = Math.max(0, e.armor - e.shred);
      var dmg = Math.max(2, Math.round(rawDmg * (1 - effArmor)));
      e.hp -= dmg;
      e.hitFlash = 0.14;
      if (isCrit) {
        addFloat(e.x, e.y - e.radius - 6, 'CRIT -' + dmg, '#4ade80');
      }
      if (e.hp <= 0) {
        state.gold += e.reward;
        state.kills++;
        state.score += e.reward * 10;
        if (srcTurret) srcTurret.kills++;
        sound.coin();
        addBurst(e.x, e.y, e.isBoss ? '#fde68a' : e.color, e.isBoss ? 34 : 12, e.isBoss ? 175 : 105);
        addFloat(e.x, e.y - 12, '+' + e.reward + 'g', '#f0b93a');
        if (e.isBoss) {
          addShake(9, 0.5);
          showBanner('CLOCK MONSTER DEFEATED!', '+' + e.reward + 'g Bounty Collected', '#4ade80');
        }
        elGold.textContent = state.gold + 'g';
        elKills.textContent = String(state.kills);
        renderTurretButtons();
        if (state.selectedPad >= 0) renderInspector();
      }
    }

    function stepSimulation(dt) {
      state.dashOffset = (state.dashOffset + dt * 42) % 32;
      state.pulseT += dt;
      if (state.bannerT > 0) state.bannerT = Math.max(0, state.bannerT - dt);
      if (state.shakeT > 0) {
        state.shakeT = Math.max(0, state.shakeT - dt);
        if (state.shakeT === 0) state.shakeAmt = 0;
      }

      var simDt = dt * state.speedMul;

      // Spawn queue
      if (state.status === 'wave') {
        if (state.waveQueue.length > 0) {
          state.spawnTimer -= simDt;
          if (state.spawnTimer <= 0) {
            var next = state.waveQueue.shift();
            spawnEnemy(next);
            state.spawnTimer = state.waveQueue.length ? state.waveQueue[0].delay : 0;
          }
        } else if (enemies.length === 0) {
          // Wave cleared!
          var waveBonus = 30 + state.wave * 8;
          state.gold += waveBonus;
          var gCoins = state.wave % 5 === 0 ? 45 : 15;
          var gXp = state.wave % 5 === 0 ? 60 : 22;
          state.coinsEarned += gCoins;
          Store.award(gCoins, gXp, { streak: true });
          sound.win();
          addFloat(LOGICAL_W * 0.5, 160, 'WAVE ' + state.wave + ' CLEARED! +' + waveBonus + 'g', '#4ade80');

          if (!state.endless && state.wave >= state.maxWaves) {
            state.status = 'victory';
            Store.award(75, 100, { streak: true });
            state.coinsEarned += 75;
            showEndOverlay(true);
          } else {
            state.status = 'between';
            state.betweenTimer = 5.5;
            showBanner('WAVE ' + state.wave + ' CLEARED', '+' + waveBonus + 'g Vault Bonus · +' + gCoins + ' Games Coins', '#4ade80');
          }
          syncHud();
        }
      } else if (state.status === 'between' && state.autoWave) {
        state.betweenTimer -= dt;
        if (state.betweenTimer <= 0) startNextWave();
      }

      // Move enemies
      var activeBoss = null;
      for (var i = enemies.length - 1; i >= 0; i--) {
        var e = enemies[i];
        if (e.hp <= 0) { enemies.splice(i, 1); continue; }
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - simDt);
        if (e.slowT > 0) {
          e.slowT -= simDt;
          if (e.slowT <= 0) e.slowPct = 0;
        }
        var spd = e.baseSpeed * (1 - e.slowPct);
        e.dist += spd * simDt;
        var pt = pointOnPath(e.dist);
        e.x = pt.x; e.y = pt.y; e.angle = pt.angle;

        if (e.isBoss) activeBoss = e;

        if (e.dist >= totalPathLen) {
          var dmgVault = e.isBoss ? 5 : (e.type === 'brute' ? 2 : 1);
          state.vaultHp = Math.max(0, state.vaultHp - dmgVault);
          enemies.splice(i, 1);
          sound.vault();
          addShake(8, 0.35);
          addBurst(WAYPOINTS[WAYPOINTS.length - 1].x, WAYPOINTS[WAYPOINTS.length - 1].y, '#fb7185', 18, 120);
          addFloat(WAYPOINTS[WAYPOINTS.length - 1].x - 24, WAYPOINTS[WAYPOINTS.length - 1].y - 26, '-' + dmgVault + ' VAULT HP', '#fb7185');
          elHp.textContent = state.vaultHp + ' / ' + state.maxVaultHp;
          if (state.vaultHp <= 0 && state.status !== 'gameover') {
            state.status = 'gameover';
            showEndOverlay(false);
            syncHud();
          }
        }
      }

      // Boss HP bar
      if (activeBoss) {
        elBossBar.classList.remove('hidden');
        elBossFill.style.width = Math.max(0, Math.round((activeBoss.hp / activeBoss.maxHp) * 100)) + '%';
        elBossHpTxt.textContent = Math.max(0, activeBoss.hp) + ' / ' + activeBoss.maxHp;
      } else {
        elBossBar.classList.add('hidden');
      }

      // Turret firing
      for (var p = 0; p < pads.length; p++) {
        var pad = pads[p];
        var t = pad.turret;
        if (!t) continue;
        if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - simDt * 5);
        t.cooldown -= simDt;
        if (t.cooldown > 0) continue;

        var st = turretStats(t);
        var def = TURRET_DEFS[t.type];

        if (def.aoe) {
          // Iron Condor Pulse — hit all enemies inside range
          var hitAny = false;
          for (var ei = 0; ei < enemies.length; ei++) {
            var en = enemies[ei];
            if (en.hp <= 0) continue;
            if (Math.hypot(en.x - pad.x, en.y - pad.y) <= st.range) {
              hitAny = true;
              en.slowPct = Math.max(en.slowPct, st.slow);
              en.slowT = Math.max(en.slowT, st.slowDur);
              damageEnemy(en, st.dmg, t, false);
            }
          }
          if (hitAny) {
            t.cooldown = 1 / st.fireRate;
            t.recoil = 1;
            sound.pulse();
            rings.push({ x: pad.x, y: pad.y, maxR: st.range, color: def.color, t: 0, dur: 0.42 });
          }
        } else {
          // Target enemy furthest along path within range
          var target = null;
          for (var ei2 = 0; ei2 < enemies.length; ei2++) {
            var en2 = enemies[ei2];
            if (en2.hp <= 0) continue;
            if (Math.hypot(en2.x - pad.x, en2.y - pad.y) <= st.range) {
              if (!target || en2.dist > target.dist) target = en2;
            }
          }
          if (!target) continue;

          t.angle = Math.atan2(target.y - pad.y, target.x - pad.x);
          t.cooldown = 1 / st.fireRate;
          t.recoil = 1;

          if (t.type === 'theta') {
            sound.laser();
            beams.push({ x1: pad.x, y1: pad.y, x2: target.x, y2: target.y, color: def.color, t: 0, dur: 0.14 });
            target.slowPct = Math.max(target.slowPct, st.slow);
            target.slowT = Math.max(target.slowT, st.slowDur);
            damageEnemy(target, st.dmg, t, false);
            addBurst(target.x, target.y, def.color, 4, 60);
          } else if (t.type === 'call') {
            sound.plasma();
            var isCrit = Math.random() < st.critProb;
            projectiles.push({
              kind: 'plasma', x: pad.x, y: pad.y, tx: target.x, ty: target.y, target: target,
              speed: 520, color: def.color, dmg: isCrit ? Math.round(st.dmg * st.critMul) : st.dmg,
              isCrit: isCrit, turret: t
            });
          } else if (t.type === 'put') {
            sound.mortar();
            projectiles.push({
              kind: 'mortar', sx: pad.x, sy: pad.y, x: pad.x, y: pad.y,
              tx: target.x, ty: target.y, t: 0, dur: 0.44,
              color: def.color, dmg: st.dmg, splash: st.splash, shred: st.shred, turret: t
            });
          }
        }
      }

      // Projectiles
      for (var pi = projectiles.length - 1; pi >= 0; pi--) {
        var pr = projectiles[pi];
        if (pr.kind === 'plasma') {
          if (pr.target && pr.target.hp > 0) { pr.tx = pr.target.x; pr.ty = pr.target.y; }
          var dx = pr.tx - pr.x, dy = pr.ty - pr.y;
          var d = Math.hypot(dx, dy);
          var step = pr.speed * simDt;
          if (d <= step + 8) {
            if (pr.target && pr.target.hp > 0) damageEnemy(pr.target, pr.dmg, pr.turret, pr.isCrit);
            addBurst(pr.tx, pr.ty, pr.color, pr.isCrit ? 12 : 6, 90);
            projectiles.splice(pi, 1);
          } else {
            pr.x += (dx / d) * step;
            pr.y += (dy / d) * step;
          }
        } else {
          pr.t += simDt / pr.dur;
          var p0 = Math.min(1, pr.t);
          pr.x = pr.sx + (pr.tx - pr.sx) * p0;
          pr.y = pr.sy + (pr.ty - pr.sy) * p0 - Math.sin(p0 * Math.PI) * 58;
          if (pr.t >= 1) {
            rings.push({ x: pr.tx, y: pr.ty, maxR: pr.splash, color: pr.color, t: 0, dur: 0.36 });
            addBurst(pr.tx, pr.ty, '#fb7185', 16, 130);
            addBurst(pr.tx, pr.ty, '#fde68a', 8, 95);
            addShake(4, 0.16);
            for (var ej = 0; ej < enemies.length; ej++) {
              var em = enemies[ej];
              if (em.hp > 0 && Math.hypot(em.x - pr.tx, em.y - pr.ty) <= pr.splash + em.radius) {
                em.shred = Math.min(0.32, em.shred + pr.shred);
                damageEnemy(em, pr.dmg, pr.turret, false);
              }
            }
            projectiles.splice(pi, 1);
          }
        }
      }

      // FX lifetimes
      for (var bi = beams.length - 1; bi >= 0; bi--) { beams[bi].t += simDt / beams[bi].dur; if (beams[bi].t >= 1) beams.splice(bi, 1); }
      for (var ri = rings.length - 1; ri >= 0; ri--) { rings[ri].t += simDt / rings[ri].dur; if (rings[ri].t >= 1) rings.splice(ri, 1); }
      for (var ki = particles.length - 1; ki >= 0; ki--) {
        var ptc = particles[ki];
        ptc.t += dt / ptc.dur;
        ptc.x += ptc.vx * dt; ptc.y += ptc.vy * dt;
        ptc.vx *= 0.94; ptc.vy *= 0.94;
        if (ptc.t >= 1) particles.splice(ki, 1);
      }
      for (var fi = floats.length - 1; fi >= 0; fi--) {
        var fl = floats[fi];
        fl.t += dt / fl.dur;
        fl.y += fl.vy * dt;
        if (fl.t >= 1) floats.splice(fi, 1);
      }
    }

    function draw() {
      ctx.save();
      if (state.shakeT > 0 && state.shakeAmt > 0) {
        ctx.translate((Math.random() - 0.5) * state.shakeAmt * 2, (Math.random() - 0.5) * state.shakeAmt * 2);
      }

      // 1. Trading-floor obsidian background
      var bg = ctx.createLinearGradient(0, 0, LOGICAL_W, LOGICAL_H);
      bg.addColorStop(0, '#070c18');
      bg.addColorStop(0.5, '#0b1224');
      bg.addColorStop(1, '#060a14');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Subtle tactical grid
      ctx.strokeStyle = 'rgba(240,185,58,0.06)';
      ctx.lineWidth = 1;
      for (var gx = 0; gx <= LOGICAL_W; gx += 48) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, LOGICAL_H); ctx.stroke();
      }
      for (var gy = 0; gy <= LOGICAL_H; gy += 48) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(LOGICAL_W, gy); ctx.stroke();
      }

      // Decorative candlestick silhouette watermark
      ctx.fillStyle = 'rgba(74,222,128,0.04)';
      for (var c = 0; c < 18; c++) {
        var ch = 26 + ((c * 37) % 70);
        ctx.fillRect(28 + c * 52, LOGICAL_H - ch - 18, 12, ch);
      }

      // 2. Winding candlestick market road
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Outer glow
      ctx.strokeStyle = 'rgba(240,185,58,0.16)';
      ctx.lineWidth = 46;
      ctx.beginPath();
      WAYPOINTS.forEach(function (w, idx) { if (idx === 0) ctx.moveTo(w.x, w.y); else ctx.lineTo(w.x, w.y); });
      ctx.stroke();
      // Road bed
      ctx.strokeStyle = '#111c33';
      ctx.lineWidth = 36;
      ctx.stroke();
      // Road border
      ctx.strokeStyle = 'rgba(240,185,58,0.34)';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Animated directional gold flow dashes
      ctx.strokeStyle = 'rgba(240,185,58,0.45)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([12, 20]);
      ctx.lineDashOffset = -state.dashOffset;
      ctx.stroke();
      ctx.restore();

      // 3. MARKET OPEN Portal (left) & PORTFOLIO VAULT (right)
      var openPt = WAYPOINTS[0];
      var vaultPt = WAYPOINTS[WAYPOINTS.length - 1];
      ctx.save();
      // Portal
      var pGrad = ctx.createRadialGradient(openPt.x, openPt.y, 4, openPt.x, openPt.y, 32);
      pGrad.addColorStop(0, '#4ade80');
      pGrad.addColorStop(0.5, 'rgba(74,222,128,0.35)');
      pGrad.addColorStop(1, 'rgba(74,222,128,0)');
      ctx.fillStyle = pGrad;
      ctx.beginPath(); ctx.arc(openPt.x, openPt.y, 32, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#dcfce7';
      ctx.font = '700 10px system-ui,sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('MARKET OPEN', 14, openPt.y - 34);

      // Vault
      var hpFrac = state.vaultHp / state.maxVaultHp;
      var vColor = hpFrac > 0.5 ? '#f0b93a' : (hpFrac > 0.25 ? '#f59e0b' : '#fb7185');
      var vGrad = ctx.createRadialGradient(vaultPt.x, vaultPt.y, 6, vaultPt.x, vaultPt.y, 38);
      vGrad.addColorStop(0, vColor);
      vGrad.addColorStop(0.6, 'rgba(240,185,58,0.22)');
      vGrad.addColorStop(1, 'rgba(240,185,58,0)');
      ctx.fillStyle = vGrad;
      ctx.beginPath(); ctx.arc(vaultPt.x, vaultPt.y, 38, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = vColor;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(vaultPt.x, vaultPt.y, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.font = '800 12px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.vaultHp + ' HP', vaultPt.x, vaultPt.y + 4);
      ctx.font = '700 10px system-ui,sans-serif';
      ctx.fillStyle = vColor;
      ctx.fillText('PORTFOLIO VAULT', vaultPt.x - 10, vaultPt.y - 32);
      ctx.restore();

      // 4. Range preview for selected or hovered pad
      var rangePadIdx = state.selectedPad >= 0 ? state.selectedPad : state.hoverPad;
      if (rangePadIdx >= 0 && pads[rangePadIdx]) {
        var rPad = pads[rangePadIdx];
        var rRange = rPad.turret ? turretStats(rPad.turret).range : TURRET_DEFS[state.selectedBuild].range;
        var rColor = rPad.turret ? TURRET_DEFS[rPad.turret.type].color : TURRET_DEFS[state.selectedBuild].color;
        ctx.save();
        ctx.fillStyle = rColor + '16';
        ctx.strokeStyle = rColor + '88';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.arc(rPad.x, rPad.y, rRange, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      // 5. Buildable pads & placed turrets
      for (var pi = 0; pi < pads.length; pi++) {
        var pad = pads[pi];
        var isSel = pi === state.selectedPad;
        var isHov = pi === state.hoverPad;
        ctx.save();
        ctx.translate(pad.x, pad.y);

        // Octagonal pad base
        var pulse = pad.turret ? 0 : Math.sin(state.pulseT * 3.4 + pi * 0.6) * 0.16;
        ctx.fillStyle = pad.turret ? '#141e33' : (isHov ? 'rgba(240,185,58,0.22)' : 'rgba(240,185,58,' + (0.09 + pulse * 0.25) + ')');
        ctx.strokeStyle = isSel ? '#fde68a' : (pad.turret ? 'rgba(240,185,58,0.45)' : 'rgba(240,185,58,' + (0.42 + pulse) + ')');
        ctx.lineWidth = isSel ? 2.8 : 1.8;
        ctx.beginPath();
        for (var k = 0; k < 8; k++) {
          var ang = (Math.PI / 8) + (k * Math.PI / 4);
          var rx = Math.cos(ang) * 21, ry = Math.sin(ang) * 21;
          if (k === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();

        if (!pad.turret) {
          // Subtle '+' build reticle
          ctx.strokeStyle = 'rgba(240,185,58,0.65)';
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.moveTo(0, -6); ctx.lineTo(0, 6); ctx.stroke();
        } else {
          var t = pad.turret;
          var def = TURRET_DEFS[t.type];
          // Glow core
          ctx.fillStyle = def.glow;
          ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();

          // Turret barrel / emitter
          ctx.save();
          ctx.rotate(t.angle);
          var rec = t.recoil * 3.5;
          if (t.type === 'theta') {
            ctx.fillStyle = def.color;
            ctx.fillRect(-5 - rec, -4, 21, 8);
            ctx.fillStyle = '#fffbeb';
            ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
          } else if (t.type === 'call') {
            ctx.fillStyle = '#14532d';
            ctx.fillRect(-7 - rec, -6, 24, 12);
            ctx.fillStyle = def.color;
            ctx.fillRect(-2 - rec, -3, 21, 6);
          } else if (t.type === 'condor') {
            ctx.strokeStyle = def.color;
            ctx.lineWidth = 2.6;
            ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = '#e0f2fe';
            ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
          } else {
            ctx.fillStyle = '#4c0519';
            ctx.fillRect(-8 - rec, -8, 22, 16);
            ctx.fillStyle = def.color;
            ctx.fillRect(0 - rec, -5, 16, 10);
          }
          ctx.restore();

          // Level stars/pips
          for (var lv = 0; lv < t.level; lv++) {
            ctx.fillStyle = '#fde68a';
            ctx.beginPath();
            ctx.arc(-8 + lv * 8, 15, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // 6. AOE Shockwave Rings
      for (var ri = 0; ri < rings.length; ri++) {
        var rg = rings[ri];
        var rad = rg.maxR * (0.2 + rg.t * 0.8);
        ctx.save();
        ctx.globalAlpha = 1 - rg.t;
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 3.5 * (1 - rg.t * 0.6);
        ctx.beginPath(); ctx.arc(rg.x, rg.y, rad, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // 7. Enemies
      for (var ei = 0; ei < enemies.length; ei++) {
        var e = enemies[ei];
        ctx.save();
        ctx.translate(e.x, e.y);

        // Slowed aura
        if (e.slowT > 0) {
          ctx.strokeStyle = 'rgba(56,189,248,0.75)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, e.radius + 5, 0, Math.PI * 2); ctx.stroke();
        }

        if (e.isBoss) {
          // Clock Monster portrait inside glowing boss ring
          ctx.save();
          ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
          if (bossImg.complete && bossImg.naturalWidth > 0) {
            ctx.drawImage(bossImg, -e.radius, -e.radius, e.radius * 2, e.radius * 2);
          } else {
            ctx.fillStyle = e.color; ctx.fillRect(-e.radius, -e.radius, e.radius * 2, e.radius * 2);
          }
          ctx.restore();
          ctx.strokeStyle = e.hitFlash > 0 ? '#ffffff' : '#fde68a';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.stroke();
        } else if (e.type === 'candle') {
          // Red candlestick body + wick
          ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, 16); ctx.stroke();
          ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.color;
          ctx.fillRect(-7, -10, 14, 20);
          ctx.strokeStyle = e.rim; ctx.lineWidth = 1.4; ctx.strokeRect(-7, -10, 14, 20);
        } else if (e.type === 'spike') {
          // Jagged IV spike diamond
          ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.color;
          ctx.beginPath();
          ctx.moveTo(0, -13); ctx.lineTo(12, 0); ctx.lineTo(0, 13); ctx.lineTo(-12, 0);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = e.rim; ctx.lineWidth = 1.6; ctx.stroke();
        } else {
          // Armored Margin Call Brute hexagon
          ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.color;
          ctx.beginPath();
          for (var h = 0; h < 6; h++) {
            var ha = h * Math.PI / 3;
            var hx = Math.cos(ha) * e.radius, hy = Math.sin(ha) * e.radius;
            if (h === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
          }
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = e.rim; ctx.lineWidth = 2.2; ctx.stroke();
        }

        // HP Bar
        var bw = e.isBoss ? 48 : 28;
        var by = -e.radius - 10;
        ctx.fillStyle = 'rgba(2,6,23,0.85)';
        ctx.fillRect(-bw / 2, by, bw, 5);
        var frac = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = frac > 0.5 ? '#4ade80' : (frac > 0.25 ? '#f59e0b' : '#ef4444');
        ctx.fillRect(-bw / 2, by, bw * frac, 5);
        ctx.restore();
      }

      // 8. Laser beams
      for (var bi = 0; bi < beams.length; bi++) {
        var bm = beams[bi];
        ctx.save();
        ctx.globalAlpha = 1 - bm.t;
        ctx.strokeStyle = bm.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
        ctx.strokeStyle = '#fffbeb';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }

      // 9. Projectiles
      for (var pj = 0; pj < projectiles.length; pj++) {
        var pr = projectiles[pj];
        ctx.save();
        ctx.fillStyle = pr.color;
        ctx.shadowColor = pr.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.kind === 'mortar' ? 6.5 : 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 10. Particles & Floating Text
      for (var ki = 0; ki < particles.length; ki++) {
        var pt = particles[ki];
        ctx.save();
        ctx.globalAlpha = 1 - pt.t;
        ctx.fillStyle = pt.color;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * (1 - pt.t * 0.5), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      for (var fi = 0; fi < floats.length; fi++) {
        var fl = floats[fi];
        ctx.save();
        ctx.globalAlpha = 1 - fl.t;
        ctx.font = '800 13px system-ui,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#020617';
        ctx.fillText(fl.text, fl.x + 1, fl.y + 1);
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fl.x, fl.y);
        ctx.restore();
      }

      // 11. Wave Banner
      if (state.bannerT > 0) {
        var alpha = Math.min(1, state.bannerT * 1.6);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(7,12,24,0.86)';
        ctx.strokeStyle = state.bannerColor;
        ctx.lineWidth = 2;
        var bw2 = 380, bh2 = 58, bx2 = (LOGICAL_W - bw2) / 2, by2 = 20;
        ctx.beginPath();
        ctx.roundRect(bx2, by2, bw2, bh2, 12);
        ctx.fill(); ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = state.bannerColor;
        ctx.font = '900 18px system-ui,sans-serif';
        ctx.fillText(state.bannerText, LOGICAL_W / 2, by2 + 25);
        if (state.bannerSub) {
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '600 12px system-ui,sans-serif';
          ctx.fillText(state.bannerSub, LOGICAL_W / 2, by2 + 45);
        }
        ctx.restore();
      }

      ctx.restore();
    }

    // Pointer mapping (crisp for both desktop mouse and phone touch)
    function toLogical(ev) {
      var r = canvas.getBoundingClientRect();
      return {
        x: ((ev.clientX - r.left) / Math.max(1, r.width)) * LOGICAL_W,
        y: ((ev.clientY - r.top) / Math.max(1, r.height)) * LOGICAL_H
      };
    }

    function findPadAt(lx, ly) {
      var best = -1, bestD = 32;
      for (var i = 0; i < pads.length; i++) {
        var d = Math.hypot(pads[i].x - lx, pads[i].y - ly);
        if (d < bestD) { bestD = d; best = i; }
      }
      return best;
    }

    function onPointerDown(ev) {
      if (state.status === 'gameover') return;
      var pt = toLogical(ev);
      var idx = findPadAt(pt.x, pt.y);
      if (idx < 0) {
        if (state.selectedPad >= 0) { state.selectedPad = -1; syncHud(); }
        return;
      }
      if (pads[idx].turret) {
        state.selectedPad = idx;
        SFX.play('click');
        syncHud();
      } else {
        placeTurretOnPad(idx, state.selectedBuild);
      }
    }

    function onPointerMove(ev) {
      var pt = toLogical(ev);
      state.hoverPad = findPadAt(pt.x, pt.y);
      canvas.style.cursor = state.hoverPad >= 0 ? 'pointer' : 'default';
    }

    function onKeyDown(ev) {
      if (!document.body.contains(canvas)) return;
      if (ev.key >= '1' && ev.key <= '4') {
        state.selectedBuild = TURRET_ORDER[Number(ev.key) - 1];
        state.selectedPad = -1;
        syncHud();
      } else if (ev.code === 'Space') {
        ev.preventDefault();
        if (state.status === 'ready' || state.status === 'between') startNextWave();
      }
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('keydown', onKeyDown);

    elWaveBtn.addEventListener('click', startNextWave);
    elSpeedBtn.addEventListener('click', function () {
      state.speedMul = state.speedMul === 1 ? 2 : 1;
      SFX.play('click');
      syncHud();
    });
    elAutoBtn.addEventListener('click', function () {
      state.autoWave = !state.autoWave;
      SFX.play('click');
      syncHud();
    });
    elResetBtn.addEventListener('click', function () { SFX.play('click'); resetGame(); });

    function resizeCanvas() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var tw = Math.round(LOGICAL_W * dpr);
      var th = Math.round(LOGICAL_H * dpr);
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    var rafId = 0, lastTs = 0, destroyed = false;
    function frame(ts) {
      if (destroyed) return;
      if (document.hidden) { lastTs = ts; rafId = requestAnimationFrame(frame); return; }
      var dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
      lastTs = ts;
      stepSimulation(dt);
      draw();
      rafId = requestAnimationFrame(frame);
    }

    // Safe read-only QA hook
    canvas.__tdDebug = {
      getState: function () {
        return {
          gold: state.gold,
          vaultHp: state.vaultHp,
          wave: state.wave,
          kills: state.kills,
          status: state.status,
          turrets: pads.filter(function (p) { return !!p.turret; }).map(function (p) {
            return { pad: p.id, type: p.turret.type, level: p.turret.level };
          }),
          enemies: enemies.length,
          pads: PAD_COORDS.length
        };
      },
      getPadClientPoint: function (idx) {
        var r = canvas.getBoundingClientRect();
        var p = pads[idx];
        return p ? { x: r.left + (p.x / LOGICAL_W) * r.width, y: r.top + (p.y / LOGICAL_H) * r.height } : null;
      }
    };

    var onResize = function () { resizeCanvas(); };
    window.addEventListener('resize', onResize);
    resizeCanvas();
    resetGame();
    rafId = requestAnimationFrame(frame);

    return {
      destroy: function () {
        destroyed = true;
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', onResize);
        window.removeEventListener('keydown', onKeyDown);
      }
    };
  };
})();
