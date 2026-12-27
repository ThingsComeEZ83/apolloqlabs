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
    candle: { name: 'Red Candle Creep', color: '#ff3b5c', rim: '#ffffff', hp: 62,  speed: 68,  reward: 14, radius: 19, armor: 0 },
    spike:  { name: 'IV Spike Sprinter', color: '#fbbf24', rim: '#fef08a', hp: 46,  speed: 112, reward: 16, radius: 17, armor: 0 },
    brute:  { name: 'Margin Call Brute', color: '#d946ef', rim: '#fae8ff', hp: 195, speed: 46,  reward: 28, radius: 24, armor: 0.28 },
    boss:   { name: 'Clock Monster',     color: '#fb7185', rim: '#fef08a', hp: 920, speed: 38,  reward: 120, radius: 33, armor: 0.34, isBoss: true }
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
    function play(k) {
      var s = window.AQGamesSFX || SFX;
      if (s && s.play) s.play(k);
    }
    return {
      laser:     function () { play('laser'); },
      plasma:    function () { play('shoot'); },
      pulse:     function () { play('cryo'); },
      mortar:    function () { play('mortar'); },
      explosion: function () { play('explosion'); },
      hit:       function () { play('hit'); },
      crit:      function () { play('crit'); },
      coin:      function () { play('coin'); },
      build:     function () { play('place'); },
      upgrade:   function () { play('upgrade'); },
      sell:      function () { play('sell'); },
      wave:      function () { play('waveStart'); },
      waveClear: function () { play('waveClear'); },
      boss:      function () { play('explosion'); play('waveStart'); },
      vault:     function () { play('explosion'); },
      win:       function () { play('win'); },
      lose:      function () { play('lose'); }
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
      bestScore: (function () { try { return parseInt(localStorage.getItem('aq.thetatd.best.v1') || '0', 10) || 0; } catch (_) { return 0; } })(),
      comboCount: 0,
      comboT: 0,
      maxCombo: 0,
      empCd: 0,
      empMaxCd: 18,
      empFlashT: 0,
      coinsEarned: 0,
      speedMul: 1,
      paused: false,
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
      hitStopT: 0,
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
            '<div class="aqa-td-stat score"><span>Score</span><b id="aqaTdScore">0</b></div>' +
            '<div class="aqa-td-stat best"><span>Best</span><b id="aqaTdBest">0</b></div>' +
            '<div class="aqa-td-stat combo hidden" id="aqaTdComboStat"><span>Combo</span><b id="aqaTdCombo">x1.0</b></div>' +
          '</div>' +
          '<div class="aqa-td-controls">' +
            '<button type="button" class="aqa-gbtn sm primary" id="aqaTdWaveBtn">Start Wave 1</button>' +
            '<button type="button" class="aqa-gbtn sm gold" id="aqaTdEmpBtn" title="Market Halt EMP [Q]: Freeze & shock all enemies">⚡ EMP [Q]</button>' +
            '<button type="button" class="aqa-gbtn sm" id="aqaTdSpeedBtn">1×</button>' +
            '<button type="button" class="aqa-gbtn sm" id="aqaTdPauseBtn">Pause</button>' +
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
    var elScore = mount.querySelector('#aqaTdScore');
    var elBest = mount.querySelector('#aqaTdBest');
    var elComboStat = mount.querySelector('#aqaTdComboStat');
    var elCombo = mount.querySelector('#aqaTdCombo');
    var elEmpBtn = mount.querySelector('#aqaTdEmpBtn');
    var elWaveBtn = mount.querySelector('#aqaTdWaveBtn');
    var elSpeedBtn = mount.querySelector('#aqaTdSpeedBtn');
    var elPauseBtn = mount.querySelector('#aqaTdPauseBtn');
    var elAutoBtn = mount.querySelector('#aqaTdAutoBtn');
    var elResetBtn = mount.querySelector('#aqaTdResetBtn');
    var elBossBar = mount.querySelector('#aqaTdBossBar');
    var elBossFill = mount.querySelector('#aqaTdBossFill');
    var elBossHpTxt = mount.querySelector('#aqaTdBossHpTxt');
    var elTurretList = mount.querySelector('#aqaTdTurretList');
    var elInspect = mount.querySelector('#aqaTdInspect');
    var elOverlay = mount.querySelector('#aqaTdOverlay');

    function persistScore() {
      if (state.score > state.bestScore) {
        state.bestScore = state.score;
        try { localStorage.setItem('aq.thetatd.best.v1', String(state.bestScore)); } catch (_) {}
      }
      if (Store && Store.recordGameScore) {
        Store.recordGameScore('thetatd', state.score, { stage: state.wave, streak: state.maxCombo });
      }
    }

    function triggerEmp() {
      if (state.status !== 'wave' || state.paused || state.empCd > 0 || enemies.length === 0) return;
      state.empCd = state.empMaxCd;
      state.empFlashT = 0.55;
      state.hitStopT = 0.04;
      addShake(9, 0.38);
      if (SFX && SFX.play) { SFX.play('explosion'); SFX.play('cryo'); }
      showBanner('MARKET HALT EMP!', 'All Threats Frozen · Shockwave Engaged', '#38bdf8');
      rings.push({ x: LOGICAL_W * 0.5, y: LOGICAL_H * 0.5, maxR: 540, color: '#38bdf8', t: 0, dur: 0.65 });
      rings.push({ x: LOGICAL_W * 0.5, y: LOGICAL_H * 0.5, maxR: 420, color: '#f0b93a', t: 0, dur: 0.5 });
      var empDmg = 34 + state.wave * 11;
      for (var i = 0; i < enemies.length; i++) {
        var e = enemies[i];
        if (e.hp <= 0) continue;
        e.slowPct = 0.88;
        e.slowT = Math.max(e.slowT, 2.8);
        addBurst(e.x, e.y, '#38bdf8', 10, 120);
        damageEnemy(e, empDmg, null, false);
      }
      syncHud();
    }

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
      if (elScore) elScore.textContent = state.score.toLocaleString('en-US');
      if (elBest) elBest.textContent = Math.max(state.bestScore, state.score).toLocaleString('en-US');
      if (elComboStat && elCombo) {
        var mult = Math.min(2.5, 1 + Math.max(0, state.comboCount - 1) * 0.15);
        elComboStat.classList.toggle('hidden', state.comboCount < 2);
        elCombo.textContent = 'x' + mult.toFixed(1) + ' (' + state.comboCount + ')';
      }
      if (elEmpBtn) {
        if (state.empCd > 0) {
          elEmpBtn.textContent = '⚡ EMP ' + Math.ceil(state.empCd) + 's';
          elEmpBtn.disabled = true;
        } else {
          elEmpBtn.textContent = '⚡ EMP [Q]';
          elEmpBtn.disabled = state.status !== 'wave' || enemies.length === 0;
        }
      }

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
      elPauseBtn.textContent = state.paused ? 'Resume' : 'Pause';
      elPauseBtn.classList.toggle('primary', state.paused);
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
          '<div class="aqa-td-tmode">' +
            '<span>Target:</span>' +
            ['first', 'strong', 'close'].map(function (m) {
              var lbl = m === 'first' ? 'First' : (m === 'strong' ? 'Strong' : 'Close');
              return '<button type="button" class="aqa-gbtn sm' + ((t.targetMode || 'first') === m ? ' primary' : '') + '" data-tmode="' + m + '">' + lbl + '</button>';
            }).join('') +
          '</div>' +
          '<div class="aqa-td-ins-acts">' +
            (maxed
              ? '<button type="button" class="aqa-gbtn sm" disabled>MAX LEVEL</button>'
              : '<button type="button" class="aqa-gbtn sm primary" id="aqaTdUpBtn"' + (state.gold < uCost ? ' disabled' : '') + '>Upgrade L' + (t.level + 1) + ' (' + uCost + 'g)</button>') +
            '<button type="button" class="aqa-gbtn sm danger" id="aqaTdSellBtn">Sell (+' + sVal + 'g)</button>' +
          '</div>';

        elInspect.querySelectorAll('[data-tmode]').forEach(function (mb) {
          mb.addEventListener('click', function () {
            t.targetMode = mb.getAttribute('data-tmode');
            SFX.play('click');
            renderInspector();
          });
        });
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
        recoil: 0,
        targetMode: 'first'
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
      state.comboCount = 0;
      state.comboT = 0;
      state.maxCombo = 0;
      state.empCd = 0;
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
        hitFlash: 0,
        burnT: 0
      });
    }

    function damageEnemy(e, rawDmg, srcTurret, isCrit) {
      if (e.hp <= 0) return;
      var effArmor = Math.max(0, e.armor - e.shred);
      var dmg = Math.max(2, Math.round(rawDmg * (1 - effArmor)));
      e.hp -= dmg;
      e.hitFlash = 0.14;
      if (isCrit) {
        sound.crit();
        addFloat(e.x, e.y - e.radius - 10, 'CRIT -' + dmg + '!', '#4ade80');
        rings.push({ x: e.x, y: e.y, maxR: 34, color: '#4ade80', t: 0, dur: 0.28 });
      } else if (dmg >= 16 || e.isBoss) {
        addFloat(e.x + (Math.random() - 0.5) * 14, e.y - e.radius - 6, '-' + dmg, '#ffffff');
      }
      if (e.hp <= 0) {
        state.comboCount = state.comboT > 0 ? state.comboCount + 1 : 1;
        state.comboT = 2.6;
        if (state.comboCount > state.maxCombo) state.maxCombo = state.comboCount;
        var comboMult = Math.min(2.5, 1 + Math.max(0, state.comboCount - 1) * 0.15);
        var bonusGold = state.comboCount >= 5 ? Math.max(2, Math.round(e.reward * 0.25)) : 0;
        state.gold += e.reward + bonusGold;
        state.kills++;
        state.score += Math.round(e.reward * 12 * comboMult);
        persistScore();
        if (state.comboCount >= 3 && SFX && SFX.playCombo) SFX.playCombo(Math.min(8, state.comboCount));
        if (srcTurret) srcTurret.kills++;
        sound.coin();
        if (e.isBoss) sound.explosion();
        addBurst(e.x, e.y, e.isBoss ? '#fde68a' : e.color, e.isBoss ? 48 : 18, e.isBoss ? 220 : 135);
        addBurst(e.x, e.y, '#ffffff', e.isBoss ? 16 : 6, 95);
        rings.push({ x: e.x, y: e.y, maxR: e.isBoss ? 92 : 36, color: e.isBoss ? '#fef08a' : e.color, t: 0, dur: e.isBoss ? 0.52 : 0.30 });
        addFloat(e.x, e.y - 14, '+' + e.reward + 'g', '#fde047');
        if (e.isBoss) {
          state.hitStopT = 0.042;
          addShake(11, 0.55);
          showBanner('CLOCK MONSTER DEFEATED!', '+' + e.reward + 'g Bounty Collected', '#4ade80');
        }
        elGold.textContent = state.gold + 'g';
        elKills.textContent = String(state.kills);
        if (elScore) elScore.textContent = state.score.toLocaleString('en-US');
        if (elBest) elBest.textContent = Math.max(state.bestScore, state.score).toLocaleString('en-US');
        if (elComboStat && elCombo) {
          elComboStat.classList.toggle('hidden', state.comboCount < 2);
          elCombo.textContent = 'x' + comboMult.toFixed(1) + ' (' + state.comboCount + ')';
        }
        renderTurretButtons();
        if (state.selectedPad >= 0) renderInspector();
      }
    }

    var ambMotes = [];
    for (var am = 0; am < 28; am++) ambMotes.push({ x: Math.random() * LOGICAL_W, y: Math.random() * LOGICAL_H, r: 0.9 + Math.random() * 1.6, vy: -8 - Math.random() * 14, a: 0.14 + Math.random() * 0.25 });

    function stepSimulation(dt) {
      if (state.paused) return;
      if (state.hitStopT > 0) {
        state.hitStopT = Math.max(0, state.hitStopT - dt);
        if (state.shakeT > 0) state.shakeT = Math.max(0, state.shakeT - dt);
        return;
      }
      state.dashOffset = (state.dashOffset + dt * 56) % 44;
      state.pulseT += dt;
      for (var mi = 0; mi < ambMotes.length; mi++) {
        var m = ambMotes[mi];
        m.y += m.vy * dt;
        if (m.y < -6) { m.y = LOGICAL_H + 6; m.x = Math.random() * LOGICAL_W; }
      }
      if (state.bannerT > 0) state.bannerT = Math.max(0, state.bannerT - dt);
      if (state.shakeT > 0) {
        state.shakeT = Math.max(0, state.shakeT - dt);
        if (state.shakeT === 0) state.shakeAmt = 0;
      }

      var simDt = dt * state.speedMul;
      if (state.comboT > 0) {
        state.comboT = Math.max(0, state.comboT - simDt);
        if (state.comboT === 0 && state.comboCount > 0) {
          state.comboCount = 0;
          if (elComboStat) elComboStat.classList.add('hidden');
        }
      }
      if (state.empCd > 0) {
        state.empCd = Math.max(0, state.empCd - simDt);
        if (elEmpBtn) {
          if (state.empCd > 0) { elEmpBtn.textContent = '⚡ EMP ' + Math.ceil(state.empCd) + 's'; elEmpBtn.disabled = true; }
          else { elEmpBtn.textContent = '⚡ EMP [Q]'; elEmpBtn.disabled = state.status !== 'wave' || enemies.length === 0; }
        }
      }
      if (state.empFlashT > 0) state.empFlashT = Math.max(0, state.empFlashT - dt);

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
          sound.waveClear();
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
        if (e.burnT > 0) {
          e.burnT = Math.max(0, e.burnT - simDt);
          if (Math.random() < simDt * 9) particles.push({ x: e.x + (Math.random() - 0.5) * e.radius, y: e.y + (Math.random() - 0.5) * e.radius, vx: (Math.random() - 0.5) * 24, vy: -30 - Math.random() * 30, color: '#f5c65c', r: 2.1, t: 0, dur: 0.32 });
        }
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
          state.hitStopT = 0.032;
          addShake(9, 0.38);
          addBurst(WAYPOINTS[WAYPOINTS.length - 1].x, WAYPOINTS[WAYPOINTS.length - 1].y, '#fb7185', 18, 120);
          addFloat(WAYPOINTS[WAYPOINTS.length - 1].x - 24, WAYPOINTS[WAYPOINTS.length - 1].y - 26, '-' + dmgVault + ' VAULT HP', '#fb7185');
          elHp.textContent = state.vaultHp + ' / ' + state.maxVaultHp;
          if (state.vaultHp <= 0 && state.status !== 'gameover') {
            state.status = 'gameover';
            sound.lose();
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
        if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - simDt * 5.2);
        if (t.muzzle > 0) t.muzzle = Math.max(0, t.muzzle - simDt * 8.5);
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
          // Target enemy using turret priority (first | strong | close)
          var target = null, bestMetric = -Infinity;
          var tMode = t.targetMode || 'first';
          for (var ei2 = 0; ei2 < enemies.length; ei2++) {
            var en2 = enemies[ei2];
            if (en2.hp <= 0) continue;
            var distToPad = Math.hypot(en2.x - pad.x, en2.y - pad.y);
            if (distToPad <= st.range) {
              var metric = tMode === 'strong' ? (en2.hp * 10 + (en2.isBoss ? 1e6 : 0)) : (tMode === 'close' ? -distToPad : en2.dist);
              if (metric > bestMetric) { bestMetric = metric; target = en2; }
            }
          }
          if (!target) continue;

          t.angle = Math.atan2(target.y - pad.y, target.x - pad.x);
          t.cooldown = 1 / st.fireRate;
          t.recoil = 1;
          t.muzzle = 1;

          if (t.type === 'theta') {
            sound.laser();
            beams.push({ x1: pad.x, y1: pad.y, x2: target.x, y2: target.y, color: def.color, t: 0, dur: 0.14 });
            target.slowPct = Math.max(target.slowPct, st.slow);
            target.slowT = Math.max(target.slowT, st.slowDur);
            target.burnT = Math.max(target.burnT || 0, 1.35);
            damageEnemy(target, st.dmg, t, false);
            addBurst(target.x, target.y, def.color, 4, 60);
          } else if (t.type === 'call') {
            sound.plasma();
            var isCrit = Math.random() < st.critProb;
            projectiles.push({
              kind: 'plasma', x: pad.x + Math.cos(t.angle) * 18, y: pad.y + Math.sin(t.angle) * 18, tx: target.x, ty: target.y, target: target,
              speed: 560, color: def.color, dmg: isCrit ? Math.round(st.dmg * st.critMul) : st.dmg,
              isCrit: isCrit, turret: t, trail: []
            });
          } else if (t.type === 'put') {
            sound.mortar();
            projectiles.push({
              kind: 'mortar', sx: pad.x + Math.cos(t.angle) * 14, sy: pad.y + Math.sin(t.angle) * 14, x: pad.x, y: pad.y,
              tx: target.x, ty: target.y, t: 0, dur: 0.44,
              color: def.color, dmg: st.dmg, splash: st.splash, shred: st.shred, turret: t, trail: []
            });
          }
        }
      }

      // Projectiles
      for (var pi = projectiles.length - 1; pi >= 0; pi--) {
        var pr = projectiles[pi];
        if (pr.trail) {
          pr.trail.push({ x: pr.x, y: pr.y });
          if (pr.trail.length > 7) pr.trail.shift();
        }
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
            sound.explosion();
            rings.push({ x: pr.tx, y: pr.ty, maxR: pr.splash * 1.15, color: '#fb7185', t: 0, dur: 0.42 });
            rings.push({ x: pr.tx, y: pr.ty, maxR: pr.splash * 0.72, color: '#fef08a', t: 0, dur: 0.32 });
            addBurst(pr.tx, pr.ty, '#fb7185', 22, 165);
            addBurst(pr.tx, pr.ty, '#fde68a', 14, 125);
            addBurst(pr.tx, pr.ty, 'rgba(148,163,184,0.65)', 10, 80);
            state.hitStopT = 0.025;
            addShake(6, 0.22);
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

    function drawHex(cx, cy, r) {
      ctx.beginPath();
      for (var k = 0; k < 6; k++) {
        var a = (Math.PI / 3) * k - Math.PI / 6;
        var hx = cx + Math.cos(a) * r, hy = cy + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
    }

    function drawOct(cx, cy, r) {
      ctx.beginPath();
      for (var k = 0; k < 8; k++) {
        var a = (Math.PI / 4) * k + Math.PI / 8;
        var ox = cx + Math.cos(a) * r, oy = cy + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(ox, oy); else ctx.lineTo(ox, oy);
      }
      ctx.closePath();
    }

    function draw() {
      ctx.save();
      if (state.shakeT > 0 && state.shakeAmt > 0) {
        ctx.translate((Math.random() - 0.5) * state.shakeAmt * 2, (Math.random() - 0.5) * state.shakeAmt * 2);
      }

      // 1. Layered Obsidian-Navy Trading-Floor Battlefield
      var bg = ctx.createLinearGradient(0, 0, LOGICAL_W, LOGICAL_H);
      bg.addColorStop(0, '#040814');
      bg.addColorStop(0.5, '#091124');
      bg.addColorStop(1, '#050a18');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Ambient gold zenith & cyan floor glows
      var gZen = ctx.createRadialGradient(LOGICAL_W * 0.5, -40, 20, LOGICAL_W * 0.5, 120, 520);
      gZen.addColorStop(0, 'rgba(240, 185, 58, 0.11)');
      gZen.addColorStop(1, 'rgba(240, 185, 58, 0)');
      ctx.fillStyle = gZen;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      var gFloor = ctx.createRadialGradient(LOGICAL_W * 0.85, LOGICAL_H * 0.85, 10, LOGICAL_W * 0.85, LOGICAL_H * 0.85, 360);
      gFloor.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
      gFloor.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = gFloor;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Dual-resolution tactical depth grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.035)';
      ctx.lineWidth = 1;
      for (var mx = 0; mx <= LOGICAL_W; mx += 24) {
        ctx.beginPath(); ctx.moveTo(mx + 0.5, 0); ctx.lineTo(mx + 0.5, LOGICAL_H); ctx.stroke();
      }
      for (var my = 0; my <= LOGICAL_H; my += 24) {
        ctx.beginPath(); ctx.moveTo(0, my + 0.5); ctx.lineTo(LOGICAL_W, my + 0.5); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(240, 185, 58, 0.08)';
      for (var gx = 0; gx <= LOGICAL_W; gx += 96) {
        ctx.beginPath(); ctx.moveTo(gx + 0.5, 0); ctx.lineTo(gx + 0.5, LOGICAL_H); ctx.stroke();
      }
      for (var gy = 0; gy <= LOGICAL_H; gy += 96) {
        ctx.beginPath(); ctx.moveTo(0, gy + 0.5); ctx.lineTo(LOGICAL_W, gy + 0.5); ctx.stroke();
      }
      // Subtle glowing grid nodes
      ctx.fillStyle = 'rgba(240, 185, 58, 0.22)';
      for (var nx = 96; nx < LOGICAL_W; nx += 96) {
        for (var ny = 96; ny < LOGICAL_H; ny += 96) {
          ctx.fillRect(nx - 1.5, ny - 1.5, 3, 3);
        }
      }

      // Live candlestick & EMA silhouette along bottom floor
      ctx.save();
      ctx.beginPath();
      for (var c = 0; c < 24; c++) {
        var cx = 20 + c * 40;
        var waveH = 26 + ((c * 37) % 58) + Math.sin(state.pulseT * 0.9 + c * 0.6) * 6;
        var isBull = c % 3 !== 1;
        ctx.fillStyle = isBull ? 'rgba(74, 222, 128, 0.055)' : 'rgba(251, 113, 133, 0.045)';
        ctx.fillRect(cx - 5, LOGICAL_H - waveH - 14, 10, waveH);
        ctx.fillRect(cx - 1, LOGICAL_H - waveH - 26, 2, waveH + 18);
        var emaY = LOGICAL_H - 36 - Math.sin(c * 0.35 + state.pulseT * 0.4) * 20 - c * 0.9;
        if (c === 0) ctx.moveTo(cx, emaY); else ctx.lineTo(cx, emaY);
      }
      ctx.strokeStyle = 'rgba(240, 185, 58, 0.14)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      // Drifting ambient gold data motes
      for (var am = 0; am < ambMotes.length; am++) {
        var mt = ambMotes[am];
        ctx.fillStyle = 'rgba(245, 198, 92, ' + mt.a.toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(mt.x, mt.y, mt.r, 0, Math.PI * 2); ctx.fill();
      }

      // 2. Glowing Golden Bevelled Winding Track + Animated Flow Chevrons
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      WAYPOINTS.forEach(function (w, idx) { if (idx === 0) ctx.moveTo(w.x, w.y); else ctx.lineTo(w.x, w.y); });

      // Outer ambient gold bloom
      ctx.strokeStyle = 'rgba(240, 185, 58, 0.16)';
      ctx.lineWidth = 54;
      ctx.stroke();
      // Deep obsidian bevel trench
      ctx.strokeStyle = '#040814';
      ctx.lineWidth = 44;
      ctx.stroke();
      // Outer gold bevel rim (high-contrast AAA)
      ctx.strokeStyle = 'rgba(245, 198, 92, 0.88)';
      ctx.lineWidth = 46;
      ctx.stroke();
      // Main brushed steel-navy track deck
      ctx.strokeStyle = '#122140';
      ctx.lineWidth = 40;
      ctx.stroke();
      // Inner recessed lane
      ctx.strokeStyle = '#0a1226';
      ctx.lineWidth = 21;
      ctx.stroke();
      // Center golden guide thread
      ctx.strokeStyle = 'rgba(240, 185, 58, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Animated directional flow chevrons along the entire path
      ctx.strokeStyle = 'rgba(245, 198, 92, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      var spacing = 44;
      for (var fd = state.dashOffset; fd < totalPathLen - 24; fd += spacing) {
        var fp = pointOnPath(fd);
        ctx.save();
        ctx.translate(fp.x, fp.y);
        ctx.rotate(fp.angle);
        ctx.beginPath();
        ctx.moveTo(-5, -6);
        ctx.lineTo(3, 0);
        ctx.lineTo(-5, 6);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // 3. MARKET OPEN Portal (left) & PORTFOLIO VAULT Core (right)
      var openPt = WAYPOINTS[0];
      var vaultPt = WAYPOINTS[WAYPOINTS.length - 1];
      ctx.save();
      // Entry Portal Vortex
      var pGrad = ctx.createRadialGradient(openPt.x, openPt.y, 4, openPt.x, openPt.y, 38);
      pGrad.addColorStop(0, '#a7f3d0');
      pGrad.addColorStop(0.35, 'rgba(74, 222, 128, 0.55)');
      pGrad.addColorStop(0.7, 'rgba(56, 189, 248, 0.18)');
      pGrad.addColorStop(1, 'rgba(74, 222, 128, 0)');
      ctx.fillStyle = pGrad;
      ctx.beginPath(); ctx.arc(openPt.x, openPt.y, 38, 0, Math.PI * 2); ctx.fill();

      ctx.save();
      ctx.translate(openPt.x, openPt.y);
      ctx.rotate(state.pulseT * 1.8);
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.stroke();
      ctx.rotate(-state.pulseT * 3.4);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#dcfce7';
      ctx.beginPath(); ctx.arc(0, 0, 6 + Math.sin(state.pulseT * 5) * 1.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      ctx.fillStyle = 'rgba(7, 13, 31, 0.85)';
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(10, openPt.y - 52, 86, 18, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#86efac';
      ctx.font = '800 9.5px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MARKET OPEN', 53, openPt.y - 40);

      // Portfolio Vault Core with live integrity aura
      var hpFrac = Math.max(0, state.vaultHp / state.maxVaultHp);
      var vColor = hpFrac > 0.5 ? '#f0b93a' : (hpFrac > 0.25 ? '#f59e0b' : '#fb7185');
      var auraR = 44 + Math.sin(state.pulseT * 3.2) * 4;
      var vGrad = ctx.createRadialGradient(vaultPt.x, vaultPt.y, 6, vaultPt.x, vaultPt.y, auraR);
      vGrad.addColorStop(0, vColor);
      vGrad.addColorStop(0.5, hpFrac > 0.25 ? 'rgba(240,185,58,0.28)' : 'rgba(251,113,133,0.34)');
      vGrad.addColorStop(1, 'rgba(240,185,58,0)');
      ctx.fillStyle = vGrad;
      ctx.beginPath(); ctx.arc(vaultPt.x, vaultPt.y, auraR, 0, Math.PI * 2); ctx.fill();

      // Vault outer integrity ring
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(vaultPt.x, vaultPt.y, 31, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = vColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(vaultPt.x, vaultPt.y, 31, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hpFrac);
      ctx.stroke();

      // Vault armored hex body
      ctx.fillStyle = '#091226';
      ctx.strokeStyle = vColor;
      ctx.lineWidth = 2.6;
      drawHex(vaultPt.x, vaultPt.y, 24);
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
      ctx.lineWidth = 1.2;
      drawHex(vaultPt.x, vaultPt.y, 17);
      ctx.stroke();

      ctx.fillStyle = '#fef3c7';
      ctx.font = '900 12.5px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.vaultHp + ' HP', vaultPt.x, vaultPt.y + 4);

      ctx.fillStyle = 'rgba(7, 13, 31, 0.88)';
      ctx.strokeStyle = vColor;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(vaultPt.x - 52, vaultPt.y - 54, 104, 18, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = vColor;
      ctx.font = '800 9.5px system-ui,sans-serif';
      ctx.fillText('PORTFOLIO VAULT', vaultPt.x, vaultPt.y - 42);
      ctx.restore();

      // 4. Range preview ring for selected or hovered pad
      var rangePadIdx = state.selectedPad >= 0 ? state.selectedPad : state.hoverPad;
      if (rangePadIdx >= 0 && pads[rangePadIdx]) {
        var rPad = pads[rangePadIdx];
        var rRange = rPad.turret ? turretStats(rPad.turret).range : TURRET_DEFS[state.selectedBuild].range;
        var rColor = rPad.turret ? TURRET_DEFS[rPad.turret.type].color : TURRET_DEFS[state.selectedBuild].color;
        ctx.save();
        var rg = ctx.createRadialGradient(rPad.x, rPad.y, rRange * 0.2, rPad.x, rPad.y, rRange);
        rg.addColorStop(0, rColor + '08');
        rg.addColorStop(1, rColor + '22');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(rPad.x, rPad.y, rRange, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = rColor + 'aa';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([7, 5]);
        ctx.lineDashOffset = -state.pulseT * 18;
        ctx.beginPath(); ctx.arc(rPad.x, rPad.y, rRange, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // 5. Buildable Pads & Detailed Multi-Part Evolving Turrets (L1 -> L2 -> L3)
      for (var pi = 0; pi < pads.length; pi++) {
        var pad = pads[pi];
        var isSel = pi === state.selectedPad;
        var isHov = pi === state.hoverPad;
        ctx.save();
        ctx.translate(pad.x, pad.y);

        if (!pad.turret) {
          var canAfford = state.gold >= TURRET_DEFS[state.selectedBuild].cost;
          var pulse = 0.55 + Math.sin(state.pulseT * 3.5 + pi) * 0.25;
          // Socket shadow & octagon base
          ctx.fillStyle = isHov ? 'rgba(240, 185, 58, 0.22)' : 'rgba(10, 18, 38, 0.9)';
          ctx.strokeStyle = isHov ? '#f5c65c' : (canAfford ? 'rgba(240,185,58,' + pulse.toFixed(2) + ')' : 'rgba(148,163,184,0.28)');
          ctx.lineWidth = isHov ? 2.4 : 1.5;
          drawOct(0, 0, 21);
          ctx.fill(); ctx.stroke();

          // Inner recessed ring
          ctx.strokeStyle = 'rgba(255,255,255,0.08)';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.stroke();

          // Crisp + reticle
          ctx.strokeStyle = isHov ? '#fef08a' : (canAfford ? 'rgba(245,198,92,0.85)' : 'rgba(148,163,184,0.38)');
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-6, 0); ctx.lineTo(6, 0);
          ctx.moveTo(0, -6); ctx.lineTo(0, 6);
          ctx.stroke();
        } else {
          var t = pad.turret;
          var def = TURRET_DEFS[t.type];
          var lvl = t.level;

          // Selection / L2-L3 tier aura
          if (isSel || lvl >= 2) {
            ctx.save();
            var auraRad = lvl === 3 ? 31 : 27;
            var ag = ctx.createRadialGradient(0, 0, 10, 0, 0, auraRad);
            ag.addColorStop(0, def.color + (lvl === 3 ? '44' : '28'));
            ag.addColorStop(1, def.color + '00');
            ctx.fillStyle = ag;
            ctx.beginPath(); ctx.arc(0, 0, auraRad, 0, Math.PI * 2); ctx.fill();
            if (isSel) {
              ctx.strokeStyle = '#fef08a';
              ctx.lineWidth = 2;
              ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
            }
            ctx.restore();
          }

          // Idle breathing luminous glow under turret (additive)
          var breath = 1 + Math.sin(state.pulseT * 3.8 + pi) * 0.08;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          var tg = ctx.createRadialGradient(0, 0, 4, 0, 0, 36 * breath);
          tg.addColorStop(0, def.color + '66');
          tg.addColorStop(0.6, def.color + '22');
          tg.addColorStop(1, def.color + '00');
          ctx.fillStyle = tg;
          ctx.beginPath(); ctx.arc(0, 0, 36 * breath, 0, Math.PI * 2); ctx.fill();
          ctx.restore();

          // Scale up turret assembly ~35% for unmistakable desktop & phone readability
          ctx.scale(1.32, 1.32);

          // Armored mechanical base plinth with bright luminous rim
          ctx.fillStyle = '#0a142a';
          ctx.strokeStyle = lvl === 3 ? '#fef08a' : '#ffffff';
          ctx.lineWidth = lvl === 3 ? 2.8 : 2.2;
          drawOct(0, 0, 22);
          ctx.fill(); ctx.stroke();
          ctx.strokeStyle = def.color;
          ctx.lineWidth = 2.4;
          drawOct(0, 0, 19.5);
          ctx.stroke();

          // Brushed inner metallic plate
          ctx.fillStyle = '#16284c';
          ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();

          // Type-specific multi-part turret geometry
          var kick = (t.recoil || 0) * 5;
          if (t.type === 'theta') {
            // Spinning energy collector rings (evolve with level)
            ctx.save();
            ctx.rotate(state.pulseT * (1.8 + lvl * 0.6));
            ctx.strokeStyle = def.color;
            ctx.lineWidth = 1.8;
            ctx.setLineDash([7, 5]);
            ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.stroke();
            if (lvl >= 2) {
              ctx.rotate(-state.pulseT * 4.2);
              ctx.strokeStyle = '#fef08a';
              ctx.lineWidth = 1.4;
              ctx.setLineDash([4, 4]);
              ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
            }
            ctx.setLineDash([]);
            ctx.restore();

            // Aiming twin prongs
            ctx.save();
            ctx.rotate(t.angle);
            ctx.fillStyle = '#f5c65c';
            ctx.fillRect(4 - kick * 0.4, -6, 13, 3.2);
            ctx.fillRect(4 - kick * 0.4, 2.8, 13, 3.2);
            if (lvl >= 3) {
              ctx.fillStyle = '#fef08a';
              ctx.fillRect(8 - kick * 0.4, -1.6, 14, 3.2);
            }
            if (t.muzzle > 0) {
              ctx.fillStyle = 'rgba(254, 240, 138, ' + t.muzzle.toFixed(2) + ')';
              ctx.beginPath(); ctx.arc(19, 0, 6 * t.muzzle, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();

            // Glowing Theta crystal core
            ctx.fillStyle = '#fef08a';
            ctx.beginPath(); ctx.arc(0, 0, 6.2 + Math.sin(state.pulseT * 6) * 0.9, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#091224';
            ctx.font = '900 9px system-ui,sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Θ', 0, 3.2);
          } else if (t.type === 'call') {
            ctx.save();
            ctx.rotate(t.angle);
            // Turret housing
            ctx.fillStyle = '#102620';
            ctx.strokeStyle = def.color;
            ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.roundRect(-11, -9, 20, 18, 5); ctx.fill(); ctx.stroke();
            // Dual / Triple Railgun barrels with recoil
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(5 - kick, -5.5, 17, 3.6);
            ctx.fillRect(5 - kick, 1.9, 17, 3.6);
            if (lvl >= 3) {
              ctx.fillStyle = '#4ade80';
              ctx.fillRect(7 - kick, -1.8, 18, 3.6);
            }
            // Capacitor glow coils
            ctx.fillStyle = '#4ade80';
            ctx.fillRect(-5, -4, 7, 8);
            // Muzzle flash
            if (t.muzzle > 0) {
              ctx.fillStyle = 'rgba(134, 239, 172, ' + t.muzzle.toFixed(2) + ')';
              ctx.beginPath(); ctx.arc(23 - kick, 0, 7.5 * t.muzzle, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
          } else if (t.type === 'condor') {
            // Gyro dish + radial cryo-emitter fins
            ctx.save();
            ctx.rotate(state.pulseT * (1.2 + lvl * 0.45));
            var fins = lvl === 1 ? 3 : (lvl === 2 ? 4 : 6);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2.6;
            for (var fi = 0; fi < fins; fi++) {
              var fa = (Math.PI * 2 * fi) / fins;
              ctx.beginPath();
              ctx.moveTo(Math.cos(fa) * 6, Math.sin(fa) * 6);
              ctx.lineTo(Math.cos(fa) * 16, Math.sin(fa) * 16);
              ctx.stroke();
            }
            ctx.restore();
            // Pulsing cyan cryo core
            var cr = 7.5 + (t.recoil || 0) * 3.5;
            var cg = ctx.createRadialGradient(0, 0, 1, 0, 0, cr);
            cg.addColorStop(0, '#e0f2fe');
            cg.addColorStop(0.55, '#38bdf8');
            cg.addColorStop(1, 'rgba(56,189,248,0)');
            ctx.fillStyle = cg;
            ctx.beginPath(); ctx.arc(0, 0, cr, 0, Math.PI * 2); ctx.fill();
          } else {
            // Put Hedge Mortar — heavy siege cannon
            ctx.save();
            ctx.rotate(t.angle);
            ctx.fillStyle = '#2a1220';
            ctx.strokeStyle = def.color;
            ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.roundRect(-12, -10, 22, 20, 6); ctx.fill(); ctx.stroke();
            // Wide-bore barrel with recoil
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(3 - kick, -5.5, 16, 11);
            ctx.fillStyle = '#fb7185';
            ctx.fillRect(14 - kick, -6.5, 5, 13);
            // Heat glow vents
            ctx.fillStyle = lvl >= 2 ? '#fef08a' : '#fb7185';
            ctx.fillRect(-7, -5, 6, 3);
            ctx.fillRect(-7, 2, 6, 3);
            if (t.muzzle > 0) {
              ctx.fillStyle = 'rgba(253, 164, 175, ' + t.muzzle.toFixed(2) + ')';
              ctx.beginPath(); ctx.arc(21 - kick, 0, 9 * t.muzzle, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
          }

          // Level Rank Pips (L1 / L2 / L3) along bottom rim
          for (var lv = 0; lv < lvl; lv++) {
            var px = (lv - (lvl - 1) / 2) * 8;
            ctx.fillStyle = '#fef08a';
            ctx.strokeStyle = '#050a18';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(px, 19, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          }
        }
        ctx.restore();
      }

      // 6. Additive Bloom Shockwave & Cryo Rings
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var ri = 0; ri < rings.length; ri++) {
        var rg = rings[ri];
        var rNow = rg.maxR * rg.t;
        ctx.globalAlpha = Math.max(0, 1 - rg.t);
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 6.5 * (1 - rg.t * 0.5);
        ctx.beginPath(); ctx.arc(rg.x, rg.y, rNow, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4 * (1 - rg.t * 0.5);
        ctx.beginPath(); ctx.arc(rg.x, rg.y, rNow * 0.88, 0, Math.PI * 2); ctx.stroke();
      }

      // 7. Jagged Crackling Golden Theta Lightning Arcs
      for (var bi = 0; bi < beams.length; bi++) {
        var bm = beams[bi];
        var ba = Math.max(0, 1 - bm.t);
        var segs = 6;
        var dxB = bm.x2 - bm.x1, dyB = bm.y2 - bm.y1;
        var lenB = Math.max(1, Math.hypot(dxB, dyB));
        var nxB = -dyB / lenB, nyB = dxB / lenB;
        var pts = [{ x: bm.x1, y: bm.y1 }];
        for (var sg = 1; sg < segs; sg++) {
          var frac = sg / segs;
          var jit = (Math.sin(state.pulseT * 48 + sg * 3.7 + bi) * 9 + (Math.random() - 0.5) * 6);
          pts.push({ x: bm.x1 + dxB * frac + nxB * jit, y: bm.y1 + dyB * frac + nyB * jit });
        }
        pts.push({ x: bm.x2, y: bm.y2 });

        ctx.globalAlpha = ba;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = bm.color;
        ctx.lineWidth = 9 * ba;
        ctx.beginPath();
        pts.forEach(function (p, idx) { if (idx === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.2 * ba;
        ctx.beginPath();
        pts.forEach(function (p, idx) { if (idx === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
        ctx.stroke();
      }
      ctx.restore();

      // 8. Stylized Enemies + Status VFX + Clock Monster Boss
      for (var ei = 0; ei < enemies.length; ei++) {
        var e = enemies[ei];
        if (e.hp <= 0) continue;
        ctx.save();
        ctx.translate(e.x, e.y);

        // Slow/frost cryo ring
        if (e.slowT > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.rotate(state.pulseT * 2.4);
          ctx.beginPath(); ctx.arc(0, 0, e.radius + 6, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }

        // Ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath(); ctx.ellipse(0, e.radius * 0.72, e.radius * 0.9, e.radius * 0.42, 0, 0, Math.PI * 2); ctx.fill();

        var flash = e.hitFlash > 0;
        if (e.isBoss) {
          // BOSS: CLOCK MONSTER — Phase Aura + Spinning Gear Halo + Clockface Dial
          var bossPulse = 1 + Math.sin(state.pulseT * 4.5) * 0.08;
          var bgAura = ctx.createRadialGradient(0, 0, 12, 0, 0, 44 * bossPulse);
          bgAura.addColorStop(0, 'rgba(251, 113, 133, 0.45)');
          bgAura.addColorStop(0.6, 'rgba(240, 185, 58, 0.22)');
          bgAura.addColorStop(1, 'rgba(251, 113, 133, 0)');
          ctx.fillStyle = bgAura;
          ctx.beginPath(); ctx.arc(0, 0, 44 * bossPulse, 0, Math.PI * 2); ctx.fill();

          // Spinning 12-tooth golden gear halo
          ctx.save();
          ctx.rotate(state.pulseT * 1.4);
          ctx.fillStyle = flash ? '#ffffff' : '#f0b93a';
          for (var gt = 0; gt < 12; gt++) {
            var ga = (Math.PI * 2 * gt) / 12;
            ctx.save();
            ctx.rotate(ga);
            ctx.fillRect(21, -3, 7, 6);
            ctx.restore();
          }
          ctx.restore();

          // Armored crimson-gold dial body
          ctx.fillStyle = flash ? '#ffffff' : '#1f0b18';
          ctx.strokeStyle = '#f5c65c';
          ctx.lineWidth = 3.2;
          ctx.beginPath(); ctx.arc(0, 0, 23, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

          // Clock tick marks
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
          ctx.lineWidth = 1.6;
          for (var tk = 0; tk < 12; tk++) {
            var ta = (Math.PI * 2 * tk) / 12;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ta) * 16, Math.sin(ta) * 16);
            ctx.lineTo(Math.cos(ta) * 20, Math.sin(ta) * 20);
            ctx.stroke();
          }
          // Spinning clock hands
          ctx.strokeStyle = '#fb7185';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(state.pulseT * 3.8) * 14, Math.sin(state.pulseT * 3.8) * 14);
          ctx.stroke();
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(state.pulseT * 0.9) * 10, Math.sin(state.pulseT * 0.9) * 10);
          ctx.stroke();

          // Menacing glowing eyes
          ctx.fillStyle = '#fef08a';
          ctx.beginPath(); ctx.arc(-9, -6, 4.5, 0, Math.PI * 2); ctx.arc(9, -6, 4.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ff1e56';
          ctx.beginPath(); ctx.arc(-9, -6, 2.5, 0, Math.PI * 2); ctx.arc(9, -6, 2.5, 0, Math.PI * 2); ctx.fill();
        } else if (e.type === 'brute') {
          // Margin Call Brute — heavy armored neon-violet hex juggernaut with luminous rim
          var bBob = 1 + Math.sin(state.pulseT * 6 + ei) * 0.05;
          ctx.scale(bBob, bBob);
          ctx.fillStyle = flash ? '#ffffff' : '#581c87';
          ctx.strokeStyle = e.shred > 0 ? '#fb7185' : '#ffffff';
          ctx.lineWidth = 3.2;
          drawHex(0, 0, e.radius);
          ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#e879f9';
          ctx.lineWidth = 2.4;
          drawHex(0, 0, e.radius - 3);
          ctx.stroke();
          ctx.fillStyle = '#f5d0fe';
          ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
        } else if (e.type === 'spike') {
          // IV Spike Sprinter — bright razor amber-gold chevron dart with white rim
          ctx.save();
          ctx.rotate(e.angle);
          ctx.fillStyle = flash ? '#ffffff' : '#f59e0b';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(22, 0);
          ctx.lineTo(-14, -13);
          ctx.lineTo(-6, 0);
          ctx.lineTo(-14, 13);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath(); ctx.arc(4, 0, 4.5, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        } else {
          // Red Candle Creep — bold glowing bearish candlestick body + luminous white rim
          var cBob = Math.sin(state.pulseT * 8 + ei) * 1.8;
          ctx.translate(0, cBob);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(0, 22); ctx.stroke();
          ctx.fillStyle = flash ? '#ffffff' : '#ff2e55';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.roundRect(-12, -15, 24, 30, 5); ctx.fill(); ctx.stroke();
          // Glowing golden visor eyes
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(-7, -5, 14, 5);
        }

        // Thick high-contrast bevelled HP Bar above enemy
        var barW = e.isBoss ? 72 : Math.max(42, e.radius * 2.2);
        var barH = e.isBoss ? 9 : 7;
        var by = -e.radius - (e.isBoss ? 18 : 14);
        var hpP = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = '#020617';
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-barW / 2 - 2, by - 2, barW + 4, barH + 4);
        ctx.strokeRect(-barW / 2 - 2, by - 2, barW + 4, barH + 4);
        ctx.fillStyle = hpP > 0.5 ? '#4ade80' : (hpP > 0.25 ? '#fbbf24' : '#ff3b5c');
        ctx.fillRect(-barW / 2, by, barW * hpP, barH);
        ctx.restore();
      }

      // 9. Vivid Additive Projectiles, Trails & Mortar Target Reticles
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var pj = 0; pj < projectiles.length; pj++) {
        var pr = projectiles[pj];
        if (pr.kind === 'mortar') {
          // Pulsing target reticle at mortar landing zone
          ctx.save();
          ctx.globalAlpha = 0.55 + Math.sin(state.pulseT * 18) * 0.25;
          ctx.strokeStyle = '#fb7185';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([6, 4]);
          ctx.beginPath(); ctx.arc(pr.tx, pr.ty, pr.splash * (0.45 + 0.55 * pr.t), 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(pr.tx - 10, pr.ty); ctx.lineTo(pr.tx + 10, pr.ty);
          ctx.moveTo(pr.tx, pr.ty - 10); ctx.lineTo(pr.tx, pr.ty + 10);
          ctx.stroke();
          ctx.restore();
        }
        if (pr.trail && pr.trail.length > 1) {
          for (var ti = 1; ti < pr.trail.length; ti++) {
            var frac = ti / pr.trail.length;
            ctx.globalAlpha = frac * 0.85;
            ctx.strokeStyle = pr.color;
            ctx.lineWidth = (pr.kind === 'mortar' ? 10 : 7) * frac;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(pr.trail[ti - 1].x, pr.trail[ti - 1].y);
            ctx.lineTo(pr.trail[ti].x, pr.trail[ti].y);
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
        var prR = pr.kind === 'mortar' ? 10.5 : (pr.isCrit ? 9.5 : 7.5);
        var pg = ctx.createRadialGradient(pr.x, pr.y, 1, pr.x, pr.y, prR * 2.4);
        pg.addColorStop(0, '#ffffff');
        pg.addColorStop(0.45, pr.color);
        pg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.arc(pr.x, pr.y, prR * 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(pr.x, pr.y, prR * 0.65, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      // 10. Impact Particles & Floating Damage/Gold Text
      for (var ki = 0; ki < particles.length; ki++) {
        var ptc = particles[ki];
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - ptc.t);
        ctx.fillStyle = ptc.color;
        ctx.beginPath(); ctx.arc(ptc.x, ptc.y, ptc.r * (1 - ptc.t * 0.4), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      for (var fi = 0; fi < floats.length; fi++) {
        var fl = floats[fi];
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - fl.t);
        var isBig = fl.text.indexOf('CRIT') >= 0 || fl.text.indexOf('WAVE') >= 0;
        ctx.font = (isBig ? '900 20px' : '900 16px') + ' system-ui,sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#020617';
        ctx.lineWidth = 4.5;
        ctx.lineJoin = 'round';
        ctx.strokeText(fl.text, fl.x, fl.y);
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fl.x, fl.y);
        ctx.restore();
      }

      // 11. Crisp Non-Overlapping Wave Banner
      if (state.bannerT > 0) {
        var alpha = Math.min(1, state.bannerT * 1.6);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(5, 10, 24, 0.92)';
        ctx.strokeStyle = state.bannerColor;
        ctx.lineWidth = 2;
        var bw2 = 400, bh2 = 54, bx2 = (LOGICAL_W - bw2) / 2, by2 = 14;
        ctx.beginPath();
        ctx.roundRect(bx2, by2, bw2, bh2, 12);
        ctx.fill(); ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = state.bannerColor;
        ctx.font = '900 17px system-ui,sans-serif';
        ctx.fillText(state.bannerText, LOGICAL_W / 2, by2 + 23);
        if (state.bannerSub) {
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '600 12px system-ui,sans-serif';
          ctx.fillText(state.bannerSub, LOGICAL_W / 2, by2 + 42);
        }
        ctx.restore();
      }

      // 12. Paused Overlay
      if (state.paused) {
        ctx.save();
        ctx.fillStyle = 'rgba(5, 10, 24, 0.65)';
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
        ctx.fillStyle = 'rgba(10, 18, 38, 0.95)';
        ctx.strokeStyle = '#f0b93a';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(LOGICAL_W / 2 - 140, LOGICAL_H / 2 - 38, 280, 76, 14); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f5c65c';
        ctx.font = '900 22px system-ui,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PAUSED', LOGICAL_W / 2, LOGICAL_H / 2 - 2);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '600 12px system-ui,sans-serif';
        ctx.fillText('Tap Resume or press P to continue', LOGICAL_W / 2, LOGICAL_H / 2 + 20);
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
      } else if (ev.key === 'p' || ev.key === 'P') {
        state.paused = !state.paused;
        syncHud();
      } else if (ev.key === 'q' || ev.key === 'Q') {
        triggerEmp();
      } else if (ev.code === 'Space') {
        ev.preventDefault();
        if (state.status === 'ready' || state.status === 'between') startNextWave();
      }
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('keydown', onKeyDown);

    elWaveBtn.addEventListener('click', startNextWave);
    if (elEmpBtn) elEmpBtn.addEventListener('click', triggerEmp);
    elSpeedBtn.addEventListener('click', function () {
      state.speedMul = state.speedMul === 1 ? 2 : 1;
      SFX.play('click');
      syncHud();
    });
    elPauseBtn.addEventListener('click', function () {
      state.paused = !state.paused;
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
      var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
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
